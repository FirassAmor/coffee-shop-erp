# ☁️ Deploying Coffee Shop ERP to Google Cloud Run

## Prerequisites

| Tool            | Install                                              |
| --------------- | ---------------------------------------------------- |
| **gcloud CLI**  | [Install](https://cloud.google.com/sdk/docs/install) |
| **Docker**      | [Install](https://docs.docker.com/get-docker/)       |
| **GCP Project** | With billing enabled                                 |

## Quick Deploy

```bash
# Make executable (Git Bash / WSL on Windows)
chmod +x deploy.sh

# Run the deployment
./deploy.sh

# Or with pre-set variables:
GCP_PROJECT_ID=my-project GCP_REGION=europe-west1 ./deploy.sh
```

The script is fully interactive and will:

1. Prompt for your GCP Project ID and region
2. Enable all required APIs
3. Create Cloud SQL (PostgreSQL), Memorystore (Redis), VPC Connector
4. Generate secure passwords and store them in **Secret Manager**
5. Build & push Docker images to Artifact Registry
6. Deploy backend and frontend to Cloud Run
7. Configure CORS with the frontend URL

## After Deployment

### Run Migrations & Seed Data

```bash
# Install Cloud SQL Proxy
# https://cloud.google.com/sql/docs/postgres/sql-proxy

# Start the proxy (replace with your connection name from deploy output)
cloud_sql_proxy -instances=PROJECT:REGION:coffee-shop-erp-db=tcp:5432 &

# Get the DB password from Secret Manager
gcloud secrets versions access latest --secret="coffee-shop-erp-db-password"

# Run migrations
cd backend
DB_HOST=localhost DB_PORT=5432 DB_PASSWORD='<password>' go run cmd/migrate/main.go up

# Seed data
DB_HOST=localhost DB_PORT=5432 DB_PASSWORD='<password>' go run cmd/seed/main.go
```

### View Secrets

```bash
# View database password
gcloud secrets versions access latest --secret="coffee-shop-erp-db-password"

# View JWT secret
gcloud secrets versions access latest --secret="coffee-shop-erp-jwt-secret"
```

### View Logs

```bash
# Backend logs
gcloud run services logs read coffee-shop-erp-backend --region=REGION --limit=50

# Frontend logs
gcloud run services logs read coffee-shop-erp-frontend --region=REGION --limit=50
```

## Architecture

```
┌─────────────┐     ┌─────────────────┐
│   Browser   │────▶│  Cloud Run:     │
│             │     │  Frontend       │
└─────────────┘     │  (nginx + SPA)  │
                    └────────┬────────┘
                             │ VITE_API_URL
                    ┌────────▼────────┐
                    │  Cloud Run:     │
                    │  Backend (Go)   │
                    └──┬──────────┬───┘
                       │          │
              ┌────────▼──┐  ┌───▼──────────┐
              │ Cloud SQL │  │ Memorystore  │
              │ PostgreSQL│  │ Redis        │
              └───────────┘  └──────────────┘
```

## GCP Services & Estimated Costs

| Service              | Config                     | ~Monthly Cost     |
| -------------------- | -------------------------- | ----------------- |
| Cloud Run (backend)  | 0-5 instances, 512MB       | $0-5 (free tier)  |
| Cloud Run (frontend) | 0-3 instances, 256MB       | $0-3 (free tier)  |
| Cloud SQL            | db-f1-micro, PostgreSQL 15 | ~$7-10            |
| Memorystore Redis    | 1GB Basic                  | ~$30              |
| Artifact Registry    | Docker images              | ~$0.10/GB         |
| VPC Connector        | 2-3 instances              | ~$0 (included)    |
| **Total**            |                            | **~$40-50/month** |

## Tear Down

```bash
# Delete everything (careful — this is irreversible!)
gcloud run services delete coffee-shop-erp-backend --region=REGION --quiet
gcloud run services delete coffee-shop-erp-frontend --region=REGION --quiet
gcloud sql instances delete coffee-shop-erp-db --quiet
gcloud redis instances delete coffee-shop-erp-redis --region=REGION --quiet
gcloud compute networks vpc-access connectors delete coffee-shop-erp-connector --region=REGION --quiet
gcloud artifacts repositories delete coffee-shop-erp --location=REGION --quiet
gcloud secrets delete coffee-shop-erp-db-password --quiet
gcloud secrets delete coffee-shop-erp-jwt-secret --quiet
```

## Troubleshooting

| Issue                       | Fix                                                                     |
| --------------------------- | ----------------------------------------------------------------------- |
| Backend can't connect to DB | Check Cloud SQL instance is running, VPC connector is active            |
| Frontend shows blank page   | Check `VITE_API_URL` was set correctly at build time                    |
| CORS errors                 | Backend CORS is auto-updated; check with `gcloud run services describe` |
| Cold start slow             | Set `--min-instances=1` for always-on (costs more)                      |
| Redis connection refused    | Ensure VPC connector is properly connected to the default network       |
