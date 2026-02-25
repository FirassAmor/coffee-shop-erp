# ☁️ Deploying Coffee Shop ERP to Google GKE

## Prerequisites

| Tool            | Install                                              |
| --------------- | ---------------------------------------------------- |
| **gcloud CLI**  | [Install](https://cloud.google.com/sdk/docs/install) |
| **kubectl**     | `gcloud components install kubectl`                  |
| **Docker**      | [Install](https://docs.docker.com/get-docker/)       |
| **GCP Project** | With billing enabled                                 |

## Architecture

```
┌─────────────┐      ┌──────────────────────────────────────┐
│   Browser   │─────▶│  GKE Ingress (L7 Load Balancer)      │
└─────────────┘      └─────┬───────────────────┬────────────┘
                           │ /*                │ /api/*
                  ┌────────▼────────┐ ┌───────▼──────────┐
                  │  Frontend       │ │  Backend (Go)    │
                  │  (nginx + SPA)  │ │  + SQL Proxy     │
                  │  2 replicas     │ │  2 replicas      │
                  └─────────────────┘ └───┬──────────┬───┘
                                          │          │
                                 ┌────────▼──┐ ┌───▼──────────┐
                                 │ Cloud SQL │ │ Memorystore  │
                                 │ PostgreSQL│ │ Redis (VPC)  │
                                 └───────────┘ └──────────────┘
```

## Quick Setup

### 1. Create GKE Infrastructure (one-time)

```bash
chmod +x setup-gke.sh
./setup-gke.sh
```

This creates the GKE cluster, Artifact Registry, service account, and prints the GitHub secrets to configure.

### 2. Configure GitHub Secrets

Go to **Settings → Secrets and variables → Actions** in your GitHub repo and add:

| Secret             | Description                                  |
| ------------------ | -------------------------------------------- |
| `GCP_PROJECT_ID`   | Your GCP project ID (e.g. `coffee-shop-erp`) |
| `GCP_SA_KEY`       | Contents of `gha-sa-key.json`                |
| `GKE_CLUSTER_NAME` | GKE cluster name (e.g. `coffee-shop-gke`)    |
| `GKE_CLUSTER_ZONE` | Cluster zone (e.g. `europe-west1-b`)         |
| `DB_PASSWORD`      | Cloud SQL database password                  |
| `JWT_SECRET`       | JWT signing secret                           |

### 3. Deploy

Push to `main` or trigger the workflow manually:

```bash
git push origin main
```

The CI/CD pipeline will:

1. Build & push backend, frontend, and dbtools images to Artifact Registry
2. Run database migrations
3. Deploy all Kubernetes resources
4. Wait for rollout and print the Ingress IP

## Kubernetes Resources

All manifests live in `k8s/`:

| File                       | Description                                 |
| -------------------------- | ------------------------------------------- |
| `namespace.yaml`           | `coffee-shop` namespace                     |
| `configmap.yaml`           | Non-sensitive backend config                |
| `secrets.yaml`             | Secret template (don't commit real values!) |
| `backend-deployment.yaml`  | Backend + Cloud SQL Proxy sidecar           |
| `backend-service.yaml`     | ClusterIP → backend pods                    |
| `frontend-deployment.yaml` | Frontend nginx container                    |
| `frontend-service.yaml`    | ClusterIP → frontend pods                   |
| `ingress.yaml`             | L7 load balancer with path routing          |
| `migrate-job.yaml`         | Database migration Job                      |

## Manual Deployment

```bash
# Get cluster credentials
gcloud container clusters get-credentials coffee-shop-gke --zone europe-west1-b

# Apply all manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/

# Check status
kubectl get all -n coffee-shop
kubectl get ingress -n coffee-shop
```

## Monitoring

```bash
# Pod status
kubectl get pods -n coffee-shop

# Backend logs
kubectl logs -l component=backend -n coffee-shop -f

# Frontend logs
kubectl logs -l component=frontend -n coffee-shop -f

# Migration logs
kubectl logs job/migrate -c migrate -n coffee-shop
```

## Estimated Costs

| Service           | Config                     | ~Monthly Cost    |
| ----------------- | -------------------------- | ---------------- |
| GKE cluster       | 2 e2-medium nodes          | ~$50             |
| Cloud SQL         | db-f1-micro, PostgreSQL 15 | ~$7-10           |
| Memorystore Redis | 1GB Basic                  | ~$30             |
| Load Balancer     | GCE Ingress                | ~$18             |
| Artifact Registry | Docker images              | ~$0.10/GB        |
| **Total**         |                            | **~$105-110/mo** |

## Tear Down

```bash
# Delete GKE resources
kubectl delete namespace coffee-shop

# Delete GKE cluster
gcloud container clusters delete coffee-shop-gke --zone europe-west1-b --quiet

# Delete Artifact Registry
gcloud artifacts repositories delete coffee-shop-erp --location=europe-west1 --quiet

# Delete service account
gcloud iam service-accounts delete github-actions-deployer@PROJECT_ID.iam.gserviceaccount.com --quiet
```

## Troubleshooting

| Issue                        | Fix                                                              |
| ---------------------------- | ---------------------------------------------------------------- |
| Pods in CrashLoopBackOff     | `kubectl logs <pod> -n coffee-shop` — check env vars             |
| Ingress shows no IP          | Wait 5-10 min for GCE LB provisioning                            |
| Cloud SQL connection refused | Verify SQL Proxy sidecar is running and instance name is correct |
| Redis connection refused     | Ensure GKE cluster is VPC-native and Redis IP is correct         |
| Migrations fail              | Check `kubectl logs job/migrate -c migrate -n coffee-shop`       |
| 502 Bad Gateway              | Backend pods not ready — check readiness probes and logs         |
