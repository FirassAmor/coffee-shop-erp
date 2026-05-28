# Coffee Shop ERP - Local Development Commands

## Quick Start

```bash
# 1. Start all services
docker compose up -d

# 2. Run database migrations
docker compose exec backend go run cmd/migrate/main.go up

# 3. Seed the database with test data
docker compose exec backend go run cmd/seed/main.go

# 4. Seed full demo data (ingredients, recipes, orders, sessions)
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql

# 5. Open the app
open http://localhost:3003
```

## Service URLs

| Service        | URL                          |
|----------------|------------------------------|
| Frontend       | http://localhost:3003        |
| Backend API    | http://localhost:8083        |
| Health Check   | http://localhost:8083/health |
| PostgreSQL     | localhost:5436               |
| Redis          | localhost:6382               |

## Test Login Credentials

| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Owner   | owner@coffeeshop.com     | password123 |
| Manager | manager@coffeeshop.com   | password123 |
| Staff   | staff@coffeeshop.com     | password123 |
| Kitchen | kitchen@coffeeshop.com   | password123 |

## Common Commands

### Docker Compose

```bash
# Start all services
docker compose up -d

# Start with logs visible
docker compose up

# Stop all services
docker compose down

# Stop and remove volumes (clean slate)
docker compose down -v

# View logs
docker compose logs -f

# View specific service logs
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f postgres

# Restart a specific service
docker compose restart backend

# Rebuild containers
docker compose build --no-cache
docker compose up -d
```

### Database

> **Note:** Database credentials are configured in `.env` file. Defaults: user=`coffee_admin`, db=`coffee_shop_erp`

```bash
# Run migrations (apply all pending)
docker compose exec backend go run cmd/migrate/main.go up

# Rollback last migration
docker compose exec backend go run cmd/migrate/main.go down

# Seed database (basic: users, restaurants, menu, tables)
docker compose exec backend go run cmd/seed/main.go

# Seed full demo data (ingredients, supplies, recipes, orders, sessions, stock movements)
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql

# Connect to PostgreSQL (use Makefile shortcut or manual command)
make db-shell
# Or manually:
docker compose exec postgres psql -U coffee_admin -d coffee_shop_erp

# Reset database (drop and recreate)
docker compose exec postgres psql -U coffee_admin -c "DROP DATABASE IF EXISTS coffee_shop_erp;"
docker compose exec postgres psql -U coffee_admin -c "CREATE DATABASE coffee_shop_erp;"
docker compose exec backend go run cmd/migrate/main.go up
docker compose exec backend go run cmd/seed/main.go
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql
```

### Backend

```bash
# Run backend tests
docker compose exec backend go test ./...

# Run tests with coverage
docker compose exec backend go test -cover ./...

# Run linter
docker compose exec backend golangci-lint run

# Format code
docker compose exec backend go fmt ./...

# Build binary
docker compose exec backend go build -o bin/api cmd/api/main.go
```

### Frontend

```bash
# Install dependencies
docker compose exec frontend npm install

# Run linter
docker compose exec frontend npm run lint

# Run type check
docker compose exec frontend npm run type-check

# Build for production
docker compose exec frontend npm run build
```

### E2E (Visible Browser Demo)

```bash
# From repo root (recommended)
make test-e2e-headed
make test-e2e-demo-fr

# Or from frontend/
npm run test:e2e:headed
npm run test:e2e:demo:fr

# Interactive Playwright debug mode (step through)
npm run test:e2e:demo:fr:debug
```

## Troubleshooting

### Port already in use

```bash
# Find what's using a port (e.g., 8083)
lsof -i :8083

# Kill process using port
kill -9 $(lsof -t -i:8083)
```

### Container issues

```bash
# Remove all stopped containers
docker container prune

# Remove all unused images
docker image prune

# Full cleanup (careful!)
docker system prune -a
```

### Database connection issues

```bash
# Check if postgres is healthy
docker compose ps

# Check postgres logs
docker compose logs postgres

# Restart postgres
docker compose restart postgres
```

### Backend not compiling

```bash
# Check backend logs for errors
docker compose logs backend

# Rebuild backend container
docker compose build --no-cache backend
docker compose up -d backend
```

## API Testing with curl

```bash
# Health check
curl http://localhost:8083/health

# Login
curl -X POST http://localhost:8083/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "owner@coffeeshop.com", "password": "password123"}'

# Get profile (with token)
curl http://localhost:8083/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```
