# ⚡ 5-Minute Quick Start Deployment Guide

## 🎯 Fastest Path to Production

**Total time: 15-20 minutes**
**Cost: $10-20/month**
**Users: 200+ immediately**

---

## Choose Your Path (1 minute)

```bash
# Path A: Maximum savings + global deployment
# → Follow Fly.io Guide (20 min, $10-20/month)

# Path B: You already invested in GCP
# → Run existing deploy.sh (30 min, $30-50/month)
```

**Recommendation: Use Fly.io for fastest low-cost launch**

---

## 🚀 Fly.io Quick Path (Choose This for Cheapest)

### Step 0: Create Fly.io Account & Add Payment (3 min)

**First time only:**

1. Go to https://fly.io/app/sign-up
2. Sign up with GitHub or Email
3. Verify email
4. Go to **Billing** → **Add Payment Method**
   - Add credit card (you'll get $3/month free credit)
   - Free tier covers small apps but DB needs payment
5. Create organization (or use default)

Done! You're ready to deploy.

### Step 1: Install & Login (2 min)

```bash
# Install CLI
# macOS:
brew install flyctl

# Windows (PowerShell as Admin):
pwsh -c "iwr https://fly.io/install.ps1 -useb | iex"

# Linux:
curl -L https://fly.io/install.sh | sh

# Login
flyctl auth login
# Browser opens → approve → copy token back to terminal
```

Verify: `flyctl whoami`

### Step 2: Create Apps (2 min)

```bash
flyctl apps create coffee-shop-erp-api
flyctl apps create coffee-shop-erp-web
```

Save the app names shown!

### Step 3: Create Database from Scratch (3 min)

```bash
flyctl postgres create \
  --name coffee-shop-erp-db \
  --region ord \
  --vm-size shared-cpu-1x \
  --volume-size 10
```

When prompted:

- "Would you like to set up a secondary region?" → **no**
- "Select organization" → Select your organization

**IMPORTANT: Copy the connection string shown!**

Format: `postgres://postgres:PASSWORD@HOST:5432/coffee_shop_erp`

Save this somewhere safe (you'll need it in Step 5)

Verify it works:

```bash
flyctl postgres list
# Should show your coffee-shop-erp-db
```

### Step 4: Create Redis from Scratch (2 min)

**Option A: Free (Upstash) - Recommended**

1. Go to https://upstash.com
2. Click **Sign up** → Sign up with GitHub
3. Click **Create Database**
   - Name: `coffee-shop-erp`
   - Region: Choose closest to you
   - Type: Redis
4. Click **Create**
5. Go to **Details** tab
6. **Copy the Redis URL** (looks like: `redis://...@...`)
7. **Save it!**

**Option B: Fly Redis** (costs money)

```bash
flyctl redis create \
  --name coffee-shop-erp-redis \
  --region ord
```

Copy the connection string!

### Step 5: Deploy Backend (5 min)

**Get your credentials first:**

- Postgres values from Step 3
- Redis URL from Step 4 (Upstash)

**Deploy:**

```bash
cd backend

# Skip flyctl launch since you already created the app in Step 2
# Just deploy directly!
```

**Create app database (one-time):**

```bash
# Check DBs
flyctl postgres db list -a coffee-shop-erp-db

# If coffee_shop_erp is missing, create it:
flyctl postgres connect -a coffee-shop-erp-db -d postgres -u postgres -p YOUR_DB_PASSWORD
# In psql:
# CREATE DATABASE coffee_shop_erp;
# \q
```

**Set environment variables:**

```bash
# PowerShell: Set all secrets (one line or use backticks for line breaks)
# Generate a secure JWT_SECRET: Use a random string like: $(openssl rand -hex 32)
# Or use PowerShell: -join ((65..90) + (97..122) | Get-Random -Count 32 | % {[char]$_})

# OPTION A: Single line (easiest):
flyctl secrets set --app coffee-shop-erp-api DB_HOST=coffee-shop-erp-db.internal DB_PORT=5432 DB_USER=postgres DB_PASSWORD=YOUR_DB_PASSWORD DB_NAME=coffee_shop_erp DB_SSL_MODE=disable REDIS_URL=redis://default:YOUR_UPSTASH_PASSWORD@simple-bedbug-106792.upstash.io:6379 REDIS_TLS=true JWT_SECRET=YOUR_LONG_RANDOM_SECRET APP_PORT=8080

# OPTION B: PowerShell multiline (use backticks):
# flyctl secrets set `
#   --app coffee-shop-erp-api `
#   DB_HOST=coffee-shop-erp-db.internal `
#   DB_PORT=5432 `
#   DB_USER=postgres `
#   DB_PASSWORD=YOUR_DB_PASSWORD `
#   DB_NAME=coffee_shop_erp `
#   DB_SSL_MODE=disable `
#   REDIS_URL=redis://default:YOUR_UPSTASH_PASSWORD@simple-bedbug-106792.upstash.io:6379 `
#   REDIS_TLS=true `
#   JWT_SECRET=YOUR_LONG_RANDOM_SECRET `
#   APP_PORT=8080

# Deploy!
flyctl deploy --app coffee-shop-erp-api

# Check logs (old flyctl may not support --follow/-f)
flyctl logs --app coffee-shop-erp-api --no-tail

# Wait for green ✓ checkmark and "Deployment complete"
```

**Verify backend is running:**

```bash
flyctl status --app coffee-shop-erp-api
# Should show "Running"
```

### Step 6: Run Migrations & Seed Data (3 min)

```bash
# Run from backend folder on your machine (uses same env values)
cd backend

# PowerShell: set env vars for local migration/seed commands
$env:DB_HOST="coffee-shop-erp-db.internal"
$env:DB_PORT="5432"
$env:DB_USER="postgres"
$env:DB_PASSWORD="YOUR_DB_PASSWORD"
$env:DB_NAME="coffee_shop_erp"
$env:DB_SSL_MODE="disable"
$env:REDIS_URL="redis://default:YOUR_UPSTASH_PASSWORD@simple-bedbug-106792.upstash.io:6379"
$env:REDIS_TLS="true"
$env:JWT_SECRET="YOUR_LONG_RANDOM_SECRET"
$env:APP_PORT="8080"

# Run migrations (creates tables)
go run cmd/migrate/main.go up

# Seed test data
go run cmd/seed/main.go
```

**Save your backend URL for Step 8:**

```bash
flyctl status --app coffee-shop-erp-api
# Copy the URL shown (https://coffee-shop-erp-api.fly.dev)
```

### Step 7: Deploy Frontend (5 min)

```bash
cd ../frontend

# Create fly config
flyctl launch

# When prompted:
# - App name: coffee-shop-erp-web
# - Dockerfile: yes
# - Postgres: no

# Set the backend API URL
# (use the URL from Step 6)
flyctl secrets set --app coffee-shop-erp-web VITE_API_URL=https://coffee-shop-erp-api.fly.dev

# Deploy!
flyctl deploy --app coffee-shop-erp-web

# Check logs
flyctl logs --app coffee-shop-erp-web --no-tail

# Wait for green ✓ checkmark
```

**Verify frontend is running:**

```bash
flyctl status --app coffee-shop-erp-web
# Should show "Running" and your URL
```

### ✅ Done! (Total: ~20 minutes)

```bash
# Get your app URL
flyctl status --app coffee-shop-erp-web

# Open it
open https://coffee-shop-erp-web.fly.dev
```

---

## One-Click Deploy From GitHub (Run Workflow Button)

After first setup, you can deploy from GitHub UI with one click.

### 1) Add GitHub Secret (one-time)

Repository -> Settings -> Secrets and variables -> Actions -> New repository secret

- Name: `FLY_API_TOKEN`
- Value: output of an org-scoped CI token command:

```bash
fly tokens create org --org personal -x 720h
```

Notes:

- Do not use `flyctl auth token` for GitHub Actions. That token can require interactive discharge and fail in CI.
- App-scoped deploy tokens (`fly tokens create deploy --app ...`) only work for one app and will fail with `unauthorized` on the other app.
- After creating the new token, update the repository secret `FLY_API_TOKEN` and re-run the workflow.
- Optional (least privilege): use two secrets, `FLY_API_TOKEN_BACKEND` and `FLY_API_TOKEN_FRONTEND`, each created with `fly tokens create deploy --app ...` for its own app.

### 2) Use the Deploy Button

1. Open your repo on GitHub
2. Go to **Actions**
3. Open workflow: **Deploy to Fly (Manual)**
4. Click **Run workflow**
5. Choose target: `backend`, `frontend`, or `both`
6. Click **Run workflow**

### 3) What It Deploys

- Backend uses `backend/fly.toml` -> app `coffee-shop-erp-api`
- Frontend uses `frontend/fly.toml` -> app `coffee-shop-erp-web`

---

## Note

This file is now Fly.io-only as requested. Railway steps were removed.

---

## Test Login Credentials

```
Owner:    owner@coffeeshop.com / password123
Manager:  manager@coffeeshop.com / password123
Staff:    staff@coffeeshop.com / password123
Kitchen:  kitchen@coffeeshop.com / password123
Admin:    admin@yourplatform.com / ChangeMe123!
```

---

## Post-Deployment Checklist

- [ ] App loads at your URL
- [ ] Can login with test credentials
- [ ] Orders page works
- [ ] Kitchen display works
- [ ] Check logs for errors: `flyctl logs --app coffee-shop-erp-api`

---

## Common Issues (& Fixes)

### "Connection refused: postgres"

```
→ Check DB_HOST, DB_PASSWORD are correct
→ View logs: flyctl logs --app coffee-shop-erp-api
```

### "Frontend can't reach backend"

```
→ Verify VITE_API_URL env var is set
→ Verify backend is running: flyctl status --app coffee-shop-erp-api
→ Check CORS headers in backend logs
```

### "Module not found" error during migration

```
→ Make sure you're in backend/ directory
→ Check Go version: go version
```

### "Stuck on loading"

```
→ Clear browser cache: Ctrl+Shift+Delete
→ Check frontend logs: flyctl logs --app coffee-shop-erp-web
→ Verify API_URL is correct
```

---

## Next: Monitor & Scale

```bash
# View dashboard
flyctl dashboard

# Watch logs live
flyctl logs --app coffee-shop-erp-api --follow

# See metrics
flyctl metrics --app coffee-shop-erp-api

# Scale backend (if needed)
flyctl scale count --app coffee-shop-erp-api 3
```

---

## When Ready to Upgrade (1000s users)

```bash
# Upgrade database
flyctl postgres update coffee-shop-erp-db --vm-size shared-cpu-2x

# Add instances
flyctl scale count --app coffee-shop-erp-api 5

# Upgrade Redis (Upstash)
# → Go to dashboard and increase tier

# Total cost: $50-100/month for 1000s users
```

---

## Future Deployments (After First Setup)

Use this every time you push a new version.

```bash
# 1) Backend deploy (if backend code changed)
cd backend
flyctl deploy --app coffee-shop-erp-api

# 2) Run new migrations only if schema changed
go run cmd/migrate/main.go up

# 3) Frontend deploy (if frontend code changed)
cd ../frontend
flyctl deploy --app coffee-shop-erp-web

# 4) Smoke test
# - open app URL
# - login
# - create one test order
```

If you change API domain in the future, update `VITE_API_URL` and redeploy frontend.

---

## Billing: When You Start Paying

- You are charged only when paid resources are running (mainly Fly Postgres and any paid Redis/VM upgrades).
- Fly bills usage over time, then charges your payment method on the billing cycle invoice.
- If your usage stays within free credits/free tiers for the month, invoice can be $0.
- In your current setup, PostgreSQL is the first resource that usually creates monthly cost.

Check current spend anytime in Fly dashboard → Billing.
