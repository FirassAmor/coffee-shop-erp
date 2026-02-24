# Deployment Topologies

This document covers infrastructure layouts, scaling strategies, and CI/CD pipelines for each multi-tenancy approach.

---

## Topology 1: Single-Instance (Current / Development)

For small deployments or development environments.

```
┌─────────────────────────────────────────────┐
│              Single Server / VM              │
│                                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ Frontend │  │ Backend  │  │PostgreSQL│  │
│  │ (Nginx)  │  │ (Go/Gin) │  │          │  │
│  │ :3003    │  │ :8083    │  │ :5436    │  │
│  └──────────┘  └──────────┘  └──────────┘  │
│                                             │
│  ┌──────────┐                               │
│  │  Redis   │                               │
│  │  :6382   │                               │
│  └──────────┘                               │
└─────────────────────────────────────────────┘
```

**Specs:** 2-4 vCPU, 4-8GB RAM, 50GB SSD
**Supports:** ~10-50 restaurants, ~100 concurrent users
**Cost:** ~$20-50/month (single cloud VM)
**Used for:** Development, staging, small self-hosted deployments

---

## Topology 2: Containerized with Docker Compose (Current)

What the project uses today via `docker-compose.yml`.

```
┌─────────────────────────────────────────────────────┐
│                  Docker Host                         │
│                                                     │
│  ┌──────────────┐  ┌──────────────┐                 │
│  │   frontend   │  │   backend    │                 │
│  │  (Node/Vite) │  │  (Go/Gin)   │                 │
│  │  Port: 3003  │  │  Port: 8083 │                 │
│  └──────┬───────┘  └──────┬──────┘                 │
│         │                  │                        │
│         │    docker network (bridge)                │
│         │                  │                        │
│  ┌──────▼──────┐  ┌───────▼──────┐                 │
│  │  postgres   │  │    redis     │                 │
│  │  Port: 5436 │  │  Port: 6382 │                 │
│  │  Vol: pgdata│  │  Vol: redis  │                 │
│  └─────────────┘  └──────────────┘                 │
└─────────────────────────────────────────────────────┘
```

**Specs:** 4 vCPU, 8GB RAM, 100GB SSD
**Supports:** ~50-200 restaurants, ~500 concurrent users
**Cost:** ~$50-100/month
**Used for:** Small production deployments, staging

---

## Topology 3: Cloud-Native with Kubernetes (Recommended for Growth)

Horizontal scaling with managed services.

```
                          ┌───────────────┐
                          │   Cloud LB    │
                          │  (L7 / HTTPS) │
                          └───────┬───────┘
                                  │
                          ┌───────▼───────┐
                          │ Ingress Ctrl  │
                          │   (Nginx)     │
                          └───────┬───────┘
                                  │
                    ┌─────────────┼──────────────┐
                    │             │              │
              ┌─────▼─────┐ ┌────▼────┐ ┌───────▼──────┐
              │  Frontend │ │ Backend │ │   Backend    │
              │  Pod (x2) │ │ Pod (x3)│ │   Pod (x3)  │
              │  (Nginx + │ │ (Go API)│ │ (WebSocket)  │
              │   React)  │ │         │ │              │
              └───────────┘ └────┬────┘ └───────┬──────┘
                                 │              │
                    ┌────────────┼──────────────┘
                    │            │
              ┌─────▼──────┐ ┌──▼──────────┐
              │ PgBouncer  │ │    Redis     │
              │   (x2)     │ │  (Sentinel)  │
              └─────┬──────┘ └─────────────┘
                    │
         ┌──────────┼──────────┐
         │                     │
   ┌─────▼───────┐   ┌────────▼────────┐
   │ PostgreSQL  │   │  PostgreSQL     │
   │  Primary    │   │  Read Replica   │
   │             │   │  (Reporting)    │
   └─────────────┘   └─────────────────┘
```

### Kubernetes Manifests (Key Components)

**Backend Deployment:**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend-api
  labels:
    app: coffee-erp
    component: backend
spec:
  replicas: 3
  selector:
    matchLabels:
      component: backend
  template:
    metadata:
      labels:
        component: backend
    spec:
      containers:
      - name: backend
        image: gcr.io/coffee-erp/backend:latest
        ports:
        - containerPort: 8083
        resources:
          requests:
            cpu: "250m"
            memory: "256Mi"
          limits:
            cpu: "1000m"
            memory: "512Mi"
        env:
        - name: DB_HOST
          valueFrom:
            secretKeyRef:
              name: db-credentials
              key: host
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              name: db-credentials
              key: password
        - name: REDIS_URL
          value: "redis-sentinel:26379"
        livenessProbe:
          httpGet:
            path: /health
            port: 8083
          initialDelaySeconds: 10
          periodSeconds: 30
        readinessProbe:
          httpGet:
            path: /ready
            port: 8083
          initialDelaySeconds: 5
          periodSeconds: 10
```

**Horizontal Pod Autoscaler:**
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: backend-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: backend-api
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

**WebSocket Deployment (Separate for Sticky Sessions):**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: backend-ws
spec:
  replicas: 2
  template:
    spec:
      containers:
      - name: backend-ws
        image: gcr.io/coffee-erp/backend:latest
        command: ["./backend", "--mode=websocket"]
        ports:
        - containerPort: 8084
---
apiVersion: v1
kind: Service
metadata:
  name: backend-ws
  annotations:
    # Enable sticky sessions for WebSocket
    nginx.ingress.kubernetes.io/affinity: "cookie"
    nginx.ingress.kubernetes.io/session-cookie-name: "ws-route"
spec:
  selector:
    component: backend-ws
  ports:
  - port: 8084
```

**Specs:**
- Nodes: 3-5 (n1-standard-2 or equivalent)
- Managed PostgreSQL (Cloud SQL / RDS)
- Managed Redis (Memorystore / ElastiCache)

**Supports:** 500-5,000 restaurants, 10,000+ concurrent users
**Cost:** ~$500-2,000/month
**Used for:** Production SaaS deployment

---

## Topology 4: Multi-Region (Enterprise / Data Residency)

For DB-per-tenant with regional requirements.

```
                      ┌──────────────────┐
                      │  Global DNS      │
                      │  (GeoDNS /       │
                      │   Cloud DNS)     │
                      └────────┬─────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
     ┌────────▼──────┐ ┌──────▼──────┐ ┌───────▼───────┐
     │  US Region    │ │  EU Region  │ │  APAC Region  │
     │               │ │             │ │               │
     │ ┌──────────┐  │ │ ┌────────┐  │ │ ┌──────────┐  │
     │ │ K8s      │  │ │ │ K8s    │  │ │ │ K8s      │  │
     │ │ Cluster  │  │ │ │Cluster │  │ │ │ Cluster  │  │
     │ └────┬─────┘  │ │ └───┬────┘  │ │ └────┬─────┘  │
     │      │        │ │     │       │ │      │        │
     │ ┌────▼─────┐  │ │ ┌───▼────┐  │ │ ┌────▼─────┐  │
     │ │Platform  │  │ │ │Platform│  │ │ │Platform  │  │
     │ │DB (Primary)│ │ │DB(Read)│  │ │ │DB (Read) │  │
     │ │          │  │ │ │        │  │ │ │          │  │
     │ │Tenant DBs│  │ │ │Tenant  │  │ │ │Tenant    │  │
     │ │(US based)│  │ │ │DBs (EU)│  │ │ │DBs(APAC) │  │
     │ └──────────┘  │ │ └────────┘  │ │ └──────────┘  │
     └───────────────┘ └─────────────┘ └───────────────┘
```

**Supports:** Enterprise deployments with data residency requirements
**Cost:** $5,000-20,000+/month
**Used for:** GDPR compliance, multi-national deployments

---

## CI/CD Pipeline

### Pipeline Architecture

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│  Commit  │───▶│  Build   │───▶│   Test   │───▶│  Deploy  │───▶│  Verify  │
│          │    │          │    │          │    │ (Staging) │    │          │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘
                                                     │
                                                     ▼
                                               ┌──────────┐    ┌──────────┐
                                               │  Deploy  │───▶│  Verify  │
                                               │  (Prod)  │    │  (Prod)  │
                                               └──────────┘    └──────────┘
```

### Google Cloud Build (cloudbuild.yaml)

```yaml
steps:
  # Step 1: Run backend tests
  - name: 'golang:1.22'
    entrypoint: 'bash'
    args:
      - '-c'
      - |
        cd backend
        go test -v -race -cover ./...
    id: 'test-backend'

  # Step 2: Run frontend tests
  - name: 'node:20'
    entrypoint: 'bash'
    args:
      - '-c'
      - |
        cd frontend
        npm ci
        npm run lint
        npm run typecheck
        npm run test
    id: 'test-frontend'

  # Step 3: Build backend image
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-t', 'gcr.io/$PROJECT_ID/backend:$COMMIT_SHA', './backend']
    id: 'build-backend'
    waitFor: ['test-backend']

  # Step 4: Build frontend image
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-t', 'gcr.io/$PROJECT_ID/frontend:$COMMIT_SHA', './frontend']
    id: 'build-frontend'
    waitFor: ['test-frontend']

  # Step 5: Push images
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', 'gcr.io/$PROJECT_ID/backend:$COMMIT_SHA']
    waitFor: ['build-backend']

  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', 'gcr.io/$PROJECT_ID/frontend:$COMMIT_SHA']
    waitFor: ['build-frontend']

  # Step 6: Run migrations
  - name: 'gcr.io/$PROJECT_ID/backend:$COMMIT_SHA'
    args: ['go', 'run', 'cmd/migrate/main.go', 'up']
    env:
      - 'DB_HOST=${_DB_HOST}'
      - 'DB_NAME=${_DB_NAME}'
    secretEnv: ['DB_PASSWORD']
    id: 'migrate'

  # Step 7: Deploy to Cloud Run / GKE
  - name: 'gcr.io/cloud-builders/gke-deploy'
    args:
      - run
      - --filename=k8s/
      - --image=gcr.io/$PROJECT_ID/backend:$COMMIT_SHA
      - --cluster=${_CLUSTER_NAME}
      - --location=${_CLUSTER_LOCATION}
    waitFor: ['migrate']

substitutions:
  _CLUSTER_NAME: coffee-erp-cluster
  _CLUSTER_LOCATION: us-central1
  _DB_HOST: /cloudsql/project:region:instance

availableSecrets:
  secretManager:
    - versionName: projects/$PROJECT_ID/secrets/db-password/versions/latest
      env: DB_PASSWORD

timeout: '1200s'
options:
  machineType: 'E2_HIGHCPU_8'
```

### Migration CI/CD for Multi-Tenant Approaches

**Shared DB (Current):**
```
Deploy → Run Migrations (once) → Rolling Update Pods → Verify
```

**Schema-per-Tenant:**
```
Deploy → Run Platform Migrations → Run Tenant Migrations (iterate schemas) → Rolling Update → Verify
```

**DB-per-Tenant:**
```
Deploy → Run Platform DB Migrations → Run Tenant DB Migrations (parallel, rate-limited) → Rolling Update → Verify
                                              │
                                     ┌────────┼────────┐
                                     │        │        │
                                  Tenant 1  Tenant 2  Tenant N
                                  (pass)    (fail)    (pass)
                                              │
                                     Retry / Alert / Rollback
```

---

## Scaling Strategies

### Vertical Scaling (Scale Up)

| Component | Start | Medium | Large |
|-----------|-------|--------|-------|
| Backend Pod | 256MB / 0.25 CPU | 512MB / 1 CPU | 1GB / 2 CPU |
| PostgreSQL | 2 vCPU / 8GB | 4 vCPU / 16GB | 8 vCPU / 32GB |
| Redis | 1GB | 4GB | 16GB |

### Horizontal Scaling (Scale Out)

| Component | Strategy | Trigger |
|-----------|----------|---------|
| Backend API | HPA on CPU/Memory | CPU > 70% |
| WebSocket | HPA on connections | Connections > 1000/pod |
| PostgreSQL | Read replicas | Read latency > 100ms |
| Redis | Sentinel / Cluster | Memory > 80% |
| PgBouncer | Add instances | Client connections > 500/instance |

### Caching Strategy

```
Request → Check Redis Cache → Hit? → Return cached
                 │
                 No
                 │
                 ▼
          Query PostgreSQL → Store in Redis (TTL) → Return
```

Cache keys include tenant ID:
```
menu:{restaurant_id}:categories     TTL: 5min
menu:{restaurant_id}:items          TTL: 5min
table:{restaurant_id}:list          TTL: 30s
restaurant:{id}:settings            TTL: 10min
```

Invalidation: Write-through (update cache on mutation) or event-driven (WebSocket broadcasts trigger cache invalidation).

---

## Zero-Downtime Deployment

### Rolling Update Strategy

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxUnavailable: 0        # Never remove a pod before new one is ready
      maxSurge: 1              # Add 1 new pod at a time
  minReadySeconds: 10          # Wait 10s after ready before proceeding
```

### Deployment Order

1. **Run migrations** (must be backward-compatible with current code)
2. **Deploy new backend pods** (rolling update, zero downtime)
3. **Deploy new frontend pods** (rolling update)
4. **Verify health** (automated smoke tests)
5. **Rollback if needed** (`kubectl rollout undo`)

### Backward-Compatible Migrations

Migrations must work with both old and new code simultaneously:

**Adding a column:**
```sql
-- Safe: old code ignores the new column
ALTER TABLE orders ADD COLUMN delivery_fee NUMERIC(10,2) DEFAULT 0;
```

**Renaming a column (two-step):**
```sql
-- Migration 1: Add new column, backfill
ALTER TABLE orders ADD COLUMN total_amount NUMERIC(10,2);
UPDATE orders SET total_amount = total;

-- Deploy new code that writes to both columns

-- Migration 2: Drop old column (after all pods use new code)
ALTER TABLE orders DROP COLUMN total;
```

**Removing a column (two-step):**
```sql
-- Step 1: Deploy code that no longer reads the column
-- Step 2: Migration drops the column
ALTER TABLE orders DROP COLUMN legacy_field;
```

---

## Monitoring and Observability

### Stack

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Application │────▶│  Prometheus  │────▶│   Grafana    │
│  Metrics     │     │              │     │  Dashboards  │
└──────────────┘     └──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Application │────▶│   Loki /     │────▶│   Grafana    │
│  Logs        │     │ Cloud Logging│     │  Log Viewer  │
└──────────────┘     └──────────────┘     └──────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Application │────▶│   Jaeger /   │────▶│   Trace      │
│  Traces      │     │ Cloud Trace  │     │   Viewer     │
└──────────────┘     └──────────────┘     └──────────────┘
```

### Key Dashboards

1. **Platform Overview**: Total requests, error rate, latency P50/P95/P99
2. **Per-Tenant**: Requests, errors, latency, DB query time per restaurant
3. **Database**: Connection pool utilization, query latency, table sizes
4. **WebSocket**: Active connections, message throughput, reconnection rate
5. **Business**: Orders/hour, revenue, active sessions per restaurant

### Alerting Rules

| Alert | Condition | Severity |
|-------|-----------|----------|
| High Error Rate | 5xx rate > 1% for 5min | Critical |
| High Latency | P99 > 2s for 5min | Warning |
| DB Connection Exhaustion | Pool > 90% utilized | Critical |
| Pod OOM | Memory > 95% | Warning |
| WebSocket Disconnections | Reconnect rate > 10/min | Warning |
| Migration Failure | Any tenant migration fails | Critical |
| Disk Usage | > 85% | Warning |
