#!/bin/bash

# Coffee Shop ERP - Google Cloud Database Reset
# This script runs the database reset job on Google Cloud Build

set -e

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ID=${1:-}
REGION=${2:-europe-west1}
CLOUD_SQL_INSTANCE="${PROJECT_ID}:${REGION}:coffee-shop-erp-db"
REGISTRY_URL="${REGION}-docker.pkg.dev/${PROJECT_ID}/coffee-shop-erp"

# Validate inputs
if [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}Error: GCP Project ID is required${NC}"
    echo "Usage: $0 <PROJECT_ID> [REGION]"
    echo "Example: $0 my-gcp-project europe-west1"
    exit 1
fi

echo -e "${YELLOW}Project: ${NC}$PROJECT_ID"
echo -e "${YELLOW}Region: ${NC}$REGION"
echo -e "${YELLOW}Cloud SQL Instance: ${NC}$CLOUD_SQL_INSTANCE"
echo ""

# Confirm before proceeding
read -p "This will RESET your production database. Are you sure? (type 'yes' to confirm): " confirm
if [ "$confirm" != "yes" ]; then
    echo -e "${RED}Cancelled.${NC}"
    exit 1
fi

# Submit Cloud Build job
echo -e "${YELLOW}Submitting Cloud Build job...${NC}"
gcloud builds submit \
    --config=cloudbuild-db-reset.yaml \
    --substitutions=_REGION="$REGION",_CLOUD_SQL_INSTANCE="$CLOUD_SQL_INSTANCE",_REGISTRY_URL="$REGISTRY_URL" \
    --project="$PROJECT_ID" \
    "$(pwd)"

echo -e "${GREEN}✓ Cloud Build job submitted!${NC}"
echo ""
echo "Monitor the job at:"
echo "  https://console.cloud.google.com/cloud-build/builds?project=$PROJECT_ID"
echo ""
echo "Or check logs with:"
echo "  gcloud builds log --stream --project=$PROJECT_ID"
