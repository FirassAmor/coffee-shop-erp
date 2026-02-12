# Multi-Tenant Architecture

This document describes the multi-tenant architecture of the Coffee Shop ERP system.

## Overview

The system uses a **shared database with tenant isolation** approach, where all tenants (restaurants) share the same database but data is isolated through row-level filtering.

## Tenant Identification

Each restaurant is identified by a unique UUID (`restaurant_id`). This ID is:
- Stored in the JWT token claims
- Extracted from URL parameters (`/restaurants/:id/...`)
- Verified in middleware before any data access

## Data Isolation

### Repository Pattern

All repositories that handle tenant-specific data include `restaurant_id` in their queries:

```go
func (r *OrderRepository) List(ctx context.Context, restaurantID uuid.UUID) ([]*Order, error) {
    query := `SELECT * FROM orders WHERE restaurant_id = $1 AND deleted_at IS NULL`
    // ...
}
```

### Middleware

The `TenantMiddleware` ensures:
1. User is authenticated
2. User has access to the requested restaurant
3. Restaurant ID is set in context for downstream handlers

```go
// Middleware extracts and validates restaurant access
func (m *TenantMiddleware) RequireRestaurantAccess() gin.HandlerFunc
```

## Access Control

### User Roles and Access

| Role | Access Level |
|------|--------------|
| SUPER_ADMIN | All restaurants |
| OWNER | Own restaurants only |
| MANAGER | Assigned restaurant |
| STAFF | Assigned restaurant (limited permissions) |
| CUSTOMER | Public data only |

### Permission Checks

1. **Super Admin**: Full access to all restaurants
2. **Owner**: Full access to restaurants they own (`restaurant.owner_id == user.id`)
3. **Manager/Staff**: Access to restaurants they're assigned to (`restaurant_staff` table)

## Restaurant Hierarchy

```
SUPER_ADMIN
    └── Restaurant (owned by OWNER)
        ├── Settings
        ├── Business Hours
        ├── Staff
        │   ├── MANAGER
        │   ├── STAFF
        │   ├── KITCHEN
        │   └── CASHIER
        ├── Menu
        │   ├── Categories (have restaurant_id)
        │   ├── Items (scoped via category_id → categories.restaurant_id)
        │   ├── Variants
        │   ├── Options
        │   └── Recipes (menu_item_ingredients)
        ├── Inventory
        │   ├── Ingredients
        │   ├── Supplies
        │   └── Stock Movements
        ├── Tables
        │   └── Sessions
        └── Orders
            └── Order Items
```

## Subscription Tiers

### Feature Limits

| Feature | FREE | BASIC | PREMIUM | ENTERPRISE |
|---------|------|-------|---------|------------|
| Tables | 5 | 20 | 100 | Unlimited |
| Staff | 2 | 10 | 50 | Unlimited |
| Menu Items | 25 | 100 | 500 | Unlimited |
| Online Ordering | No | Yes | Yes | Yes |
| Delivery | No | No | Yes | Yes |
| Loyalty Program | No | No | Yes | Yes |
| API Access | No | No | Yes | Yes |
| Custom Domain | No | No | No | Yes |
| White Label | No | No | No | Yes |

### Feature Gates

Features are checked before enabling:

```go
if settings.EnableDelivery && !restaurant.HasFeature("delivery") {
    return errors.Forbidden("delivery feature requires PREMIUM tier or higher")
}
```

## Database Schema

### Key Tables

```sql
-- Main tenant table
restaurants (
    id UUID PRIMARY KEY,
    owner_id UUID REFERENCES users(id),
    subscription_tier subscription_tier,
    -- ...
)

-- Settings per tenant
restaurant_settings (
    id UUID PRIMARY KEY,
    restaurant_id UUID UNIQUE REFERENCES restaurants(id),
    -- ...
)

-- Staff assignments
restaurant_staff (
    id UUID PRIMARY KEY,
    restaurant_id UUID REFERENCES restaurants(id),
    user_id UUID REFERENCES users(id),
    role staff_role,
    -- ...
    UNIQUE(restaurant_id, user_id)
)
```

### Indirect Tenant Scoping

Not all tables have a direct `restaurant_id` column. Some are scoped indirectly through foreign keys:

| Table | Scoped Via |
|-------|-----------|
| `menu_items` | `category_id` → `menu_categories.restaurant_id` |
| `menu_item_variants` | `item_id` → `menu_items` → `menu_categories.restaurant_id` |
| `menu_item_options` | `item_id` → `menu_items` → `menu_categories.restaurant_id` |
| `menu_item_ingredients` | `menu_item_id` → `menu_items` → `menu_categories.restaurant_id` |
| `option_ingredients` | `option_id` → `menu_item_options` → ... |
| `order_items` | `order_id` → `orders.restaurant_id` |
| `order_item_options` | `order_item_id` → `order_items` → ... |

When querying indirectly scoped tables by restaurant, use JOINs:

```sql
-- Correct: Join through categories to scope by restaurant
SELECT mi.* FROM menu_items mi
JOIN menu_categories mc ON mi.category_id = mc.id
WHERE mc.restaurant_id = $1 AND mi.deleted_at IS NULL;

-- Incorrect: menu_items has no restaurant_id column
SELECT * FROM menu_items WHERE restaurant_id = $1;  -- ERROR!
```

### Indexes

All direct tenant-scoped tables have indexes on `restaurant_id`:

```sql
CREATE INDEX idx_orders_restaurant ON orders (restaurant_id);
CREATE INDEX idx_tables_restaurant ON tables (restaurant_id);
CREATE INDEX idx_ingredients_restaurant ON ingredients (restaurant_id);
CREATE INDEX idx_supplies_restaurant ON supplies (restaurant_id);
CREATE INDEX idx_table_sessions_restaurant ON table_sessions (restaurant_id);
CREATE INDEX idx_stock_movements_restaurant ON stock_movements (restaurant_id);
```

## Security Considerations

### Data Leakage Prevention

1. **No cross-tenant joins**: Queries never join data from multiple tenants
2. **Mandatory filtering**: All queries include `restaurant_id` filter
3. **Authorization middleware**: Every request validates access before processing

### Common Attacks Prevented

- **Horizontal privilege escalation**: Checked via middleware
- **Insecure direct object reference**: IDs are validated against user's access
- **Mass assignment**: Request DTOs define allowed fields

## API Patterns

### Public Endpoints

```
GET /api/v1/public/restaurants/:slug  # Public restaurant info
```

### Protected Endpoints

```
GET  /api/v1/restaurants              # List (filtered by role)
POST /api/v1/restaurants              # Create (SUPER_ADMIN only)
GET  /api/v1/restaurants/:id          # View (requires access)
PUT  /api/v1/restaurants/:id          # Update (owner only)
DELETE /api/v1/restaurants/:id        # Delete (SUPER_ADMIN only)
```

### Tenant-Scoped Endpoints

All endpoints under `/restaurants/:id/` are automatically scoped to that restaurant:

```
GET  /api/v1/restaurants/:id/orders      # Orders for this restaurant
GET  /api/v1/restaurants/:id/menu        # Menu for this restaurant
GET  /api/v1/restaurants/:id/qrcodes     # Download all QR codes (ZIP)
```

### Table Management Endpoints

Tables are scoped via `restaurant_id` query parameter or table ID lookup:

```
GET    /api/v1/tables?restaurant_id=     # List tables for restaurant
POST   /api/v1/tables                    # Create table (body includes restaurantId)
PATCH  /api/v1/tables/:id/status         # Update table status
POST   /api/v1/tables/:id/occupy         # Occupy table
POST   /api/v1/tables/:id/release        # Release table
POST   /api/v1/tables/:id/mark-clean     # Mark as clean
GET    /api/v1/tables/:id/sessions       # Session history
GET    /api/v1/tables/stats              # Occupancy statistics
```

### Inventory Endpoints

```
GET    /api/v1/ingredients?restaurant_id= # List ingredients
POST   /api/v1/ingredients                # Create ingredient
GET    /api/v1/supplies?restaurant_id=    # List supplies
POST   /api/v1/menu/items/:id/recipe      # Assign recipe to menu item
GET    /api/v1/menu/items/:id/can-make    # Available servings
```

## Implementation Checklist

When adding new features:

- [ ] Add `restaurant_id` column to new tables (or scope indirectly via FK)
- [ ] Include `restaurant_id` in all queries (direct or via JOIN)
- [ ] Add TenantMiddleware to routes
- [ ] Check feature availability based on tier
- [ ] Add indexes on `restaurant_id`
- [ ] Test tenant isolation
- [ ] If indirectly scoped, document the scoping path in this file

## Testing Tenant Isolation

```go
func TestTenantIsolation(t *testing.T) {
    // Create two restaurants with different owners
    // Authenticate as owner of restaurant A
    // Try to access restaurant B's data
    // Assert 403 Forbidden
}
```

## Performance Considerations

1. **Index Usage**: All queries use restaurant_id indexes
2. **Connection Pooling**: Shared across all tenants
3. **Caching**: Per-tenant cache keys include restaurant_id
4. **Rate Limiting**: Per-restaurant rate limits
