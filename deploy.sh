#!/usr/bin/env bash
# =============================================================================
# Coffee Shop ERP - Google Cloud Run Deployment Script
# =============================================================================
# This script deploys the full stack to Google Cloud Run:
#   - Cloud SQL (PostgreSQL) for the database
#   - Memorystore (Redis) for caching
#   - Cloud Run for backend API and frontend
#   - Secret Manager for sensitive configuration
#   - Artifact Registry for Docker images
#   - VPC Connector for private networking
# =============================================================================

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m'

info()  { echo -e "${CYAN}[INFO]${NC}  $*"; }
ok()    { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
err()   { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

# =============================================================================
# Configuration — edit these or pass as environment variables
# =============================================================================
PROJECT_ID="${GCP_PROJECT_ID:-coffee-shop-erp}"
REGION="${GCP_REGION:-europe-west1}"
APP_NAME="coffee-shop-erp"

# Cloud SQL
SQL_INSTANCE_NAME="${APP_NAME}-db"
SQL_TIER="db-f1-micro"
SQL_DB_NAME="coffee_shop_erp"
SQL_DB_USER="coffee_admin"

# Memorystore Redis
REDIS_INSTANCE_NAME="${APP_NAME}-redis"
REDIS_TIER="BASIC"
REDIS_SIZE_GB=1

# Artifact Registry
AR_REPO="${APP_NAME}"

# Cloud Run
BACKEND_SERVICE="${APP_NAME}-backend"
FRONTEND_SERVICE="${APP_NAME}-frontend"

# VPC
VPC_CONNECTOR="${APP_NAME}-connector"
VPC_NETWORK="default"

# =============================================================================
# Pre-flight checks
# =============================================================================
command -v gcloud >/dev/null 2>&1 || err "gcloud CLI not installed. Install from https://cloud.google.com/sdk/docs/install"
command -v docker >/dev/null 2>&1 || err "docker not installed."

# Prompt for project ID if not set
if [[ -z "$PROJECT_ID" ]]; then
    echo ""
    echo -e "${CYAN}Available GCP projects:${NC}"
    gcloud projects list --format="table(projectId, name)" 2>/dev/null || true
    echo ""
    read -rp "Enter your GCP Project ID: " PROJECT_ID
    [[ -z "$PROJECT_ID" ]] && err "Project ID is required."
fi

# Prompt for region
echo ""
info "Current region: ${REGION}"
read -rp "Press Enter to keep, or type a new region (e.g. us-central1): " NEW_REGION
[[ -n "$NEW_REGION" ]] && REGION="$NEW_REGION"

# Set project
gcloud config set project "$PROJECT_ID" --quiet
ok "Project set to: $PROJECT_ID"
ok "Region set to: $REGION"

# Generate passwords
DB_PASSWORD="$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | head -c 32)"
REDIS_PASSWORD=""  # Memorystore doesn't use password auth (VPC-secured)
JWT_SECRET="$(openssl rand -base64 48 | tr -dc 'a-zA-Z0-9' | head -c 64)"

# =============================================================================
# Step 1: Enable APIs
# =============================================================================
echo ""
info "Step 1/9: Enabling required GCP APIs..."
gcloud services enable \
    run.googleapis.com \
    sqladmin.googleapis.com \
    artifactregistry.googleapis.com \
    redis.googleapis.com \
    vpcaccess.googleapis.com \
    secretmanager.googleapis.com \
    compute.googleapis.com \
    cloudbuild.googleapis.com \
    --quiet
ok "APIs enabled."

# =============================================================================
# Step 2: Create Artifact Registry
# =============================================================================
echo ""
info "Step 2/9: Creating Artifact Registry repository..."
if gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" &>/dev/null; then
    ok "Artifact Registry '$AR_REPO' already exists."
else
    gcloud artifacts repositories create "$AR_REPO" \
        --repository-format=docker \
        --location="$REGION" \
        --description="Coffee Shop ERP Docker images" \
        --quiet
    ok "Artifact Registry '$AR_REPO' created."
fi

# Configure Docker auth
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet
ok "Docker authentication configured."

# =============================================================================
# Step 3: Create Cloud SQL instance
# =============================================================================
echo ""
info "Step 3/9: Creating Cloud SQL PostgreSQL instance..."
if gcloud sql instances describe "$SQL_INSTANCE_NAME" &>/dev/null; then
    ok "Cloud SQL instance '$SQL_INSTANCE_NAME' already exists."
else
    gcloud sql instances create "$SQL_INSTANCE_NAME" \
        --database-version=POSTGRES_15 \
        --tier="$SQL_TIER" \
        --region="$REGION" \
        --storage-auto-increase \
        --availability-type=zonal \
        --quiet
    ok "Cloud SQL instance '$SQL_INSTANCE_NAME' created."
fi

# Get connection name
SQL_CONNECTION_NAME=$(gcloud sql instances describe "$SQL_INSTANCE_NAME" --format="value(connectionName)")
info "Cloud SQL connection name: $SQL_CONNECTION_NAME"

# Create database
gcloud sql databases create "$SQL_DB_NAME" \
    --instance="$SQL_INSTANCE_NAME" \
    --quiet 2>/dev/null || ok "Database '$SQL_DB_NAME' already exists."

# Create user with password
gcloud sql users create "$SQL_DB_USER" \
    --instance="$SQL_INSTANCE_NAME" \
    --password="$DB_PASSWORD" \
    --quiet 2>/dev/null || {
    # User exists, update password
    gcloud sql users set-password "$SQL_DB_USER" \
        --instance="$SQL_INSTANCE_NAME" \
        --password="$DB_PASSWORD" \
        --quiet
}
ok "Database user '$SQL_DB_USER' configured."

# =============================================================================
# Step 4: Create Memorystore Redis instance
# =============================================================================
echo ""
info "Step 4/9: Creating Memorystore Redis instance..."
if gcloud redis instances describe "$REDIS_INSTANCE_NAME" --region="$REGION" &>/dev/null; then
    ok "Redis instance '$REDIS_INSTANCE_NAME' already exists."
else
    gcloud redis instances create "$REDIS_INSTANCE_NAME" \
        --size="$REDIS_SIZE_GB" \
        --region="$REGION" \
        --tier="$REDIS_TIER" \
        --network="$VPC_NETWORK" \
        --quiet
    ok "Redis instance '$REDIS_INSTANCE_NAME' created."
fi

REDIS_HOST=$(gcloud redis instances describe "$REDIS_INSTANCE_NAME" --region="$REGION" --format="value(host)")
REDIS_PORT=$(gcloud redis instances describe "$REDIS_INSTANCE_NAME" --region="$REGION" --format="value(port)")
info "Redis endpoint: ${REDIS_HOST}:${REDIS_PORT}"

# =============================================================================
# Step 5: Create Serverless VPC Access Connector
# =============================================================================
echo ""
info "Step 5/9: Creating VPC Connector..."
if gcloud compute networks vpc-access connectors describe "$VPC_CONNECTOR" --region="$REGION" &>/dev/null; then
    ok "VPC Connector '$VPC_CONNECTOR' already exists."
else
    gcloud compute networks vpc-access connectors create "$VPC_CONNECTOR" \
        --region="$REGION" \
        --network="$VPC_NETWORK" \
        --range="10.8.0.0/28" \
        --min-instances=2 \
        --max-instances=3 \
        --quiet
    ok "VPC Connector '$VPC_CONNECTOR' created."
fi

# =============================================================================
# Step 6: Store secrets in Secret Manager
# =============================================================================
echo ""
info "Step 6/9: Storing secrets in Secret Manager..."

create_or_update_secret() {
    local name="$1"
    local value="$2"
    if gcloud secrets describe "$name" &>/dev/null; then
        echo -n "$value" | gcloud secrets versions add "$name" --data-file=- --quiet
    else
        echo -n "$value" | gcloud secrets create "$name" --data-file=- --replication-policy=automatic --quiet
    fi
}

create_or_update_secret "${APP_NAME}-db-password" "$DB_PASSWORD"
create_or_update_secret "${APP_NAME}-jwt-secret" "$JWT_SECRET"
ok "Secrets stored in Secret Manager."

# Grant Cloud Run service account access to secrets
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format="value(projectNumber)")
SA_EMAIL="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

for SECRET_NAME in "${APP_NAME}-db-password" "${APP_NAME}-jwt-secret"; do
    gcloud secrets add-iam-policy-binding "$SECRET_NAME" \
        --member="serviceAccount:${SA_EMAIL}" \
        --role="roles/secretmanager.secretAccessor" \
        --quiet >/dev/null
done
ok "Secret Manager permissions granted to Cloud Run service account."

# =============================================================================
# Step 7: Build & push Docker images
# =============================================================================
echo ""
info "Step 7/9: Building and pushing Docker images..."

IMAGE_TAG="$(date +%Y%m%d-%H%M%S)"
BACKEND_IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/backend:${IMAGE_TAG}"
FRONTEND_IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/frontend:${IMAGE_TAG}"

info "Building backend image..."
docker build \
    --target production \
    -t "$BACKEND_IMAGE" \
    -f backend/Dockerfile \
    backend/
docker push "$BACKEND_IMAGE"
ok "Backend image pushed: $BACKEND_IMAGE"

info "Building frontend image..."
# We'll set VITE_API_URL to empty string for now; the frontend will use relative URLs
# and nginx will proxy /api/* to the backend
docker build \
    --target production \
    --build-arg VITE_API_URL="" \
    -t "$FRONTEND_IMAGE" \
    -f frontend/Dockerfile.cloudrun \
    frontend/
docker push "$FRONTEND_IMAGE"
ok "Frontend image pushed: $FRONTEND_IMAGE"

# =============================================================================
# Step 8: Deploy Backend to Cloud Run
# =============================================================================
echo ""
info "Step 8/9: Deploying backend to Cloud Run..."

gcloud run deploy "$BACKEND_SERVICE" \
    --image="$BACKEND_IMAGE" \
    --region="$REGION" \
    --platform=managed \
    --allow-unauthenticated \
    --port=8080 \
    --cpu=1 \
    --memory=512Mi \
    --min-instances=0 \
    --max-instances=5 \
    --add-cloudsql-instances="$SQL_CONNECTION_NAME" \
    --vpc-connector="$VPC_CONNECTOR" \
    --set-env-vars="\
APP_ENV=production,\
APP_PORT=8080,\
DB_HOST=/cloudsql/${SQL_CONNECTION_NAME},\
DB_PORT=5432,\
DB_USER=${SQL_DB_USER},\
DB_NAME=${SQL_DB_NAME},\
DB_SSL_MODE=disable,\
DB_MAX_OPEN_CONNS=10,\
DB_MAX_IDLE_CONNS=5,\
REDIS_HOST=${REDIS_HOST},\
REDIS_PORT=${REDIS_PORT},\
REDIS_DB=0,\
CORS_ALLOWED_ORIGINS=*,\
LOG_LEVEL=info,\
LOG_FORMAT=json,\
LOG_REQUESTS=true" \
    --set-secrets="\
DB_PASSWORD=${APP_NAME}-db-password:latest,\
JWT_SECRET=${APP_NAME}-jwt-secret:latest" \
    --quiet

BACKEND_URL=$(gcloud run services describe "$BACKEND_SERVICE" --region="$REGION" --format="value(status.url)")
ok "Backend deployed at: $BACKEND_URL"

# =============================================================================
# Step 9: Deploy Frontend to Cloud Run
# =============================================================================
echo ""
info "Step 9/9: Deploying frontend to Cloud Run..."

# Rebuild frontend with the actual backend URL
info "Rebuilding frontend with backend URL..."
docker build \
    --target production \
    --build-arg VITE_API_URL="${BACKEND_URL}/api/v1" \
    -t "$FRONTEND_IMAGE" \
    -f frontend/Dockerfile.cloudrun \
    frontend/
docker push "$FRONTEND_IMAGE"

gcloud run deploy "$FRONTEND_SERVICE" \
    --image="$FRONTEND_IMAGE" \
    --region="$REGION" \
    --platform=managed \
    --allow-unauthenticated \
    --port=8080 \
    --cpu=1 \
    --memory=256Mi \
    --min-instances=0 \
    --max-instances=3 \
    --set-env-vars="BACKEND_URL=${BACKEND_URL}" \
    --quiet

FRONTEND_URL=$(gcloud run services describe "$FRONTEND_SERVICE" --region="$REGION" --format="value(status.url)")
ok "Frontend deployed at: $FRONTEND_URL"

# =============================================================================
# Update backend CORS with actual frontend URL
# =============================================================================
info "Updating backend CORS with frontend URL..."
gcloud run services update "$BACKEND_SERVICE" \
    --region="$REGION" \
    --update-env-vars="CORS_ALLOWED_ORIGINS=${FRONTEND_URL},FRONTEND_URL=${FRONTEND_URL}" \
    --quiet
ok "Backend CORS updated."

# =============================================================================
# Summary
# =============================================================================
echo ""
echo "============================================================================="
echo -e "${GREEN}  ☕ Coffee Shop ERP — Deployment Complete!${NC}"
echo "============================================================================="
echo ""
echo -e "  ${CYAN}Frontend:${NC}  $FRONTEND_URL"
echo -e "  ${CYAN}Backend:${NC}   $BACKEND_URL"
echo -e "  ${CYAN}Health:${NC}    $BACKEND_URL/health"
echo ""
echo -e "  ${CYAN}Cloud SQL:${NC} $SQL_CONNECTION_NAME"
echo -e "  ${CYAN}Redis:${NC}     $REDIS_HOST:$REDIS_PORT"
echo ""
echo "============================================================================="
echo -e "${YELLOW}  NEXT STEPS:${NC}"
echo ""
echo "  1. Run migrations:"
echo -e "     ${GREEN}gcloud run jobs execute ${APP_NAME}-migrate --region=$REGION${NC}"
echo "     OR connect via Cloud SQL Proxy and run locally:"
echo -e "     ${GREEN}cloud_sql_proxy -instances=$SQL_CONNECTION_NAME=tcp:5432 &${NC}"
echo -e "     ${GREEN}DB_HOST=localhost DB_PASSWORD='<see Secret Manager>' go run backend/cmd/migrate/main.go up${NC}"
echo ""
echo "  2. Seed the database:"
echo -e "     ${GREEN}DB_HOST=localhost DB_PASSWORD='<see Secret Manager>' go run backend/cmd/seed/main.go${NC}"
echo ""
echo "  3. Test the deployment:"
echo -e "     ${GREEN}curl $BACKEND_URL/health${NC}"
echo -e "     Open ${FRONTEND_URL} in your browser"
echo ""
echo "============================================================================="
