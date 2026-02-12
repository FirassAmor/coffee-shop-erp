# Developer Onboarding Guide

Welcome to the Coffee Shop ERP project! This comprehensive guide will help you understand our codebase, conventions, and workflows for full-stack development.

## Table of Contents

1. [Project Structure Overview](#part-1-project-structure-overview)
2. [Adding a New Database Entity](#part-2-adding-a-new-database-entity)
3. [Backend Implementation](#part-3-backend-implementation)
4. [API Documentation](#part-4-api-documentation)
5. [Frontend Implementation](#part-5-frontend-implementation)
6. [End-to-End Feature Example](#part-6-adding-a-new-feature-end-to-end-example)
7. [Common Patterns & Best Practices](#part-7-common-patterns--best-practices)
8. [Troubleshooting Guide](#part-8-troubleshooting-guide)
9. [Quick Reference Checklists](#part-9-quick-reference-checklists)

---

## PART 1: Project Structure Overview

### Backend Structure (Go + Gin)

```
backend/
├── cmd/                           # Application entry points
│   ├── api/
│   │   └── main.go               # Main API server entry point
│   ├── migrate/
│   │   └── main.go               # Database migration runner
│   └── seed/
│       └── main.go               # Database seeding utility
├── internal/                      # Private application code
│   ├── config/
│   │   └── config.go             # Configuration management
│   ├── domain/                   # Core business entities (ZERO dependencies)
│   │   ├── user.go
│   │   ├── restaurant.go
│   │   ├── menu.go
│   │   ├── order.go
│   │   ├── table.go
│   │   └── table_test.go
│   ├── usecase/                  # Business logic layer
│   │   ├── usecase.go            # All use case implementations
│   │   ├── table_usecase_test.go
│   │   └── order_table_integration_test.go
│   ├── repository/               # Data access layer
│   │   └── postgres/
│   │       ├── db.go             # Database connection wrapper
│   │       ├── user_repository.go
│   │       ├── menu_repository.go
│   │       ├── order_repository.go
│   │       ├── table_repository.go
│   │       └── table_repository_test.go
│   ├── delivery/                 # Transport layer
│   │   ├── http/
│   │   │   ├── handler/          # HTTP handlers
│   │   │   │   ├── auth_handler.go
│   │   │   │   ├── restaurant_handler.go
│   │   │   │   ├── order_handler.go
│   │   │   │   ├── table_handler.go
│   │   │   │   └── stubs.go
│   │   │   ├── dto/              # Data transfer objects
│   │   │   │   └── table_dto.go
│   │   │   └── router/
│   │   │       └── router.go     # Route definitions
│   │   └── websocket/
│   │       └── hub.go            # WebSocket connection hub
│   └── middleware/               # HTTP middleware
│       ├── auth.go               # JWT authentication
│       ├── cors.go               # CORS handling
│       └── rate_limit.go         # Rate limiting
├── pkg/                          # Shared packages
│   ├── errors/
│   │   └── errors.go             # Custom error types with codes
│   ├── logger/
│   │   └── logger.go             # Structured logging (zap)
│   └── security/
│       └── jwt.go                # JWT utilities
├── migrations/                   # SQL migration files
│   ├── 000001_init_schema.up.sql       # Users, restaurants, menu, orders, tables
│   ├── 000005_inventory_management.up.sql  # Ingredients, supplies, stock_movements
│   ├── 000007_recipe_linking.up.sql    # menu_item_ingredients, option_ingredients
│   ├── 000009_enhance_table_management.up.sql  # Table occupancy, sessions, order source
│   └── seed_full_data.sql              # Comprehensive demo data (idempotent)
└── tests/
    └── integration/              # Integration tests
```

### Frontend Structure (React + TypeScript)

```
frontend/
├── src/
│   ├── features/                 # Domain modules (feature-based)
│   │   ├── auth/
│   │   │   ├── pages/
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   └── RegisterPage.tsx
│   │   │   └── components/
│   │   ├── dashboard/
│   │   │   └── pages/
│   │   │       └── DashboardPage.tsx
│   │   ├── orders/
│   │   │   └── pages/
│   │   │       └── OrdersPage.tsx
│   │   ├── kitchen/
│   │   │   └── pages/
│   │   │       └── KitchenPage.tsx
│   │   └── tables/
│   │       └── pages/
│   │           └── TablesPage.tsx
│   ├── components/               # Shared components
│   │   ├── ui/                   # Base UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   └── Input.tsx
│   │   ├── layout/               # Layout components
│   │   │   ├── DashboardLayout.tsx
│   │   │   └── ProtectedRoute.tsx
│   │   └── auth/                 # Auth-related components
│   ├── services/                 # API clients
│   │   ├── api.ts                # Base axios instance
│   │   ├── authService.ts
│   │   ├── orderService.ts
│   │   ├── restaurantService.ts
│   │   ├── tableService.ts
│   │   └── recipeService.ts
│   ├── store/                    # Zustand stores
│   │   ├── authStore.ts
│   │   ├── restaurantStore.ts
│   │   ├── cartStore.ts
│   │   ├── tableStore.ts          # Table management with optimistic updates
│   │   ├── tableStore.test.ts
│   │   └── inventoryStore.ts
│   ├── types/                    # TypeScript definitions
│   │   ├── index.ts
│   │   └── restaurant.ts
│   ├── utils/                    # Utility functions
│   │   └── format.ts
│   └── App.tsx                   # Root component with routing
├── .eslintrc.json
├── tsconfig.json
└── vite.config.ts
```

### Naming Conventions

| Element | Backend (Go) | Frontend (TypeScript) |
|---------|--------------|----------------------|
| Files | `snake_case.go` | `PascalCase.tsx` or `camelCase.ts` |
| Types/Structs | `PascalCase` | `PascalCase` |
| Interfaces | `PascalCase` (suffix with `-er` or `-or`) | `PascalCase` |
| Functions | `PascalCase` (exported), `camelCase` (private) | `camelCase` |
| Variables | `camelCase` | `camelCase` |
| Constants | `PascalCase` or `UPPER_SNAKE_CASE` | `UPPER_SNAKE_CASE` |
| DB columns | `snake_case` | N/A |
| JSON fields | `camelCase` | `camelCase` |

### Key Configuration Files

| File | Purpose |
|------|---------|
| `backend/.golangci.yml` | Go linter configuration |
| `backend/go.mod` | Go module dependencies |
| `frontend/tsconfig.json` | TypeScript configuration |
| `frontend/.eslintrc.json` | ESLint rules |
| `frontend/.prettierrc` | Code formatting rules |
| `docker-compose.yml` | Local development services |
| `.env` | Environment variables |

---

## PART 2: Adding a New Database Entity

Let's walk through adding a new "Product" entity with these fields:
- ID (UUID, primary key)
- Name (string, required)
- Description (text)
- Price (integer in cents)
- CategoryID (foreign key to categories)
- CreatedAt, UpdatedAt (timestamps)

### Step 1: Create Migration File

Create two files for up and down migrations.

**File: `backend/migrations/000004_products.up.sql`**

```sql
-- Products Table Migration
-- Creates the products table for inventory management

-- =============================================================================
-- Products Table
-- =============================================================================
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    category_id UUID REFERENCES menu_categories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    sku VARCHAR(100),
    price BIGINT NOT NULL CHECK (price >= 0),  -- Price in cents
    cost BIGINT CHECK (cost >= 0),             -- Cost in cents (optional)
    quantity INTEGER NOT NULL DEFAULT 0,
    min_quantity INTEGER NOT NULL DEFAULT 0,   -- Reorder threshold
    unit VARCHAR(50) NOT NULL DEFAULT 'unit',  -- e.g., 'kg', 'lb', 'unit'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,

    -- Ensure SKU is unique per restaurant
    UNIQUE(restaurant_id, sku)
);

-- =============================================================================
-- Indexes
-- =============================================================================

-- Primary lookup indexes
CREATE INDEX idx_products_restaurant ON products(restaurant_id)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_products_category ON products(category_id)
    WHERE deleted_at IS NULL;

-- Search and filtering indexes
CREATE INDEX idx_products_name ON products(restaurant_id, name)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_products_sku ON products(restaurant_id, sku)
    WHERE deleted_at IS NULL AND sku IS NOT NULL;

CREATE INDEX idx_products_active ON products(restaurant_id, is_active)
    WHERE deleted_at IS NULL;

-- Low stock alert index
CREATE INDEX idx_products_low_stock ON products(restaurant_id)
    WHERE deleted_at IS NULL AND quantity <= min_quantity AND is_active = TRUE;

-- =============================================================================
-- Triggers
-- =============================================================================

-- Auto-update updated_at timestamp
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

**File: `backend/migrations/000004_products.down.sql`**

```sql
-- Rollback products migration

-- Drop triggers first
DROP TRIGGER IF EXISTS update_products_updated_at ON products;

-- Drop indexes
DROP INDEX IF EXISTS idx_products_restaurant;
DROP INDEX IF EXISTS idx_products_category;
DROP INDEX IF EXISTS idx_products_name;
DROP INDEX IF EXISTS idx_products_sku;
DROP INDEX IF EXISTS idx_products_active;
DROP INDEX IF EXISTS idx_products_low_stock;

-- Drop table
DROP TABLE IF EXISTS products;
```

### Step 2: Run Migrations

```bash
# Run all pending migrations
docker compose exec backend go run cmd/migrate/main.go up

# Or with make
make migrate-up

# Rollback last migration (if needed)
docker compose exec backend go run cmd/migrate/main.go down
```

### Database Schema Considerations

1. **Multi-Tenancy**: Always include `restaurant_id` for tenant isolation
2. **Soft Deletes**: Use `deleted_at` column for safe deletion
3. **Timestamps**: Include `created_at` and `updated_at` with triggers
4. **Money Fields**: Store as `BIGINT` in cents to avoid floating-point issues
5. **Indexes**:
   - Add indexes on foreign keys (`restaurant_id`, `category_id`)
   - Add partial indexes with `WHERE deleted_at IS NULL`
   - Index frequently filtered columns
6. **Constraints**: Use CHECK constraints for enums and validation

---

## PART 3: Backend Implementation

### 3.1 Domain Layer (Entity)

The domain layer contains pure business entities with **zero external dependencies**.

**File: `backend/internal/domain/product.go`**

```go
package domain

import (
    "time"

    "github.com/google/uuid"
)

// Product represents an inventory product.
type Product struct {
    ID           uuid.UUID  `db:"id" json:"id"`
    RestaurantID uuid.UUID  `db:"restaurant_id" json:"restaurantId"`
    CategoryID   *uuid.UUID `db:"category_id" json:"categoryId,omitempty"`
    Name         string     `db:"name" json:"name"`
    Description  *string    `db:"description" json:"description,omitempty"`
    SKU          *string    `db:"sku" json:"sku,omitempty"`
    Price        int64      `db:"price" json:"price"` // Price in cents
    Cost         *int64     `db:"cost" json:"cost,omitempty"` // Cost in cents
    Quantity     int        `db:"quantity" json:"quantity"`
    MinQuantity  int        `db:"min_quantity" json:"minQuantity"`
    Unit         string     `db:"unit" json:"unit"`
    IsActive     bool       `db:"is_active" json:"isActive"`
    CreatedAt    time.Time  `db:"created_at" json:"createdAt"`
    UpdatedAt    time.Time  `db:"updated_at" json:"updatedAt"`
    DeletedAt    *time.Time `db:"deleted_at" json:"deletedAt,omitempty"`

    // Computed/loaded fields
    Category *MenuCategory `db:"-" json:"category,omitempty"`
}

// PriceFloat returns the price as dollars.
func (p *Product) PriceFloat() float64 {
    return float64(p.Price) / 100.0
}

// IsLowStock returns true if quantity is at or below minimum.
func (p *Product) IsLowStock() bool {
    return p.Quantity <= p.MinQuantity
}

// ProductFilter contains filters for querying products.
type ProductFilter struct {
    RestaurantID *uuid.UUID
    CategoryID   *uuid.UUID
    IsActive     *bool
    LowStockOnly bool
    Search       *string
    Limit        int
    Offset       int
}

// ProductRepository defines the interface for product data access.
type ProductRepository interface {
    // CRUD operations
    Create(product *Product) error
    GetByID(id uuid.UUID) (*Product, error)
    GetBySKU(restaurantID uuid.UUID, sku string) (*Product, error)
    Update(product *Product) error
    Delete(id uuid.UUID) error

    // Query operations
    List(filter ProductFilter) ([]*Product, int, error)
    GetLowStockProducts(restaurantID uuid.UUID) ([]*Product, error)

    // Inventory operations
    UpdateQuantity(id uuid.UUID, quantityDelta int) error
    SetQuantity(id uuid.UUID, quantity int) error

    // Validation helpers
    SKUExists(restaurantID uuid.UUID, sku string, excludeID *uuid.UUID) (bool, error)
}
```

### 3.2 Repository Layer

Implements database access using SQLX.

**File: `backend/internal/repository/postgres/product_repository.go`**

```go
package postgres

import (
    "context"
    "database/sql"
    "fmt"
    "strings"
    "time"

    "github.com/coffee-shop-erp/backend/internal/domain"
    "github.com/coffee-shop-erp/backend/pkg/errors"
    "github.com/google/uuid"
    "github.com/jmoiron/sqlx"
)

// ProductRepository implements domain.ProductRepository using PostgreSQL.
type ProductRepository struct {
    db *DB
}

// NewProductRepository creates a new ProductRepository.
func NewProductRepository(db *DB) *ProductRepository {
    return &ProductRepository{db: db}
}

// Create inserts a new product.
func (r *ProductRepository) Create(product *domain.Product) error {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        INSERT INTO products (
            id, restaurant_id, category_id, name, description, sku,
            price, cost, quantity, min_quantity, unit, is_active,
            created_at, updated_at
        ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        )
    `

    now := time.Now()
    product.ID = uuid.New()
    product.CreatedAt = now
    product.UpdatedAt = now

    _, err := r.db.ExecContext(ctx, query,
        product.ID,
        product.RestaurantID,
        product.CategoryID,
        product.Name,
        product.Description,
        product.SKU,
        product.Price,
        product.Cost,
        product.Quantity,
        product.MinQuantity,
        product.Unit,
        product.IsActive,
        product.CreatedAt,
        product.UpdatedAt,
    )

    if err != nil {
        return errors.Wrap(err, errors.CodeDBQuery, "failed to create product")
    }

    return nil
}

// GetByID retrieves a product by ID.
func (r *ProductRepository) GetByID(id uuid.UUID) (*domain.Product, error) {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        SELECT id, restaurant_id, category_id, name, description, sku,
               price, cost, quantity, min_quantity, unit, is_active,
               created_at, updated_at, deleted_at
        FROM products
        WHERE id = $1 AND deleted_at IS NULL
    `

    var product domain.Product
    err := r.db.GetContext(ctx, &product, query, id)
    if err != nil {
        if err == sql.ErrNoRows {
            return nil, errors.New(errors.CodeNotFound, "product not found")
        }
        return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get product")
    }

    return &product, nil
}

// GetBySKU retrieves a product by SKU within a restaurant.
func (r *ProductRepository) GetBySKU(restaurantID uuid.UUID, sku string) (*domain.Product, error) {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        SELECT id, restaurant_id, category_id, name, description, sku,
               price, cost, quantity, min_quantity, unit, is_active,
               created_at, updated_at, deleted_at
        FROM products
        WHERE restaurant_id = $1 AND sku = $2 AND deleted_at IS NULL
    `

    var product domain.Product
    err := r.db.GetContext(ctx, &product, query, restaurantID, sku)
    if err != nil {
        if err == sql.ErrNoRows {
            return nil, errors.New(errors.CodeNotFound, "product not found")
        }
        return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get product by SKU")
    }

    return &product, nil
}

// Update updates a product.
func (r *ProductRepository) Update(product *domain.Product) error {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        UPDATE products SET
            category_id = $2, name = $3, description = $4, sku = $5,
            price = $6, cost = $7, quantity = $8, min_quantity = $9,
            unit = $10, is_active = $11, updated_at = $12
        WHERE id = $1 AND deleted_at IS NULL
    `

    product.UpdatedAt = time.Now()

    result, err := r.db.ExecContext(ctx, query,
        product.ID,
        product.CategoryID,
        product.Name,
        product.Description,
        product.SKU,
        product.Price,
        product.Cost,
        product.Quantity,
        product.MinQuantity,
        product.Unit,
        product.IsActive,
        product.UpdatedAt,
    )
    if err != nil {
        return errors.Wrap(err, errors.CodeDBQuery, "failed to update product")
    }

    rows, _ := result.RowsAffected()
    if rows == 0 {
        return errors.New(errors.CodeNotFound, "product not found")
    }

    return nil
}

// Delete soft-deletes a product.
func (r *ProductRepository) Delete(id uuid.UUID) error {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        UPDATE products
        SET deleted_at = $2, updated_at = $2
        WHERE id = $1 AND deleted_at IS NULL
    `

    now := time.Now()
    result, err := r.db.ExecContext(ctx, query, id, now)
    if err != nil {
        return errors.Wrap(err, errors.CodeDBQuery, "failed to delete product")
    }

    rows, _ := result.RowsAffected()
    if rows == 0 {
        return errors.New(errors.CodeNotFound, "product not found")
    }

    return nil
}

// List retrieves products based on filters with pagination.
func (r *ProductRepository) List(filter domain.ProductFilter) ([]*domain.Product, int, error) {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    // Build dynamic WHERE clause
    var conditions []string
    var args []interface{}
    argNum := 1

    conditions = append(conditions, "deleted_at IS NULL")

    if filter.RestaurantID != nil {
        conditions = append(conditions, fmt.Sprintf("restaurant_id = $%d", argNum))
        args = append(args, *filter.RestaurantID)
        argNum++
    }

    if filter.CategoryID != nil {
        conditions = append(conditions, fmt.Sprintf("category_id = $%d", argNum))
        args = append(args, *filter.CategoryID)
        argNum++
    }

    if filter.IsActive != nil {
        conditions = append(conditions, fmt.Sprintf("is_active = $%d", argNum))
        args = append(args, *filter.IsActive)
        argNum++
    }

    if filter.LowStockOnly {
        conditions = append(conditions, "quantity <= min_quantity")
    }

    if filter.Search != nil && *filter.Search != "" {
        conditions = append(conditions, fmt.Sprintf(
            "(name ILIKE $%d OR sku ILIKE $%d OR description ILIKE $%d)",
            argNum, argNum, argNum,
        ))
        args = append(args, "%"+*filter.Search+"%")
        argNum++
    }

    whereClause := strings.Join(conditions, " AND ")

    // Count total matching records
    countQuery := fmt.Sprintf("SELECT COUNT(*) FROM products WHERE %s", whereClause)
    var total int
    if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
        return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to count products")
    }

    // Get paginated results
    query := fmt.Sprintf(`
        SELECT id, restaurant_id, category_id, name, description, sku,
               price, cost, quantity, min_quantity, unit, is_active,
               created_at, updated_at, deleted_at
        FROM products
        WHERE %s
        ORDER BY name ASC
        LIMIT $%d OFFSET $%d
    `, whereClause, argNum, argNum+1)

    limit := filter.Limit
    if limit <= 0 {
        limit = 50
    }
    args = append(args, limit, filter.Offset)

    var products []*domain.Product
    if err := r.db.SelectContext(ctx, &products, query, args...); err != nil {
        return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to list products")
    }

    return products, total, nil
}

// GetLowStockProducts retrieves products that are at or below minimum quantity.
func (r *ProductRepository) GetLowStockProducts(restaurantID uuid.UUID) ([]*domain.Product, error) {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        SELECT id, restaurant_id, category_id, name, description, sku,
               price, cost, quantity, min_quantity, unit, is_active,
               created_at, updated_at, deleted_at
        FROM products
        WHERE restaurant_id = $1
          AND deleted_at IS NULL
          AND is_active = TRUE
          AND quantity <= min_quantity
        ORDER BY (min_quantity - quantity) DESC, name ASC
    `

    var products []*domain.Product
    if err := r.db.SelectContext(ctx, &products, query, restaurantID); err != nil {
        return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get low stock products")
    }

    return products, nil
}

// UpdateQuantity adjusts quantity by a delta (positive or negative).
func (r *ProductRepository) UpdateQuantity(id uuid.UUID, quantityDelta int) error {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        UPDATE products
        SET quantity = quantity + $2, updated_at = $3
        WHERE id = $1 AND deleted_at IS NULL
    `

    result, err := r.db.ExecContext(ctx, query, id, quantityDelta, time.Now())
    if err != nil {
        return errors.Wrap(err, errors.CodeDBQuery, "failed to update product quantity")
    }

    rows, _ := result.RowsAffected()
    if rows == 0 {
        return errors.New(errors.CodeNotFound, "product not found")
    }

    return nil
}

// SetQuantity sets the absolute quantity value.
func (r *ProductRepository) SetQuantity(id uuid.UUID, quantity int) error {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        UPDATE products
        SET quantity = $2, updated_at = $3
        WHERE id = $1 AND deleted_at IS NULL
    `

    result, err := r.db.ExecContext(ctx, query, id, quantity, time.Now())
    if err != nil {
        return errors.Wrap(err, errors.CodeDBQuery, "failed to set product quantity")
    }

    rows, _ := result.RowsAffected()
    if rows == 0 {
        return errors.New(errors.CodeNotFound, "product not found")
    }

    return nil
}

// SKUExists checks if a SKU already exists in the restaurant.
func (r *ProductRepository) SKUExists(restaurantID uuid.UUID, sku string, excludeID *uuid.UUID) (bool, error) {
    ctx, cancel := r.db.QueryContext(context.Background())
    defer cancel()

    query := `
        SELECT EXISTS(
            SELECT 1 FROM products
            WHERE restaurant_id = $1
              AND sku = $2
              AND deleted_at IS NULL
              AND ($3::uuid IS NULL OR id != $3)
        )
    `

    var exists bool
    err := r.db.GetContext(ctx, &exists, query, restaurantID, sku, excludeID)
    if err != nil {
        return false, errors.Wrap(err, errors.CodeDBQuery, "failed to check SKU existence")
    }

    return exists, nil
}
```

### 3.3 UseCase Layer (Business Logic)

**File: `backend/internal/usecase/product_usecase.go`**

```go
package usecase

import (
    "context"
    "fmt"

    "github.com/coffee-shop-erp/backend/internal/domain"
    "github.com/coffee-shop-erp/backend/pkg/errors"
    "github.com/google/uuid"
    "go.uber.org/zap"
)

// ProductUseCase handles product business logic.
type ProductUseCase struct {
    productRepo domain.ProductRepository
    log         *zap.Logger
}

// NewProductUseCase creates a new ProductUseCase.
func NewProductUseCase(productRepo domain.ProductRepository, log *zap.Logger) *ProductUseCase {
    return &ProductUseCase{
        productRepo: productRepo,
        log:         log,
    }
}

// CreateProductInput represents the input for creating a product.
type CreateProductInput struct {
    RestaurantID uuid.UUID
    CategoryID   *uuid.UUID
    Name         string
    Description  *string
    SKU          *string
    Price        int64
    Cost         *int64
    Quantity     int
    MinQuantity  int
    Unit         string
}

// Create creates a new product.
func (uc *ProductUseCase) Create(ctx context.Context, input *CreateProductInput) (*domain.Product, error) {
    // Validate required fields
    if input.Name == "" {
        return nil, errors.Validation("name", "product name is required")
    }
    if input.Price < 0 {
        return nil, errors.Validation("price", "price must be non-negative")
    }

    // Check SKU uniqueness if provided
    if input.SKU != nil && *input.SKU != "" {
        exists, err := uc.productRepo.SKUExists(input.RestaurantID, *input.SKU, nil)
        if err != nil {
            return nil, errors.Wrap(err, "failed to check SKU")
        }
        if exists {
            return nil, errors.Conflict("product", "sku", *input.SKU)
        }
    }

    // Set defaults
    unit := input.Unit
    if unit == "" {
        unit = "unit"
    }

    product := &domain.Product{
        RestaurantID: input.RestaurantID,
        CategoryID:   input.CategoryID,
        Name:         input.Name,
        Description:  input.Description,
        SKU:          input.SKU,
        Price:        input.Price,
        Cost:         input.Cost,
        Quantity:     input.Quantity,
        MinQuantity:  input.MinQuantity,
        Unit:         unit,
        IsActive:     true,
    }

    if err := uc.productRepo.Create(product); err != nil {
        return nil, errors.Wrap(err, "failed to create product")
    }

    uc.log.Info("product created",
        zap.String("productId", product.ID.String()),
        zap.String("name", product.Name),
    )

    return product, nil
}

// UpdateProductInput represents input for updating a product.
type UpdateProductInput struct {
    CategoryID  *uuid.UUID
    Name        *string
    Description *string
    SKU         *string
    Price       *int64
    Cost        *int64
    Quantity    *int
    MinQuantity *int
    Unit        *string
    IsActive    *bool
}

// GetByID retrieves a product by ID.
func (uc *ProductUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Product, error) {
    product, err := uc.productRepo.GetByID(id)
    if err != nil {
        return nil, errors.Wrap(err, "failed to get product")
    }
    return product, nil
}

// List retrieves products based on filter.
func (uc *ProductUseCase) List(ctx context.Context, filter domain.ProductFilter) ([]*domain.Product, int, error) {
    products, total, err := uc.productRepo.List(filter)
    if err != nil {
        return nil, 0, errors.Wrap(err, "failed to list products")
    }
    return products, total, nil
}

// Update updates a product.
func (uc *ProductUseCase) Update(ctx context.Context, id uuid.UUID, input *UpdateProductInput) (*domain.Product, error) {
    product, err := uc.productRepo.GetByID(id)
    if err != nil {
        return nil, errors.Wrap(err, "product not found")
    }

    // Check SKU uniqueness if being changed
    if input.SKU != nil && *input.SKU != "" {
        if product.SKU == nil || *product.SKU != *input.SKU {
            exists, err := uc.productRepo.SKUExists(product.RestaurantID, *input.SKU, &id)
            if err != nil {
                return nil, errors.Wrap(err, "failed to check SKU")
            }
            if exists {
                return nil, errors.Conflict("product", "sku", *input.SKU)
            }
        }
        product.SKU = input.SKU
    }

    // Apply updates (nil means no change)
    if input.CategoryID != nil {
        product.CategoryID = input.CategoryID
    }
    if input.Name != nil {
        if *input.Name == "" {
            return nil, errors.Validation("name", "product name cannot be empty")
        }
        product.Name = *input.Name
    }
    if input.Description != nil {
        product.Description = input.Description
    }
    if input.Price != nil {
        if *input.Price < 0 {
            return nil, errors.Validation("price", "price must be non-negative")
        }
        product.Price = *input.Price
    }
    if input.Cost != nil {
        product.Cost = input.Cost
    }
    if input.Quantity != nil {
        product.Quantity = *input.Quantity
    }
    if input.MinQuantity != nil {
        product.MinQuantity = *input.MinQuantity
    }
    if input.Unit != nil {
        product.Unit = *input.Unit
    }
    if input.IsActive != nil {
        product.IsActive = *input.IsActive
    }

    if err := uc.productRepo.Update(product); err != nil {
        return nil, errors.Wrap(err, "failed to update product")
    }

    uc.log.Info("product updated",
        zap.String("productId", product.ID.String()),
    )

    return product, nil
}

// Delete soft-deletes a product.
func (uc *ProductUseCase) Delete(ctx context.Context, id uuid.UUID) error {
    if err := uc.productRepo.Delete(id); err != nil {
        return errors.Wrap(err, "failed to delete product")
    }

    uc.log.Info("product deleted", zap.String("productId", id.String()))
    return nil
}

// AdjustQuantity adjusts product quantity by a delta.
func (uc *ProductUseCase) AdjustQuantity(ctx context.Context, id uuid.UUID, delta int) (*domain.Product, error) {
    // Verify product exists
    product, err := uc.productRepo.GetByID(id)
    if err != nil {
        return nil, errors.Wrap(err, "product not found")
    }

    // Check for negative resulting quantity
    if product.Quantity+delta < 0 {
        return nil, errors.Validation("quantity",
            fmt.Sprintf("cannot reduce quantity below zero (current: %d, delta: %d)",
                product.Quantity, delta))
    }

    if err := uc.productRepo.UpdateQuantity(id, delta); err != nil {
        return nil, errors.Wrap(err, "failed to adjust quantity")
    }

    // Return updated product
    return uc.productRepo.GetByID(id)
}

// GetLowStockProducts retrieves products that need restocking.
func (uc *ProductUseCase) GetLowStockProducts(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Product, error) {
    products, err := uc.productRepo.GetLowStockProducts(restaurantID)
    if err != nil {
        return nil, errors.Wrap(err, "failed to get low stock products")
    }
    return products, nil
}
```

### 3.4 Handler Layer (HTTP Controllers)

**File: `backend/internal/delivery/http/handler/product_handler.go`**

```go
package handler

import (
    "net/http"
    "strconv"

    "github.com/coffee-shop-erp/backend/internal/domain"
    "github.com/coffee-shop-erp/backend/internal/middleware"
    "github.com/coffee-shop-erp/backend/internal/usecase"
    "github.com/coffee-shop-erp/backend/pkg/errors"
    "github.com/gin-gonic/gin"
    "github.com/go-playground/validator/v10"
    "github.com/google/uuid"
    "go.uber.org/zap"
)

// ProductHandler handles product-related HTTP requests.
type ProductHandler struct {
    productUC *usecase.ProductUseCase
    logger    *zap.Logger
    validate  *validator.Validate
}

// NewProductHandler creates a new ProductHandler.
func NewProductHandler(productUC *usecase.ProductUseCase, logger *zap.Logger) *ProductHandler {
    return &ProductHandler{
        productUC: productUC,
        logger:    logger,
        validate:  validator.New(),
    }
}

// ============================================================================
// Request/Response DTOs
// ============================================================================

// CreateProductRequest represents the create product request.
type CreateProductRequest struct {
    CategoryID  *string `json:"categoryId" binding:"omitempty,uuid"`
    Name        string  `json:"name" binding:"required,min=1,max=255"`
    Description *string `json:"description" binding:"omitempty,max=2000"`
    SKU         *string `json:"sku" binding:"omitempty,max=100"`
    Price       int64   `json:"price" binding:"required,min=0"`
    Cost        *int64  `json:"cost" binding:"omitempty,min=0"`
    Quantity    int     `json:"quantity" binding:"min=0"`
    MinQuantity int     `json:"minQuantity" binding:"min=0"`
    Unit        string  `json:"unit" binding:"omitempty,max=50"`
}

// UpdateProductRequest represents the update product request.
type UpdateProductRequest struct {
    CategoryID  *string `json:"categoryId" binding:"omitempty,uuid"`
    Name        *string `json:"name" binding:"omitempty,min=1,max=255"`
    Description *string `json:"description" binding:"omitempty,max=2000"`
    SKU         *string `json:"sku" binding:"omitempty,max=100"`
    Price       *int64  `json:"price" binding:"omitempty,min=0"`
    Cost        *int64  `json:"cost" binding:"omitempty,min=0"`
    Quantity    *int    `json:"quantity" binding:"omitempty,min=0"`
    MinQuantity *int    `json:"minQuantity" binding:"omitempty,min=0"`
    Unit        *string `json:"unit" binding:"omitempty,max=50"`
    IsActive    *bool   `json:"isActive"`
}

// AdjustQuantityRequest represents the quantity adjustment request.
type AdjustQuantityRequest struct {
    Delta int `json:"delta" binding:"required"`
}

// ProductResponse represents a product in API responses.
type ProductResponse struct {
    ID           string  `json:"id"`
    RestaurantID string  `json:"restaurantId"`
    CategoryID   *string `json:"categoryId,omitempty"`
    Name         string  `json:"name"`
    Description  *string `json:"description,omitempty"`
    SKU          *string `json:"sku,omitempty"`
    Price        int64   `json:"price"`
    PriceFormatted string `json:"priceFormatted"`
    Cost         *int64  `json:"cost,omitempty"`
    Quantity     int     `json:"quantity"`
    MinQuantity  int     `json:"minQuantity"`
    Unit         string  `json:"unit"`
    IsActive     bool    `json:"isActive"`
    IsLowStock   bool    `json:"isLowStock"`
    CreatedAt    string  `json:"createdAt"`
    UpdatedAt    string  `json:"updatedAt"`
}

// ============================================================================
// Handlers
// ============================================================================

// Create creates a new product.
// POST /api/v1/products
func (h *ProductHandler) Create(c *gin.Context) {
    var req CreateProductRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        h.respondValidationError(c, err)
        return
    }

    // Get restaurant ID from context (set by middleware)
    restaurantID, ok := middleware.GetRestaurantIDFromContext(c)
    if !ok {
        h.respondError(c, errors.Validation("restaurantId", "restaurant context required"))
        return
    }

    // Parse category ID if provided
    var categoryID *uuid.UUID
    if req.CategoryID != nil {
        id, err := uuid.Parse(*req.CategoryID)
        if err != nil {
            h.respondError(c, errors.Validation("categoryId", "invalid category ID"))
            return
        }
        categoryID = &id
    }

    input := &usecase.CreateProductInput{
        RestaurantID: restaurantID,
        CategoryID:   categoryID,
        Name:         req.Name,
        Description:  req.Description,
        SKU:          req.SKU,
        Price:        req.Price,
        Cost:         req.Cost,
        Quantity:     req.Quantity,
        MinQuantity:  req.MinQuantity,
        Unit:         req.Unit,
    }

    product, err := h.productUC.Create(c.Request.Context(), input)
    if err != nil {
        h.respondError(c, err)
        return
    }

    c.JSON(http.StatusCreated, gin.H{
        "product": h.toProductResponse(product),
    })
}

// List lists products with pagination and filtering.
// GET /api/v1/products
func (h *ProductHandler) List(c *gin.Context) {
    restaurantID, ok := middleware.GetRestaurantIDFromContext(c)
    if !ok {
        h.respondError(c, errors.Validation("restaurantId", "restaurant context required"))
        return
    }

    filter := domain.ProductFilter{
        RestaurantID: &restaurantID,
        Limit:        50,
        Offset:       0,
    }

    // Parse query parameters
    if limit := c.Query("limit"); limit != "" {
        if l, err := strconv.Atoi(limit); err == nil && l > 0 && l <= 100 {
            filter.Limit = l
        }
    }
    if offset := c.Query("offset"); offset != "" {
        if o, err := strconv.Atoi(offset); err == nil && o >= 0 {
            filter.Offset = o
        }
    }
    if search := c.Query("search"); search != "" {
        filter.Search = &search
    }
    if categoryID := c.Query("categoryId"); categoryID != "" {
        if id, err := uuid.Parse(categoryID); err == nil {
            filter.CategoryID = &id
        }
    }
    if isActive := c.Query("isActive"); isActive != "" {
        active := isActive == "true"
        filter.IsActive = &active
    }
    if lowStock := c.Query("lowStock"); lowStock == "true" {
        filter.LowStockOnly = true
    }

    products, total, err := h.productUC.List(c.Request.Context(), filter)
    if err != nil {
        h.respondError(c, err)
        return
    }

    var response []ProductResponse
    for _, p := range products {
        response = append(response, h.toProductResponse(p))
    }

    c.JSON(http.StatusOK, gin.H{
        "products": response,
        "pagination": gin.H{
            "limit":      filter.Limit,
            "offset":     filter.Offset,
            "totalItems": total,
            "totalPages": (total + filter.Limit - 1) / filter.Limit,
        },
    })
}

// Get retrieves a product by ID.
// GET /api/v1/products/:id
func (h *ProductHandler) Get(c *gin.Context) {
    id, err := uuid.Parse(c.Param("id"))
    if err != nil {
        h.respondError(c, errors.Validation("id", "invalid product ID"))
        return
    }

    product, err := h.productUC.GetByID(c.Request.Context(), id)
    if err != nil {
        h.respondError(c, err)
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "product": h.toProductResponse(product),
    })
}

// Update updates a product.
// PUT /api/v1/products/:id
func (h *ProductHandler) Update(c *gin.Context) {
    id, err := uuid.Parse(c.Param("id"))
    if err != nil {
        h.respondError(c, errors.Validation("id", "invalid product ID"))
        return
    }

    var req UpdateProductRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        h.respondValidationError(c, err)
        return
    }

    // Parse category ID if provided
    var categoryID *uuid.UUID
    if req.CategoryID != nil {
        catID, err := uuid.Parse(*req.CategoryID)
        if err != nil {
            h.respondError(c, errors.Validation("categoryId", "invalid category ID"))
            return
        }
        categoryID = &catID
    }

    input := &usecase.UpdateProductInput{
        CategoryID:  categoryID,
        Name:        req.Name,
        Description: req.Description,
        SKU:         req.SKU,
        Price:       req.Price,
        Cost:        req.Cost,
        Quantity:    req.Quantity,
        MinQuantity: req.MinQuantity,
        Unit:        req.Unit,
        IsActive:    req.IsActive,
    }

    product, err := h.productUC.Update(c.Request.Context(), id, input)
    if err != nil {
        h.respondError(c, err)
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "product": h.toProductResponse(product),
    })
}

// Delete deletes a product.
// DELETE /api/v1/products/:id
func (h *ProductHandler) Delete(c *gin.Context) {
    id, err := uuid.Parse(c.Param("id"))
    if err != nil {
        h.respondError(c, errors.Validation("id", "invalid product ID"))
        return
    }

    if err := h.productUC.Delete(c.Request.Context(), id); err != nil {
        h.respondError(c, err)
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "message": "Product deleted successfully",
    })
}

// AdjustQuantity adjusts product quantity.
// PATCH /api/v1/products/:id/quantity
func (h *ProductHandler) AdjustQuantity(c *gin.Context) {
    id, err := uuid.Parse(c.Param("id"))
    if err != nil {
        h.respondError(c, errors.Validation("id", "invalid product ID"))
        return
    }

    var req AdjustQuantityRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        h.respondValidationError(c, err)
        return
    }

    product, err := h.productUC.AdjustQuantity(c.Request.Context(), id, req.Delta)
    if err != nil {
        h.respondError(c, err)
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "product": h.toProductResponse(product),
        "message": "Quantity adjusted successfully",
    })
}

// GetLowStock retrieves products that need restocking.
// GET /api/v1/products/low-stock
func (h *ProductHandler) GetLowStock(c *gin.Context) {
    restaurantID, ok := middleware.GetRestaurantIDFromContext(c)
    if !ok {
        h.respondError(c, errors.Validation("restaurantId", "restaurant context required"))
        return
    }

    products, err := h.productUC.GetLowStockProducts(c.Request.Context(), restaurantID)
    if err != nil {
        h.respondError(c, err)
        return
    }

    var response []ProductResponse
    for _, p := range products {
        response = append(response, h.toProductResponse(p))
    }

    c.JSON(http.StatusOK, gin.H{
        "products": response,
        "count":    len(response),
    })
}

// ============================================================================
// Response converters
// ============================================================================

func (h *ProductHandler) toProductResponse(p *domain.Product) ProductResponse {
    resp := ProductResponse{
        ID:             p.ID.String(),
        RestaurantID:   p.RestaurantID.String(),
        Name:           p.Name,
        Description:    p.Description,
        SKU:            p.SKU,
        Price:          p.Price,
        PriceFormatted: formatCurrency(p.Price),
        Cost:           p.Cost,
        Quantity:       p.Quantity,
        MinQuantity:    p.MinQuantity,
        Unit:           p.Unit,
        IsActive:       p.IsActive,
        IsLowStock:     p.IsLowStock(),
        CreatedAt:      p.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
        UpdatedAt:      p.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"),
    }

    if p.CategoryID != nil {
        catID := p.CategoryID.String()
        resp.CategoryID = &catID
    }

    return resp
}

func formatCurrency(cents int64) string {
    dollars := float64(cents) / 100.0
    return fmt.Sprintf("$%.2f", dollars)
}

func (h *ProductHandler) respondError(c *gin.Context, err error) {
    appErr, ok := errors.ToAppError(err)
    if !ok {
        h.logger.Error("unexpected error", zap.Error(err))
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": gin.H{
                "code":    "INTERNAL_ERROR",
                "message": "An unexpected error occurred",
            },
        })
        return
    }

    c.JSON(appErr.HTTPStatus, gin.H{
        "error": gin.H{
            "code":    appErr.Code,
            "message": appErr.Message,
            "details": appErr.Details,
        },
    })
}

func (h *ProductHandler) respondValidationError(c *gin.Context, err error) {
    c.JSON(http.StatusBadRequest, gin.H{
        "error": gin.H{
            "code":    "VALIDATION_ERROR",
            "message": err.Error(),
        },
    })
}
```

### 3.5 Router Configuration

Add the product routes to the router.

**Add to: `backend/internal/delivery/http/router/router.go`**

```go
// Add inside the protected routes section:

// Product management
products := protected.Group("/products")
products.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))
{
    products.GET("", h.Product.List)
    products.POST("", h.Product.Create)
    products.GET("/low-stock", h.Product.GetLowStock)
    products.GET("/:id", h.Product.Get)
    products.PUT("/:id", h.Product.Update)
    products.DELETE("/:id", h.Product.Delete)
    products.PATCH("/:id/quantity", h.Product.AdjustQuantity)
}
```

---

## PART 4: API Documentation

### Product Endpoints

#### List Products
```http
GET /api/v1/products?limit=50&offset=0&search=coffee&categoryId=uuid&isActive=true&lowStock=true
Authorization: Bearer <token>
```

**Response:**
```json
{
  "products": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "restaurantId": "123e4567-e89b-12d3-a456-426614174001",
      "categoryId": "123e4567-e89b-12d3-a456-426614174002",
      "name": "Arabica Coffee Beans",
      "description": "Premium single-origin beans",
      "sku": "COFFEE-ARB-001",
      "price": 1299,
      "priceFormatted": "$12.99",
      "cost": 800,
      "quantity": 50,
      "minQuantity": 10,
      "unit": "kg",
      "isActive": true,
      "isLowStock": false,
      "createdAt": "2024-01-15T10:30:00Z",
      "updatedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "pagination": {
    "limit": 50,
    "offset": 0,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

#### Create Product
```http
POST /api/v1/products
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Arabica Coffee Beans",
  "description": "Premium single-origin beans",
  "categoryId": "123e4567-e89b-12d3-a456-426614174002",
  "sku": "COFFEE-ARB-001",
  "price": 1299,
  "cost": 800,
  "quantity": 50,
  "minQuantity": 10,
  "unit": "kg"
}
```

**Response (201 Created):**
```json
{
  "product": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Arabica Coffee Beans",
    ...
  }
}
```

#### Get Product
```http
GET /api/v1/products/:id
Authorization: Bearer <token>
```

#### Update Product
```http
PUT /api/v1/products/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Name",
  "price": 1499,
  "isActive": false
}
```

#### Delete Product
```http
DELETE /api/v1/products/:id
Authorization: Bearer <token>
```

**Response (200 OK):**
```json
{
  "message": "Product deleted successfully"
}
```

#### Adjust Quantity
```http
PATCH /api/v1/products/:id/quantity
Authorization: Bearer <token>
Content-Type: application/json

{
  "delta": -5
}
```

#### Get Low Stock Products
```http
GET /api/v1/products/low-stock
Authorization: Bearer <token>
```

### Error Response Format

All errors follow this structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "name: product name is required",
    "details": null
  }
}
```

**Common Error Codes:**

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Invalid input data |
| `UNAUTHORIZED` | 401 | Missing or invalid auth token |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Duplicate resource (e.g., SKU) |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

## PART 5: Frontend Implementation

### 5.1 TypeScript Types

**File: `frontend/src/types/product.ts`**

```typescript
// ============================================================================
// Product Types
// ============================================================================

export interface Product {
  id: string;
  restaurantId: string;
  categoryId?: string;
  name: string;
  description?: string;
  sku?: string;
  price: number; // In cents
  priceFormatted: string;
  cost?: number;
  quantity: number;
  minQuantity: number;
  unit: string;
  isActive: boolean;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductData {
  categoryId?: string;
  name: string;
  description?: string;
  sku?: string;
  price: number;
  cost?: number;
  quantity: number;
  minQuantity: number;
  unit?: string;
}

export interface UpdateProductData {
  categoryId?: string;
  name?: string;
  description?: string;
  sku?: string;
  price?: number;
  cost?: number;
  quantity?: number;
  minQuantity?: number;
  unit?: string;
  isActive?: boolean;
}

export interface ProductFilter {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  lowStock?: boolean;
  limit?: number;
  offset?: number;
}

export interface ProductListResponse {
  products: Product[];
  pagination: {
    limit: number;
    offset: number;
    totalItems: number;
    totalPages: number;
  };
}
```

### 5.2 API Service Layer

**File: `frontend/src/services/productService.ts`**

```typescript
import api from './api';
import type {
  Product,
  CreateProductData,
  UpdateProductData,
  ProductFilter,
  ProductListResponse,
} from '@/types/product';

interface ProductResponse {
  product: Product;
}

interface MessageResponse {
  message: string;
  product?: Product;
}

export const productService = {
  /**
   * List products with filtering and pagination
   */
  async list(filter: ProductFilter = {}): Promise<ProductListResponse> {
    const params = new URLSearchParams();

    if (filter.search) params.append('search', filter.search);
    if (filter.categoryId) params.append('categoryId', filter.categoryId);
    if (filter.isActive !== undefined) params.append('isActive', String(filter.isActive));
    if (filter.lowStock) params.append('lowStock', 'true');
    if (filter.limit) params.append('limit', String(filter.limit));
    if (filter.offset) params.append('offset', String(filter.offset));

    const response = await api.get<ProductListResponse>('/products', { params });
    return response.data;
  },

  /**
   * Get a single product by ID
   */
  async getById(productId: string): Promise<Product> {
    const response = await api.get<ProductResponse>(`/products/${productId}`);
    return response.data.product;
  },

  /**
   * Create a new product
   */
  async create(data: CreateProductData): Promise<Product> {
    const response = await api.post<ProductResponse>('/products', data);
    return response.data.product;
  },

  /**
   * Update an existing product
   */
  async update(productId: string, data: UpdateProductData): Promise<Product> {
    const response = await api.put<ProductResponse>(`/products/${productId}`, data);
    return response.data.product;
  },

  /**
   * Delete a product
   */
  async delete(productId: string): Promise<void> {
    await api.delete(`/products/${productId}`);
  },

  /**
   * Adjust product quantity
   */
  async adjustQuantity(productId: string, delta: number): Promise<Product> {
    const response = await api.patch<MessageResponse>(
      `/products/${productId}/quantity`,
      { delta }
    );
    return response.data.product!;
  },

  /**
   * Get low stock products
   */
  async getLowStock(): Promise<Product[]> {
    const response = await api.get<{ products: Product[]; count: number }>(
      '/products/low-stock'
    );
    return response.data.products;
  },
};

export default productService;
```

### 5.3 State Management (Zustand Store)

**File: `frontend/src/store/productStore.ts`**

```typescript
import { create } from 'zustand';
import { productService } from '@/services/productService';
import type {
  Product,
  CreateProductData,
  UpdateProductData,
  ProductFilter,
} from '@/types/product';

interface ProductState {
  // State
  products: Product[];
  selectedProduct: Product | null;
  isLoading: boolean;
  error: string | null;
  pagination: {
    limit: number;
    offset: number;
    totalItems: number;
    totalPages: number;
  };
  filter: ProductFilter;

  // Actions
  fetchProducts: (filter?: ProductFilter) => Promise<void>;
  fetchProductById: (id: string) => Promise<void>;
  createProduct: (data: CreateProductData) => Promise<Product>;
  updateProduct: (id: string, data: UpdateProductData) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  adjustQuantity: (id: string, delta: number) => Promise<void>;
  setFilter: (filter: Partial<ProductFilter>) => void;
  clearError: () => void;
  clearSelectedProduct: () => void;
}

export const useProductStore = create<ProductState>((set, get) => ({
  // Initial state
  products: [],
  selectedProduct: null,
  isLoading: false,
  error: null,
  pagination: {
    limit: 50,
    offset: 0,
    totalItems: 0,
    totalPages: 0,
  },
  filter: {},

  // Fetch products list
  fetchProducts: async (filter?: ProductFilter) => {
    set({ isLoading: true, error: null });

    try {
      const mergedFilter = { ...get().filter, ...filter };
      const response = await productService.list(mergedFilter);

      set({
        products: response.products,
        pagination: response.pagination,
        filter: mergedFilter,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch products';
      set({ error: message });
    } finally {
      set({ isLoading: false });
    }
  },

  // Fetch single product
  fetchProductById: async (id: string) => {
    set({ isLoading: true, error: null });

    try {
      const product = await productService.getById(id);
      set({ selectedProduct: product });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch product';
      set({ error: message });
    } finally {
      set({ isLoading: false });
    }
  },

  // Create product
  createProduct: async (data: CreateProductData) => {
    set({ isLoading: true, error: null });

    try {
      const product = await productService.create(data);

      // Add to list
      set((state) => ({
        products: [product, ...state.products],
        pagination: {
          ...state.pagination,
          totalItems: state.pagination.totalItems + 1,
        },
      }));

      return product;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create product';
      set({ error: message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  // Update product
  updateProduct: async (id: string, data: UpdateProductData) => {
    set({ isLoading: true, error: null });

    try {
      const updatedProduct = await productService.update(id, data);

      // Update in list
      set((state) => ({
        products: state.products.map((p) =>
          p.id === id ? updatedProduct : p
        ),
        selectedProduct:
          state.selectedProduct?.id === id ? updatedProduct : state.selectedProduct,
      }));

      return updatedProduct;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update product';
      set({ error: message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  // Delete product
  deleteProduct: async (id: string) => {
    set({ isLoading: true, error: null });

    try {
      await productService.delete(id);

      // Remove from list
      set((state) => ({
        products: state.products.filter((p) => p.id !== id),
        pagination: {
          ...state.pagination,
          totalItems: state.pagination.totalItems - 1,
        },
        selectedProduct: state.selectedProduct?.id === id ? null : state.selectedProduct,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete product';
      set({ error: message });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },

  // Adjust quantity
  adjustQuantity: async (id: string, delta: number) => {
    try {
      const updatedProduct = await productService.adjustQuantity(id, delta);

      set((state) => ({
        products: state.products.map((p) =>
          p.id === id ? updatedProduct : p
        ),
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to adjust quantity';
      set({ error: message });
      throw error;
    }
  },

  // Set filter
  setFilter: (filter: Partial<ProductFilter>) => {
    set((state) => ({
      filter: { ...state.filter, ...filter },
    }));
  },

  // Clear error
  clearError: () => set({ error: null }),

  // Clear selected product
  clearSelectedProduct: () => set({ selectedProduct: null }),
}));

// Selector hooks
export const useProducts = () => useProductStore((state) => state.products);
export const useProductsLoading = () => useProductStore((state) => state.isLoading);
export const useProductsError = () => useProductStore((state) => state.error);
```

### 5.4 Components

#### ProductList Component

**File: `frontend/src/features/products/components/ProductList.tsx`**

```typescript
import { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  Loader2,
  Package,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useProductStore } from '@/store/productStore';
import type { Product } from '@/types/product';

interface ProductListProps {
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onCreate: () => void;
}

export function ProductList({ onEdit, onDelete, onCreate }: ProductListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showLowStock, setShowLowStock] = useState(false);

  const { products, isLoading, error, pagination, fetchProducts } = useProductStore();

  useEffect(() => {
    fetchProducts({ search: searchTerm, lowStock: showLowStock });
  }, [searchTerm, showLowStock, fetchProducts]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  if (error) {
    return (
      <Card className="p-6 text-center">
        <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <p className="text-red-600">{error}</p>
        <Button onClick={() => fetchProducts()} className="mt-4">
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Products</h2>
          <p className="text-sm text-gray-500">
            {pagination.totalItems} products total
          </p>
        </div>
        <Button onClick={onCreate} leftIcon={<Plus className="h-4 w-4" />}>
          Add Product
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={handleSearch}
            className="pl-10"
          />
        </div>
        <Button
          variant={showLowStock ? 'primary' : 'outline'}
          onClick={() => setShowLowStock(!showLowStock)}
          leftIcon={<AlertTriangle className="h-4 w-4" />}
        >
          Low Stock
        </Button>
      </div>

      {/* Loading */}
      {isLoading && products.length === 0 && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && products.length === 0 && (
        <Card className="py-12 text-center">
          <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <p className="text-xl font-medium text-gray-600">No products found</p>
          <p className="text-gray-500 mt-1">
            {searchTerm
              ? 'Try adjusting your search'
              : 'Add your first product to get started'}
          </p>
        </Card>
      )}

      {/* Product Table */}
      {products.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    SKU
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Price
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div>
                          <div className="font-medium text-gray-900">
                            {product.name}
                          </div>
                          {product.description && (
                            <div className="text-sm text-gray-500 truncate max-w-xs">
                              {product.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {product.sku || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      {product.priceFormatted}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <span
                        className={`text-sm ${
                          product.isLowStock
                            ? 'text-red-600 font-medium'
                            : 'text-gray-900'
                        }`}
                      >
                        {product.quantity} {product.unit}
                      </span>
                      {product.isLowStock && (
                        <AlertTriangle className="inline-block ml-1 h-4 w-4 text-red-500" />
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          product.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {product.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(product)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(product)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
```

#### ProductForm Component

**File: `frontend/src/features/products/components/ProductForm.tsx`**

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { Product, CreateProductData } from '@/types/product';

// Validation schema
const productSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().max(2000).optional(),
  sku: z.string().max(100).optional(),
  price: z.number().min(0, 'Price must be non-negative'),
  cost: z.number().min(0).optional(),
  quantity: z.number().min(0, 'Quantity must be non-negative'),
  minQuantity: z.number().min(0),
  unit: z.string().max(50).optional(),
  categoryId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

interface ProductFormProps {
  product?: Product; // If provided, we're editing
  onSubmit: (data: CreateProductData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

export function ProductForm({
  product,
  onSubmit,
  onCancel,
  isLoading = false,
}: ProductFormProps) {
  const isEditing = !!product;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          name: product.name,
          description: product.description || '',
          sku: product.sku || '',
          price: product.price / 100, // Convert cents to dollars for display
          cost: product.cost ? product.cost / 100 : undefined,
          quantity: product.quantity,
          minQuantity: product.minQuantity,
          unit: product.unit,
          categoryId: product.categoryId,
          isActive: product.isActive,
        }
      : {
          quantity: 0,
          minQuantity: 0,
          unit: 'unit',
          isActive: true,
        },
  });

  const handleFormSubmit = async (data: ProductFormData) => {
    // Convert dollars back to cents
    const submitData: CreateProductData = {
      ...data,
      price: Math.round(data.price * 100),
      cost: data.cost ? Math.round(data.cost * 100) : undefined,
    };
    await onSubmit(submitData);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* Name */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Product Name *
        </label>
        <Input
          {...register('name')}
          placeholder="Enter product name"
          error={errors.name?.message}
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          {...register('description')}
          placeholder="Enter product description"
          rows={3}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
        />
      </div>

      {/* SKU */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          SKU
        </label>
        <Input
          {...register('sku')}
          placeholder="e.g., COFFEE-001"
          error={errors.sku?.message}
        />
      </div>

      {/* Price and Cost */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Price ($) *
          </label>
          <Input
            type="number"
            step="0.01"
            min="0"
            {...register('price', { valueAsNumber: true })}
            placeholder="0.00"
            error={errors.price?.message}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Cost ($)
          </label>
          <Input
            type="number"
            step="0.01"
            min="0"
            {...register('cost', { valueAsNumber: true })}
            placeholder="0.00"
            error={errors.cost?.message}
          />
        </div>
      </div>

      {/* Quantity and Min Quantity */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Quantity
          </label>
          <Input
            type="number"
            min="0"
            {...register('quantity', { valueAsNumber: true })}
            error={errors.quantity?.message}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Min Quantity
          </label>
          <Input
            type="number"
            min="0"
            {...register('minQuantity', { valueAsNumber: true })}
            error={errors.minQuantity?.message}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Unit
          </label>
          <Input
            {...register('unit')}
            placeholder="e.g., kg, unit"
            error={errors.unit?.message}
          />
        </div>
      </div>

      {/* Active Status (only for editing) */}
      {isEditing && (
        <div className="flex items-center">
          <input
            type="checkbox"
            {...register('isActive')}
            className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
          />
          <label className="ml-2 text-sm text-gray-700">Active</label>
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              {isEditing ? 'Updating...' : 'Creating...'}
            </>
          ) : isEditing ? (
            'Update Product'
          ) : (
            'Create Product'
          )}
        </Button>
      </div>
    </form>
  );
}
```

### 5.5 Page Component

**File: `frontend/src/features/products/pages/ProductsPage.tsx`**

```typescript
import { useState } from 'react';
import { ProductList } from '../components/ProductList';
import { ProductForm } from '../components/ProductForm';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useProductStore } from '@/store/productStore';
import type { Product, CreateProductData, UpdateProductData } from '@/types/product';

export default function ProductsPage() {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const { createProduct, updateProduct, deleteProduct, isLoading } = useProductStore();

  const handleCreate = () => {
    setSelectedProduct(null);
    setIsFormOpen(true);
  };

  const handleEdit = (product: Product) => {
    setSelectedProduct(product);
    setIsFormOpen(true);
  };

  const handleDelete = (product: Product) => {
    setSelectedProduct(product);
    setIsDeleteOpen(true);
  };

  const handleSubmit = async (data: CreateProductData | UpdateProductData) => {
    try {
      if (selectedProduct) {
        await updateProduct(selectedProduct.id, data as UpdateProductData);
      } else {
        await createProduct(data as CreateProductData);
      }
      setIsFormOpen(false);
      setSelectedProduct(null);
    } catch (error) {
      // Error is handled by store
    }
  };

  const handleConfirmDelete = async () => {
    if (selectedProduct) {
      try {
        await deleteProduct(selectedProduct.id);
        setIsDeleteOpen(false);
        setSelectedProduct(null);
      } catch (error) {
        // Error is handled by store
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Product Inventory</h1>
        <p className="mt-1 text-gray-500">Manage your product inventory and stock levels</p>
      </div>

      {/* Product List */}
      <ProductList
        onCreate={handleCreate}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={selectedProduct ? 'Edit Product' : 'Add Product'}
      >
        <ProductForm
          product={selectedProduct || undefined}
          onSubmit={handleSubmit}
          onCancel={() => setIsFormOpen(false)}
          isLoading={isLoading}
        />
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Product"
        message={`Are you sure you want to delete "${selectedProduct?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        confirmVariant="danger"
        isLoading={isLoading}
      />
    </div>
  );
}
```

### 5.6 Add Route

**Add to: `frontend/src/App.tsx`**

```typescript
import { lazy } from 'react';

// Lazy load the page
const ProductsPage = lazy(() => import('@/features/products/pages/ProductsPage'));

// Add route inside the protected routes:
<Route path="/products" element={<ProductsPage />} />
```

---

## PART 6: Adding a New Feature (End-to-End Example)

Let's implement "Product Categories Management" showing the complete flow.

### Step 1: Migration

**File: `backend/migrations/000005_product_categories.up.sql`**

```sql
-- Product Categories Migration

CREATE TABLE IF NOT EXISTS product_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE,

    UNIQUE(restaurant_id, name)
);

CREATE INDEX idx_product_categories_restaurant ON product_categories(restaurant_id)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_product_categories_sort ON product_categories(restaurant_id, sort_order)
    WHERE deleted_at IS NULL;

CREATE TRIGGER update_product_categories_updated_at
    BEFORE UPDATE ON product_categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Step 2-5: Backend Implementation

Follow the same patterns shown in Part 3:

1. Create `backend/internal/domain/product_category.go` (domain entity + repository interface)
2. Create `backend/internal/repository/postgres/product_category_repository.go` (repository implementation)
3. Add to `backend/internal/usecase/` (business logic)
4. Create `backend/internal/delivery/http/handler/product_category_handler.go` (HTTP handlers)
5. Add routes to router

### Step 6-8: Frontend Implementation

Follow the same patterns shown in Part 5:

1. Add types to `frontend/src/types/product.ts`
2. Create `frontend/src/services/productCategoryService.ts`
3. Create `frontend/src/store/productCategoryStore.ts`
4. Create components in `frontend/src/features/products/components/`
5. Create page in `frontend/src/features/products/pages/ProductCategoriesPage.tsx`
6. Add route to `App.tsx`

### Step 9: Navigation Integration

**Add to: `frontend/src/components/layout/DashboardLayout.tsx`**

```typescript
// Add to navigation items
{
  name: 'Products',
  href: '/products',
  icon: Package,
  children: [
    { name: 'All Products', href: '/products' },
    { name: 'Categories', href: '/products/categories' },
    { name: 'Low Stock', href: '/products?lowStock=true' },
  ],
}
```

---

## PART 6.5: Order Stock Integration

The system integrates inventory with order processing for automatic stock management.

### Overview

When orders are placed, the system:
1. Pre-checks stock availability
2. Atomically deducts ingredient stock
3. Logs stock movements for audit
4. Updates menu item availability

When orders are cancelled:
1. Restores deducted stock
2. Logs restoration movements
3. Re-enables out-of-stock menu items

### Database Schema

**Recipe Linking Tables:**

```sql
-- Menu item to ingredients (base recipe)
CREATE TABLE menu_item_ingredients (
    id UUID PRIMARY KEY,
    menu_item_id UUID REFERENCES menu_items(id),
    ingredient_id UUID REFERENCES ingredients(id),
    portions_required INTEGER NOT NULL,
    is_optional BOOLEAN DEFAULT false
);

-- Option adjustments (e.g., "extra shot" adds coffee)
CREATE TABLE option_ingredients (
    id UUID PRIMARY KEY,
    option_id UUID REFERENCES menu_item_options(id),
    ingredient_id UUID REFERENCES ingredients(id),
    portions_adjustment INTEGER NOT NULL  -- Can be positive or negative
);
```

### Key Components

**OrderStockUseCase** (`internal/usecase/order_stock_usecase.go`):
- `CheckStockForOrderItems()` - Pre-validate stock availability
- `DeductStockForOrder()` - Atomic stock deduction in transaction
- `RestoreStockForCancelledOrder()` - Restore stock on cancellation
- `CreateOrderWithStock()` - Full order creation with stock integration

**RecipeRepository** (`internal/repository/postgres/recipe_repository.go`):
- `AssignIngredients()` - Link ingredients to menu items
- `CalculateCanMake()` - Calculate max servings from stock
- `CheckStockForOrder()` - Validate order can be fulfilled

### Stock Movement Types

| Type | Reason | Description |
|------|--------|-------------|
| `AUTO_DEDUCT` | `ORDER` | Automatic deduction when order placed |
| `RESTORE` | `ORDER_CANCELLED` | Stock restored when order cancelled |
| `ADD` | `PURCHASE` | Manual stock addition |
| `REDUCE` | `WASTE`, `DAMAGED` | Manual stock reduction |

### API Endpoints

**Recipe Management:**
```http
POST /api/v1/menu/items/:id/recipe
{
  "ingredients": [
    { "ingredientId": "uuid", "portionsRequired": 2, "isOptional": false }
  ]
}

GET /api/v1/menu/items/:id/can-make
Response: { "canMake": 25, "limitingFactor": { "ingredientName": "Coffee", ... } }
```

**Order with Stock:**
```http
POST /api/v1/orders
# Stock is automatically checked and deducted

POST /api/v1/orders/:id/cancel
{ "reason": "Customer changed mind" }
# Stock is automatically restored
```

### Error Handling

**Insufficient Stock:**
```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Not enough stock to fulfill order"
  },
  "insufficientIngredients": [
    {
      "ingredientId": "uuid",
      "ingredientName": "Coffee Beans",
      "required": 10,
      "available": 5,
      "shortage": 5
    }
  ]
}
```

### Integration Example

```go
// In OrderUseCase, enable stock integration:
orderUC := NewOrderUseCase(orderRepo, menuRepo, tableRepo, wsHub, log)
orderUC.WithStockIntegration(orderStockUC)

// Orders now automatically deduct stock
order, err := orderUC.Create(ctx, input)
if err != nil {
    // Handle INSUFFICIENT_STOCK error
}

// Cancellation restores stock
err = orderUC.CancelWithReason(ctx, orderID, "reason", userID)
```

### Testing Stock Integration

```go
func TestOrderStock_DeductsOnCreate(t *testing.T) {
    // Setup ingredient with 10 portions
    // Create order requiring 4 portions
    // Verify stock reduced to 6
    // Verify movement logged with ORDER reference
}

func TestOrderStock_RestoresOnCancel(t *testing.T) {
    // Create and then cancel order
    // Verify stock restored
    // Verify RESTORE movement logged
}

func TestOrderStock_PreventOverselling(t *testing.T) {
    // Setup ingredient with 10 portions
    // Try to create order requiring 15
    // Verify INSUFFICIENT_STOCK error
}
```

---

## PART 7: Common Patterns & Best Practices

### Error Handling

#### Backend Pattern
```go
// Use custom error types with codes
if err != nil {
    return errors.Wrap(err, "failed to create product")
}

if !product.IsActive {
    return errors.New(errors.CodeBadRequest, "product is not active")
}

// In handlers, convert to HTTP response
func (h *Handler) respondError(c *gin.Context, err error) {
    appErr, ok := errors.ToAppError(err)
    if !ok {
        c.JSON(http.StatusInternalServerError, gin.H{
            "error": gin.H{"code": "INTERNAL_ERROR", "message": "unexpected error"},
        })
        return
    }
    c.JSON(appErr.HTTPStatus, gin.H{
        "error": gin.H{"code": appErr.Code, "message": appErr.Message},
    })
}
```

#### Frontend Pattern
```typescript
// In services - throw with meaningful messages
try {
  const response = await api.post('/products', data);
  return response.data;
} catch (error) {
  if (axios.isAxiosError(error) && error.response?.data?.error) {
    throw new Error(error.response.data.error.message);
  }
  throw new Error('Failed to create product');
}

// In stores - catch and set error state
try {
  const product = await productService.create(data);
  set({ products: [...state.products, product] });
} catch (error) {
  const message = error instanceof Error ? error.message : 'Operation failed';
  set({ error: message });
  throw error;
}
```

### Logging Conventions

```go
// Use structured logging with zap
uc.log.Info("product created",
    zap.String("productId", product.ID.String()),
    zap.String("name", product.Name),
    zap.String("restaurantId", product.RestaurantID.String()),
)

uc.log.Error("failed to create product",
    zap.Error(err),
    zap.String("name", input.Name),
)

// Log levels:
// - Debug: Detailed debugging (queries, internal state)
// - Info: Successful operations, important events
// - Warn: Recoverable issues, deprecations
// - Error: Failures that need attention
```

### Authentication/Authorization

```go
// Backend: Use middleware for route protection
products := protected.Group("/products")
products.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))

// Get user from context in handlers
user, _ := middleware.GetUserFromContext(c)
restaurantID, _ := middleware.GetRestaurantIDFromContext(c)
```

```typescript
// Frontend: Protected routes
<Route element={<ProtectedRoute requiredRoles={['OWNER', 'MANAGER']} />}>
  <Route path="/products" element={<ProductsPage />} />
</Route>

// Check permissions in components
const hasPermission = useHasRole(['OWNER', 'MANAGER']);
if (!hasPermission) return <Unauthorized />;
```

### Input Validation

#### Backend (Gin binding tags)
```go
type CreateProductRequest struct {
    Name  string `json:"name" binding:"required,min=1,max=255"`
    Price int64  `json:"price" binding:"required,min=0"`
    SKU   string `json:"sku" binding:"omitempty,max=100"`
}
```

#### Frontend (Zod schemas)
```typescript
const productSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  price: z.number().min(0, 'Price must be non-negative'),
  sku: z.string().max(100).optional(),
});
```

### Order-Table Integration Pattern

When business operations span multiple entities (e.g., creating an order that also occupies a table), use graceful failure for secondary effects:

```go
// Primary operation must succeed
order, err := uc.orderRepo.Create(ctx, order)
if err != nil {
    return nil, errors.Wrap(err, "failed to create order")
}

// Secondary table operation — log but don't fail the order
if input.TableID != nil && input.Type == domain.OrderTypeDineIn {
    if err := uc.tableRepo.UpdateStatus(*input.TableID, domain.TableStatusOccupied); err != nil {
        uc.log.Warn("failed to update table status after order creation",
            zap.Error(err),
            zap.String("tableId", input.TableID.String()),
        )
    }
}
```

### Optimistic Updates with Rollback (Frontend)

For responsive UI, update state optimistically and rollback on error:

```typescript
updateTableStatus: async (id: string, status: TableStatus) => {
    // Save previous state for rollback
    const previousTables = get().tables;

    // Optimistic update
    set((state) => ({
        tables: state.tables.map((t) =>
            t.id === id ? { ...t, status } : t
        ),
    }));

    try {
        const response = await tableService.updateStatus(id, status);
        // Replace with server response
        set((state) => ({
            tables: state.tables.map((t) =>
                t.id === id ? response.table : t
            ),
        }));
    } catch (error) {
        // Rollback on error
        set({ tables: previousTables });
        throw error;
    }
},
```

### Testing Strategies

#### Backend Unit Tests
```go
func TestProductUseCase_Create(t *testing.T) {
    t.Run("success", func(t *testing.T) {
        mockRepo := &mocks.ProductRepository{}
        mockRepo.On("Create", mock.Anything).Return(nil)

        uc := NewProductUseCase(mockRepo, zap.NewNop())

        product, err := uc.Create(ctx, input)

        require.NoError(t, err)
        assert.Equal(t, input.Name, product.Name)
        mockRepo.AssertExpectations(t)
    })
}
```

#### Frontend Component Tests
```typescript
describe('ProductForm', () => {
  it('validates required fields', async () => {
    const onSubmit = vi.fn();
    render(<ProductForm onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.click(screen.getByText('Create Product'));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
```

---

## PART 8: Troubleshooting Guide

### Database Connection Issues

**Symptom:** `connection refused` or `timeout` errors

**Solutions:**
1. Verify PostgreSQL is running: `docker compose ps`
2. Check connection string in `.env`
3. Verify network connectivity: `docker compose exec backend ping postgres`
4. Check PostgreSQL logs: `docker compose logs postgres`

### CORS Problems

**Symptom:** `Access-Control-Allow-Origin` errors in browser console

**Solutions:**
1. Verify CORS middleware is configured correctly
2. Check allowed origins in backend config
3. Ensure credentials mode matches configuration
4. For development, add `http://localhost:3003` to allowed origins

### Authentication Errors

**Symptom:** `401 Unauthorized` on protected routes

**Solutions:**
1. Check token expiration (use `/auth/refresh`)
2. Verify `Authorization: Bearer <token>` header format
3. Check token is stored correctly in frontend
4. Verify JWT secret matches between services

### Build/Compilation Errors

**Go Backend:**
```bash
# Clear module cache
go clean -modcache

# Tidy dependencies
go mod tidy

# Verify no import cycles
go build ./...
```

**TypeScript Frontend:**
```bash
# Clear node_modules
rm -rf node_modules package-lock.json
npm install

# Check types
npm run typecheck

# Clear build cache
rm -rf .vite dist
```

---

## PART 9: Quick Reference Checklists

### New Entity Checklist

- [ ] Create migration file (`up` and `down`)
- [ ] Run migration: `make migrate-up`
- [ ] Create domain entity in `internal/domain/`
- [ ] Define repository interface in domain file
- [ ] Implement repository in `internal/repository/postgres/`
- [ ] Create use case in `internal/usecase/`
- [ ] Create handler in `internal/delivery/http/handler/`
- [ ] Register routes in router
- [ ] Add TypeScript types
- [ ] Create API service
- [ ] Create Zustand store
- [ ] Write tests

### New API Endpoint Checklist

- [ ] Define request/response DTOs in handler
- [ ] Add validation tags to request struct
- [ ] Implement handler method
- [ ] Add route to router with appropriate middleware
- [ ] Document endpoint (method, path, request, response)
- [ ] Add TypeScript service method
- [ ] Test with curl or Postman

### New Frontend Page Checklist

- [ ] Create page component in `features/[domain]/pages/`
- [ ] Create supporting components in `features/[domain]/components/`
- [ ] Add route to `App.tsx`
- [ ] Add navigation item if needed
- [ ] Wire up to store/service
- [ ] Add loading and error states
- [ ] Test responsive design

### Full Feature Checklist

**Backend:**
- [ ] Migration created and tested
- [ ] Domain entity defined
- [ ] Repository interface defined
- [ ] Repository implemented
- [ ] Use case implemented
- [ ] Handler implemented
- [ ] Routes registered
- [ ] Integration tests written

**Frontend:**
- [ ] Types defined
- [ ] Service created
- [ ] Store created (if needed)
- [ ] Components created
- [ ] Page created
- [ ] Routes added
- [ ] Navigation updated
- [ ] Component tests written

**Documentation:**
- [ ] API endpoints documented
- [ ] README updated if needed

---

## Appendix: Useful Commands

```bash
# Backend
go run cmd/api/main.go                    # Run API server
go test -v ./...                          # Run all tests
go test -v -run TestProduct ./...         # Run specific tests
golangci-lint run                         # Run linter

# Frontend
npm run dev                               # Start dev server
npm run test                              # Run tests
npm run test -- ProductForm               # Run specific tests
npm run typecheck                         # Check types
npm run lint                              # Run ESLint

# Docker
docker compose up -d                      # Start services
docker compose logs -f backend            # Follow backend logs
docker compose exec backend sh            # Shell into backend
docker compose down -v                    # Stop and remove volumes

# Database
make db-shell                             # Open psql shell
make db-reset                             # Reset database
make migrate-up                           # Apply migrations
make seed                                 # Seed basic data (users, restaurants, menu, tables)

# Seed full demo data (ingredients, recipes, orders, sessions, stock movements)
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql
```

### Full Database Setup (from scratch)

```bash
docker compose up -d
docker compose exec backend go run cmd/migrate/main.go up
docker compose exec backend go run cmd/seed/main.go
docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql
```

This gives you:
- 4 users (owner, manager, staff, kitchen)
- 2 restaurants with full menu (16 items)
- 20 ingredients + 10 supplies with stock movements
- 22 menu variants + 25 options + 44 recipe links
- 15 orders with mixed statuses + 10 table sessions
- Tables with sections (Indoor, Patio, Bar) and realistic occupancy

---

*Document last updated: February 2026*
