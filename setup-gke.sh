#!/usr/bin/env bash
# =============================================================================
# Coffee Shop ERP - GKE Infrastructure Setup Script
# =============================================================================
# One-time script to create the GKE cluster and configure GitHub Actions access.
# Prerequisites: gcloud CLI authenticated with project owner permissions.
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
# Configuration
# =============================================================================
PROJECT_ID="${GCP_PROJECT_ID:-coffee-shop-erp}"
REGION="${GCP_REGION:-europe-west1}"
ZONE="${GCP_ZONE:-europe-west1-b}"
CLUSTER_NAME="${GKE_CLUSTER_NAME:-coffee-shop-gke}"
APP_NAME="coffee-shop-erp"
SA_NAME="github-actions-deployer"
AR_REPO="${APP_NAME}"

# =============================================================================
# Pre-flight
# =============================================================================
command -v gcloud >/dev/null 2>&1 || err "gcloud CLI not installed."
command -v kubectl >/dev/null 2>&1 || err "kubectl not installed."

echo ""
info "Project:  $PROJECT_ID"
info "Region:   $REGION"
info "Zone:     $ZONE"
info "Cluster:  $CLUSTER_NAME"
echo ""
read -rp "Press Enter to continue or Ctrl+C to abort..."

gcloud config set project "$PROJECT_ID" --quiet

# =============================================================================
# Step 1: Enable APIs
# =============================================================================
echo ""
info "Step 1/6: Enabling required APIs..."
gcloud services enable \
    container.googleapis.com \
    artifactregistry.googleapis.com \
    sqladmin.googleapis.com \
    secretmanager.googleapis.com \
    compute.googleapis.com \
    iam.googleapis.com \
    --quiet
ok "APIs enabled."

# =============================================================================
# Step 2: Create Artifact Registry (if not exists)
# =============================================================================
echo ""
info "Step 2/6: Creating Artifact Registry..."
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

# =============================================================================
# Step 3: Create GKE Cluster
# =============================================================================
echo ""
info "Step 3/6: Creating GKE cluster..."
if gcloud container clusters describe "$CLUSTER_NAME" --zone="$ZONE" &>/dev/null; then
    ok "GKE cluster '$CLUSTER_NAME' already exists."
else
    gcloud container clusters create "$CLUSTER_NAME" \
        --zone="$ZONE" \
        --num-nodes=2 \
        --machine-type=e2-medium \
        --disk-size=30 \
        --enable-ip-alias \
        --workload-pool="${PROJECT_ID}.svc.id.goog" \
        --enable-autoscaling \
        --min-nodes=1 \
        --max-nodes=4 \
        --quiet
    ok "GKE cluster '$CLUSTER_NAME' created."
fi

# Get credentials
gcloud container clusters get-credentials "$CLUSTER_NAME" --zone="$ZONE" --quiet
ok "kubectl configured for cluster '$CLUSTER_NAME'."

# =============================================================================
# Step 4: Create Service Account for GitHub Actions
# =============================================================================
echo ""
info "Step 4/6: Creating service account for GitHub Actions..."
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

if gcloud iam service-accounts describe "$SA_EMAIL" &>/dev/null; then
    ok "Service account '$SA_NAME' already exists."
else
    gcloud iam service-accounts create "$SA_NAME" \
        --display-name="GitHub Actions Deployer" \
        --quiet
    ok "Service account '$SA_NAME' created."
fi

# Grant required roles
ROLES=(
    "roles/container.developer"
    "roles/artifactregistry.writer"
    "roles/secretmanager.secretAccessor"
    "roles/iam.serviceAccountUser"
)

for ROLE in "${ROLES[@]}"; do
    gcloud projects add-iam-policy-binding "$PROJECT_ID" \
        --member="serviceAccount:${SA_EMAIL}" \
        --role="$ROLE" \
        --quiet > /dev/null
done
ok "IAM roles assigned to service account."

# Create and download key
KEY_FILE="gha-sa-key.json"
info "Creating service account key..."
gcloud iam service-accounts keys create "$KEY_FILE" \
    --iam-account="$SA_EMAIL" \
    --quiet
ok "Key saved to $KEY_FILE"

# =============================================================================
# Step 5: Create Kubernetes Namespace and Secrets
# =============================================================================
echo ""
info "Step 5/6: Setting up Kubernetes namespace..."
kubectl apply -f k8s/namespace.yaml

# Get secrets from Secret Manager (if they exist)
DB_PASSWORD=""
JWT_SECRET=""
if gcloud secrets describe "${APP_NAME}-db-password" &>/dev/null; then
    DB_PASSWORD=$(gcloud secrets versions access latest --secret="${APP_NAME}-db-password")
    info "Retrieved DB_PASSWORD from Secret Manager."
fi
if gcloud secrets describe "${APP_NAME}-jwt-secret" &>/dev/null; then
    JWT_SECRET=$(gcloud secrets versions access latest --secret="${APP_NAME}-jwt-secret")
    info "Retrieved JWT_SECRET from Secret Manager."
fi

if [[ -n "$DB_PASSWORD" && -n "$JWT_SECRET" ]]; then
    kubectl create secret generic backend-secrets \
        --namespace=coffee-shop \
        --from-literal=DB_PASSWORD="$DB_PASSWORD" \
        --from-literal=JWT_SECRET="$JWT_SECRET" \
        --dry-run=client -o yaml | kubectl apply -f -
    ok "Kubernetes secrets created from Secret Manager."
else
    warn "Secrets not found in Secret Manager. Create them manually:"
    echo "  kubectl create secret generic backend-secrets \\"
    echo "    --namespace=coffee-shop \\"
    echo "    --from-literal=DB_PASSWORD='<password>' \\"
    echo "    --from-literal=JWT_SECRET='<secret>'"
fi

# =============================================================================
# Step 6: Summary
# =============================================================================
echo ""
echo "============================================================================="
echo -e "${GREEN}  ☕ GKE Infrastructure Setup Complete!${NC}"
echo "============================================================================="
echo ""
echo -e "  ${CYAN}Cluster:${NC}  $CLUSTER_NAME (zone: $ZONE)"
echo -e "  ${CYAN}Registry:${NC} ${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}"
echo ""
echo "============================================================================="
echo -e "${YELLOW}  GITHUB SECRETS TO CONFIGURE:${NC}"
echo ""
echo "  Go to: https://github.com/<your-org>/<your-repo>/settings/secrets/actions"
echo ""
echo "  GCP_PROJECT_ID    = $PROJECT_ID"
echo "  GCP_SA_KEY        = $(cat $KEY_FILE | base64 -w 0 | head -c 40)... (contents of $KEY_FILE)"
echo "  GKE_CLUSTER_NAME  = $CLUSTER_NAME"
echo "  GKE_CLUSTER_ZONE  = $ZONE"
echo "  DB_PASSWORD       = (from Secret Manager or your records)"
echo "  JWT_SECRET        = (from Secret Manager or your records)"
echo ""
echo -e "  ${RED}IMPORTANT:${NC} Delete $KEY_FILE after adding it to GitHub Secrets!"
echo ""
echo "============================================================================="
