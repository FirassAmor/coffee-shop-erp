# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Coffee Shop ERP is a multi-tenant enterprise resource planning system for coffee shops and restaurants. It supports QR code ordering, real-time kitchen displays via WebSocket, role-based access control, and subscription tiers with feature gates.

## Development Commands

### Quick Start
```bash
docker compose up -d                                    # Start all services
docker compose exec backend go run cmd/migrate/main.go up   # Run migrations
docker compose exec backend go run cmd/seed/main.go    # Seed test data (users, restaurants, menu, tables)

# Seed full data (ingredients, supplies, recipes, orders, sessions, stock movements)
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql
```

### Local URLs
- Frontend: http://localhost:3003
- Backend API: http://localhost:8083
- Admin Panel: http://localhost:3003/admin/login
- Admin API: http://localhost:8083/admin/api/v1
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
- Staff: staff@coffeeshop.com / password123
- Kitchen: kitchen@coffeeshop.com / password123
- **Super Admin: admin@yourplatform.com / ChangeMe123!**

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
- **store/** - Zustand stores (authStore, restaurantStore, cartStore, tableStore, inventoryStore)
- **services/** - API clients (api.ts base, feature-specific services: tableService, recipeService, etc.)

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

### Table Management
Full table lifecycle management with order integration:

**Table Status State Machine:**
- `available` → `occupied` (order created) → `cleaning` (order completed) → `available` (marked clean)
- Additional statuses: `reserved`, `out_of_service`

**Order-Table Integration:**
- Dine-in orders automatically occupy tables and create sessions on creation
- Order completion transitions table to `cleaning` and ends the session
- Order cancellation releases the table back to `available`
- Multiple orders on same occupied table update the order reference without changing status
- Table-related errors are logged but don't fail the primary order operation

**Key Components:**
- `TableUseCase` - CRUD, status transitions, sessions, occupancy stats
- `TableHandler` - HTTP handler with DTOs for all table endpoints
- `tableStore.ts` - Zustand store with optimistic updates and polling
- `tableService.ts` - API client for all table operations

**API Endpoints:**
- `GET /api/v1/tables?restaurant_id=` - List tables (with status/section/location filters)
- `POST /api/v1/tables` - Create table
- `PUT /api/v1/tables/:id` - Update table
- `DELETE /api/v1/tables/:id` - Delete table
- `PATCH /api/v1/tables/:id/status` - Update status
- `POST /api/v1/tables/:id/occupy` - Occupy table
- `POST /api/v1/tables/:id/release` - Release table
- `POST /api/v1/tables/:id/mark-clean` - Mark as clean
- `POST /api/v1/tables/:id/mark-cleaning` - Mark for cleaning
- `POST /api/v1/tables/:id/session` - Start session
- `DELETE /api/v1/tables/:id/session` - End session
- `GET /api/v1/tables/:id/sessions` - Get session history
- `GET /api/v1/tables/stats` - Occupancy statistics
- `GET /api/v1/tables/:id/qrcode` - Download QR code
- `GET /api/v1/restaurants/:id/qrcodes` - Download all QR codes (ZIP)

### Inventory Integration
The system integrates inventory management with order processing:

**Recipe Linking:**
- Menu items define recipes (ingredients + portions required)
- Options can adjust ingredient requirements (e.g., "extra shot" adds coffee)
- `menu_item_ingredients` and `option_ingredients` junction tables
- Note: `menu_items` does NOT have a direct `restaurant_id` column — tenant scoping goes through `menu_categories.restaurant_id`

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

### Super Admin System
Platform-level administration system, separate from restaurant tenant users. Super admins manage all restaurants, subscriptions, staff, and can impersonate restaurant owners for support.

**Authentication:**
- Separate `admin_users` table (not the `users` table)
- Separate JWT track: admin tokens are incompatible with user tokens
- `AdminAuth` middleware validates admin JWT and sets `admin_id`/`admin_email` in context
- Frontend stores admin token in `localStorage['admin-store']` via Zustand persist

**Key Components:**
- `AdminUseCase` - All admin business logic (login, restaurant/subscription/staff management, impersonation, audit)
- `AdminHandler` - HTTP handler at `/admin/api/v1/*`
- `AdminAuth` middleware - Protects all admin routes except login and token redemption
- `useAdminStore` - Zustand store for admin frontend state
- `adminService.ts` - Separate Axios instance for admin API calls

**API Endpoints (base: `/admin/api/v1`):**

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/login` | No | Admin login, returns JWT |
| GET | `/dashboard/stats` | Yes | Platform stats (restaurant counts, user count, plan distribution) |
| GET | `/restaurants` | Yes | List restaurants (pagination, search, status filter) |
| GET | `/restaurants/:id` | Yes | Restaurant detail (owner, subscription, staff count) |
| POST | `/restaurants/:id/suspend` | Yes | Suspend restaurant (body: `{ reason }`) |
| POST | `/restaurants/:id/activate` | Yes | Reactivate suspended restaurant |
| DELETE | `/restaurants/:id` | Yes | Soft-delete restaurant |
| GET | `/subscription-plans` | Yes | List all subscription plans |
| PUT | `/restaurants/:id/subscription` | Yes | Update subscription (body: `{ planId, status? }`) |
| GET | `/restaurants/:id/staff` | Yes | List restaurant staff |
| POST | `/restaurants/:id/staff` | Yes | Add staff (body: `{ email, role }`) |
| DELETE | `/restaurants/:id/staff/:userId` | Yes | Remove staff member |
| PATCH | `/restaurants/:id/staff/:userId/role` | Yes | Change staff role (body: `{ role }`) |
| POST | `/restaurants/:id/impersonate` | Yes | Create 1-hour single-use impersonation token |
| POST | `/impersonate/:token` | No | Redeem token, returns regular user JWT |
| GET | `/audit-logs` | Yes | List audit logs (pagination, action/target filters) |

**Subscription Plans:**

| Plan | Tables | Staff | Menu Items |
|------|--------|-------|------------|
| FREE | 2 | 3 | 20 |
| BASIC | 10 | 10 | 100 |
| PRO | 30 | 30 | 500 |
| ENTERPRISE | unlimited | unlimited | unlimited |

Subscription statuses: `TRIAL` → `ACTIVE` / `SUSPENDED` / `EXPIRED` / `CANCELLED`

**Impersonation Flow:**
1. Admin calls `POST /restaurants/:id/impersonate` → gets a one-time token (expires in 1 hour)
2. Token is opened via `/login?impersonate=<token>`
3. Frontend calls `POST /impersonate/:token` → gets a regular user JWT for the restaurant owner
4. Token is marked as used; subsequent attempts are rejected

**Audit Logging:**
- All admin actions are logged asynchronously to `audit_logs` table
- Records: admin ID, action, target type/ID, before/after state (JSONB), IP address, user agent
- Actions tracked: `admin.login`, `restaurant.suspend`, `restaurant.activate`, `restaurant.delete`, `subscription.update`, `staff.add`, `staff.remove`, `staff.change_role`, `impersonation.create`

**Signup Rate Limiting:**
- `signup_attempts` table tracks IP address, email, timestamp, and success
- Used to throttle account creation per IP within a configurable time window

**Frontend Pages:**
- `/admin/login` - Admin login form
- `/admin/dashboard` - Stats cards (restaurant counts, plan distribution)
- `/admin/restaurants` - Searchable/filterable restaurant list
- `/admin/restaurants/:id` - Restaurant detail with tabs (Overview, Staff, Subscription)
- `/admin/audit-logs` - Filterable audit log viewer

**Frontend Files:**
- `frontend/src/admin/pages/` - Page components
- `frontend/src/admin/store/adminStore.ts` - Zustand store
- `frontend/src/admin/services/adminService.ts` - API client
- `frontend/src/admin/components/` - Shared admin UI (AdminLayout, AdminSidebar, AdminGuard, modals, badges)

### Database Seeding
Two-step seeding process:
1. **Basic seed** (`cmd/seed/main.go`): Creates users, restaurants, menu categories, menu items, tables, and super admin
2. **Full seed** (`migrations/seed_full_data.sql`): Adds ingredients, supplies, stock movements, variants, options, recipes, orders with items, and table sessions

The full seed script is idempotent — it deletes existing data before re-inserting. It populates:
- 20 ingredients (coffee beans, milks, syrups, baking, produce, meat)
- 10 supplies (cups, lids, bags, napkins, etc.)
- 32 stock movements (purchases + waste/damage)
- 22 menu variants (drink sizes)
- 25 menu options (add-ons)
- 44 recipe links (ingredients per menu item)
- 15 orders (mixed statuses: completed, cancelled, served, preparing, pending)
- 10 table sessions (completed + active)

### Database Migrations
10 migrations in order:
1. `000001_init_schema` - Users, restaurants, settings, menu, orders, tables, table_sessions
2. `000002_user_status` - User status field
3. `000003_business_hours` - Restaurant business hours
4. `000004_staff_management` - Restaurant staff roles
5. `000005_inventory_management` - Ingredients, supplies, stock_movements
6. `000006_restaurant_settings` - Extended restaurant settings
7. `000007_recipe_linking` - menu_item_ingredients, option_ingredients
8. `000008_add_restaurant_tax_rate` - Tax rate column
9. `000009_enhance_table_management` - Table occupancy fields, session analytics, order source tracking
10. `000011_super_admin_system` - Admin users, subscriptions, subscription plans, impersonation tokens, audit logs, signup attempts

## Coding Standards
- Go: Follow Effective Go, use golangci-lint
- TypeScript: Strict mode enabled, no `any` types
- Commits: Conventional Commits format (feat:, fix:, etc.)
- Frontend stores: Use `devtools` middleware, optimistic updates with rollback for mutations
- Backend order-table integration: Graceful failure — log warnings, don't fail primary operation
