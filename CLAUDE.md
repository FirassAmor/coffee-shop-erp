# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Coffee Shop ERP is a multi-tenant enterprise resource planning system for coffee shops and restaurants. It supports QR code ordering, real-time kitchen displays via WebSocket, role-based access control, and subscription tiers with feature gates.

## Development Commands

### Quick Start
```bash
docker compose up -d                                    # Start all services
docker compose exec backend go run cmd/migrate/main.go up   # Run migrations
docker compose exec backend go run cmd/seed/main.go    # Seed test data
```

### Local URLs
- Frontend: http://localhost:3003
- Backend API: http://localhost:8083
- PostgreSQL: localhost:5436
- Redis: localhost:6382

### Configuration
All configuration is centralized in `.env` (copy from `.env.example`):

| Setting | Default Value | Description |
|---------|---------------|-------------|
| `DB_USER` | `coffee_admin` | PostgreSQL username |
| `DB_PASSWORD` | `coffee_secret_2024` | PostgreSQL password |
| `DB_NAME` | `coffee_shop_erp` | Database name |
| `DB_PORT` | `5436` | External PostgreSQL port |
| `REDIS_PASSWORD` | `redis_secret_2024` | Redis password |

**Database shell commands:**
```bash
make db-shell                                                    # Recommended
docker compose exec postgres psql -U coffee_admin -d coffee_shop_erp  # Manual
```

### Test Credentials (after seeding)
- Owner: owner@coffeeshop.com / password123
- Manager: manager@coffeeshop.com / password123
- Kitchen: kitchen@coffeeshop.com / password123

### Backend Commands
```bash
cd backend
go test -v -race -cover ./...              # Run tests with coverage
go test -v ./internal/usecase/...          # Run tests for a specific package
go test -v -run TestRestaurant ./...       # Run tests matching a pattern
golangci-lint run ./...                    # Lint
air -c .air.toml                           # Run with hot reload (local dev)
go run cmd/api/main.go                     # Run locally (needs DB/Redis)
go run cmd/migrate/main.go up              # Apply migrations
go run cmd/migrate/main.go down            # Rollback last migration
go run cmd/seed/main.go                    # Seed database
```

### Frontend Commands
```bash
cd frontend
npm run dev                                # Dev server
npm run lint                               # ESLint
npm run typecheck                          # TypeScript check
npm run test                               # Unit tests (vitest)
npm run test -- LoginPage                  # Run tests matching a pattern
npm run test:coverage                      # Tests with coverage
npm run test:e2e                           # Playwright E2E tests
```

### Makefile Shortcuts
```bash
make help             # Show all available commands
make dev              # Start all services with logs
make test             # Run all tests
make lint             # Run all linters
make fmt              # Format all code
make migrate-up       # Apply migrations
make seed             # Seed database
make db-reset         # Drop, recreate, migrate, and seed
make db-shell         # Open PostgreSQL shell
make swagger          # Generate Swagger docs
```

### API Documentation
- Swagger UI: http://localhost:8083/swagger/index.html (when running)

## Architecture

### Backend (Go + Gin)
Clean Architecture with four layers:
- **domain/** - Entities, interfaces, business rules (no dependencies)
- **usecase/** - Business logic orchestration
- **repository/postgres/** - Data access (SQLX queries)
- **delivery/http/** - Handlers, routes, DTOs

Key patterns:
- All tenant-scoped queries filter by `restaurant_id`
- `TenantMiddleware` validates restaurant access before handlers
- WebSocket hub at `delivery/websocket/hub.go` broadcasts real-time updates
- JWT auth with role-based middleware (`RequireRole`)

### Frontend (React + TypeScript)
Feature-based organization:
- **features/** - Domain modules (auth, menu, orders, kitchen, tables, restaurants)
- **components/** - Shared UI (ui/, layout/, auth/)
- **store/** - Zustand stores (authStore, restaurantStore, cartStore, tableStore)
- **services/** - API clients (api.ts base, feature-specific services)

State management:
- Zustand for client state
- TanStack Query for server state/caching
- Routes use lazy loading for code splitting

### Multi-Tenancy
Shared database with row-level tenant isolation:
- Every tenant-scoped table has `restaurant_id` column
- All queries include `WHERE restaurant_id = $1`
- User roles: SUPER_ADMIN, OWNER, MANAGER, STAFF, KITCHEN, CUSTOMER
- Subscription tiers (FREE, BASIC, PREMIUM, ENTERPRISE) gate features like delivery, loyalty, API access

### Real-Time
- WebSocket at `/ws` (requires auth)
- Kitchen displays subscribe to order updates
- Order status changes broadcast to relevant clients

### Inventory Integration
The system integrates inventory management with order processing:

**Recipe Linking:**
- Menu items define recipes (ingredients + portions required)
- Options can adjust ingredient requirements (e.g., "extra shot" adds coffee)
- `menu_item_ingredients` and `option_ingredients` junction tables

**Order Stock Deduction:**
- Pre-check stock availability before accepting orders
- Atomic stock deduction within transaction on order creation
- Automatic stock restoration when orders are cancelled
- Stock movements logged with order reference for audit trail

**Key Components:**
- `OrderStockUseCase` - Handles stock integration for orders
- `RecipeRepository` - Manages menu item → ingredient mappings
- `CalculateCanMake` - Determines how many servings can be made
- Stock movement types: `AUTO_DEDUCT` (orders), `RESTORE` (cancellations)

**API Endpoints:**
- `POST /api/v1/menu/items/:id/recipe` - Assign recipe to menu item
- `GET /api/v1/menu/items/:id/can-make` - Get available servings
- `POST /api/v1/orders/:id/cancel` - Cancel order with stock restoration

## Coding Standards
- Go: Follow Effective Go, use golangci-lint
- TypeScript: Strict mode enabled, no `any` types
- Commits: Conventional Commits format (feat:, fix:, etc.)
