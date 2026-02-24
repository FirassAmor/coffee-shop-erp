# Current Architecture: Shared Database with Row-Level Isolation

## Overview

The Coffee Shop ERP currently uses a single PostgreSQL database shared by all restaurant tenants. Data isolation is enforced at the application level through `restaurant_id` filtering on every query.

---

## How It Works Today

### Request Flow

```
Client Request
     │
     ▼
┌─────────────────┐
│   Gin Router    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     Extracts restaurant_id from JWT or URL params.
│ TenantMiddleware │     Validates user has access to this restaurant.
└────────┬────────┘     Sets restaurant_id in context.
         │
         ▼
┌─────────────────┐     Checks user role (OWNER, MANAGER, STAFF, etc.)
│  RequireRole()  │     Returns 403 if insufficient permissions.
└────────┬────────┘
         │
         ▼
┌─────────────────┐     Business logic receives restaurant_id from context.
│    Handler      │     Passes it to use case layer.
└────────┬────────┘
         │
         ▼
┌─────────────────┐     Orchestrates business rules.
│    UseCase      │     Calls repository with restaurant_id.
└────────┬────────┘
         │
         ▼
┌─────────────────┐     Every SQL query includes:
│   Repository    │     WHERE restaurant_id = $1
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   PostgreSQL    │     Single DB, shared tables, row-level filtering
└─────────────────┘
```

### Tenant-Scoped Tables

Tables with direct `restaurant_id` column:

| Table | Indexed? |
|-------|----------|
| `orders` | Yes |
| `tables` | Yes |
| `menu_categories` | Yes |
| `ingredients` | Yes |
| `supplies` | Yes |
| `stock_movements` | Yes |
| `table_sessions` | Yes |
| `restaurant_settings` | Yes (UNIQUE) |
| `restaurant_staff` | Yes |
| `business_hours` | Yes |

Tables with indirect tenant scoping (via foreign key chains):

| Table | Scoped Via |
|-------|-----------|
| `menu_items` | `category_id` -> `menu_categories.restaurant_id` |
| `menu_item_variants` | `item_id` -> `menu_items` -> `menu_categories` |
| `menu_item_options` | `item_id` -> `menu_items` -> `menu_categories` |
| `menu_item_ingredients` | `menu_item_id` -> `menu_items` -> `menu_categories` |
| `option_ingredients` | `option_id` -> `menu_item_options` -> ... |
| `order_items` | `order_id` -> `orders.restaurant_id` |
| `order_item_options` | `order_item_id` -> `order_items` -> ... |

### Query Patterns

Direct scoping:
```sql
SELECT * FROM orders WHERE restaurant_id = $1 AND deleted_at IS NULL;
```

Indirect scoping (JOIN required):
```sql
SELECT mi.* FROM menu_items mi
JOIN menu_categories mc ON mi.category_id = mc.id
WHERE mc.restaurant_id = $1 AND mi.deleted_at IS NULL;
```

---

## Known Risks and Weaknesses

### 1. Missing WHERE Clause

The single biggest risk. If a developer writes a query without `restaurant_id` filtering, data from all tenants is returned.

**Example of a dangerous bug:**
```go
// BUG: Missing restaurant_id filter - returns ALL orders
func (r *OrderRepo) ListAll(ctx context.Context) ([]*Order, error) {
    query := `SELECT * FROM orders WHERE deleted_at IS NULL`
    return r.db.Select(&orders, query)
}
```

**Mitigation:** PostgreSQL Row-Level Security (see Hardening section below).

### 2. Noisy Neighbor

One restaurant with thousands of orders can slow down queries for all restaurants. A single complex report query can lock tables affecting everyone.

**Mitigation:** Query timeouts, read replicas for reporting, per-tenant rate limiting.

### 3. No Per-Tenant Backup/Restore

Cannot restore data for a single restaurant without restoring the entire database.

**Mitigation:** Soft deletes (already implemented with `deleted_at`), audit logging, point-in-time recovery.

### 4. Data Residency

All tenant data lives in a single database in a single region. Cannot guarantee EU data stays in EU.

**Mitigation:** Regional deployments with tenant routing (requires significant refactoring).

---

## Hardening Recommendations

### Priority 1: PostgreSQL Row-Level Security (RLS)

RLS acts as a database-level safety net. Even if application code forgets the `WHERE restaurant_id` clause, PostgreSQL will filter rows automatically.

**Implementation:**

Step 1: Create a non-superuser role for the application:
```sql
-- Superusers bypass RLS, so the app must connect as a regular role
CREATE ROLE coffee_app LOGIN PASSWORD 'app_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO coffee_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO coffee_app;
```

Step 2: Enable RLS on all tenant-scoped tables:
```sql
-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplies ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_hours ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY tenant_isolation_orders ON orders
    USING (restaurant_id = current_setting('app.current_tenant')::uuid);

CREATE POLICY tenant_isolation_tables ON tables
    USING (restaurant_id = current_setting('app.current_tenant')::uuid);

-- Repeat for all tenant-scoped tables...
```

Step 3: Set the tenant context per request in Go:
```go
func (r *BaseRepository) SetTenantContext(ctx context.Context, tx *sqlx.Tx, restaurantID uuid.UUID) error {
    _, err := tx.ExecContext(ctx,
        "SET LOCAL app.current_tenant = $1", restaurantID.String())
    return err
}
```

Step 4: Wrap every transactional operation:
```go
func (r *OrderRepository) List(ctx context.Context, restaurantID uuid.UUID) ([]*Order, error) {
    tx, err := r.db.BeginTxx(ctx, nil)
    if err != nil {
        return nil, err
    }
    defer tx.Rollback()

    if err := r.SetTenantContext(ctx, tx, restaurantID); err != nil {
        return nil, err
    }

    var orders []*Order
    // Even without WHERE restaurant_id = $1, RLS ensures only
    // this tenant's rows are visible
    err = tx.SelectContext(ctx, &orders,
        `SELECT * FROM orders WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    if err != nil {
        return nil, err
    }

    return orders, tx.Commit()
}
```

**Important Notes:**
- The application database user must NOT be a superuser (superusers bypass RLS)
- `SET LOCAL` scopes the setting to the current transaction only
- RLS adds a small performance overhead (~2-5%) but is worth the safety

### Priority 2: Composite Indexes

Ensure all frequent query patterns have proper indexes:

```sql
-- Orders: commonly filtered by restaurant + status
CREATE INDEX idx_orders_restaurant_status ON orders (restaurant_id, status);
CREATE INDEX idx_orders_restaurant_created ON orders (restaurant_id, created_at DESC);

-- Tables: commonly filtered by restaurant + status
CREATE INDEX idx_tables_restaurant_status ON tables (restaurant_id, status);

-- Menu categories: filtered by restaurant
CREATE INDEX idx_menu_categories_restaurant ON menu_categories (restaurant_id);

-- Stock movements: filtered by restaurant + type + date
CREATE INDEX idx_stock_movements_restaurant_type ON stock_movements (restaurant_id, movement_type);
CREATE INDEX idx_stock_movements_restaurant_date ON stock_movements (restaurant_id, created_at DESC);

-- Table sessions: filtered by restaurant + active status
CREATE INDEX idx_table_sessions_restaurant_active ON table_sessions (restaurant_id, ended_at)
    WHERE ended_at IS NULL;
```

### Priority 3: Connection Pooling with PgBouncer

As tenant count grows, direct connections exhaust PostgreSQL limits (default 100).

```ini
# pgbouncer.ini
[databases]
coffee_shop_erp = host=localhost port=5432 dbname=coffee_shop_erp

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = md5
pool_mode = transaction       # Required for SET LOCAL to work with RLS
max_client_conn = 1000        # Accept up to 1000 app connections
default_pool_size = 25        # Maintain 25 actual DB connections
reserve_pool_size = 5         # Extra connections for burst
reserve_pool_timeout = 3      # Seconds before using reserve
server_idle_timeout = 300     # Close idle server connections after 5min
```

**Important:** Use `pool_mode = transaction` (not `session`) so that `SET LOCAL app.current_tenant` is properly scoped per transaction and doesn't leak between pooled connections.

### Priority 4: Per-Tenant Rate Limiting

Prevent one tenant from consuming disproportionate resources:

```go
// In middleware
func TenantRateLimiter(limiter *redis.Client) gin.HandlerFunc {
    return func(c *gin.Context) {
        restaurantID := c.GetString("restaurant_id")
        key := fmt.Sprintf("rate:%s:%d", restaurantID, time.Now().Unix()/60)

        count, _ := limiter.Incr(c, key).Result()
        limiter.Expire(c, key, 2*time.Minute)

        limit := getTenantRateLimit(c) // Based on subscription tier
        if count > limit {
            c.AbortWithStatusJSON(429, gin.H{"error": "rate limit exceeded"})
            return
        }
        c.Next()
    }
}
```

Rate limits by subscription tier:

| Tier | Requests/min | Concurrent WebSockets |
|------|-------------|----------------------|
| FREE | 60 | 2 |
| BASIC | 300 | 10 |
| PRO | 1,000 | 30 |
| ENTERPRISE | 5,000 | 100 |

### Priority 5: Query Timeouts

Prevent long-running queries from blocking the database:

```go
// Set per-query timeout
ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
defer cancel()

rows, err := db.QueryContext(ctx, query, args...)
```

PostgreSQL-level safety net:
```sql
-- Kill queries running longer than 30 seconds
ALTER ROLE coffee_app SET statement_timeout = '30s';

-- Kill idle-in-transaction connections after 5 minutes
ALTER ROLE coffee_app SET idle_in_transaction_session_timeout = '300s';
```

### Priority 6: Monitoring

Track per-tenant metrics to spot problems early:

```sql
-- Slow queries by tenant (requires pg_stat_statements)
SELECT
    regexp_replace(query, '\$\d+', '?', 'g') as normalized_query,
    calls,
    mean_exec_time,
    total_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;
```

Application-level metrics to export (to Prometheus/Grafana):

| Metric | Type | Labels |
|--------|------|--------|
| `http_requests_total` | Counter | `restaurant_id`, `method`, `path`, `status` |
| `http_request_duration_seconds` | Histogram | `restaurant_id`, `method`, `path` |
| `db_query_duration_seconds` | Histogram | `restaurant_id`, `query_type` |
| `active_websocket_connections` | Gauge | `restaurant_id` |
| `orders_created_total` | Counter | `restaurant_id` |

---

## When This Approach Breaks Down

Consider migrating to a different strategy when:

| Signal | Threshold | Action |
|--------|-----------|--------|
| Total row count per table | > 100M rows | Consider sharding or schema-per-tenant |
| P99 query latency | > 500ms consistently | Investigate noisy neighbor, add read replicas |
| Tenant count | > 5,000 | Consider shard groups |
| Enterprise client demand | Contractual isolation | Offer DB-per-tenant for that tier |
| Data residency requirement | Legal mandate | Regional deployments needed |
| Backup/restore request | Per-tenant restore needed | Schema-per-tenant enables this |

See [06-DECISION-MATRIX.md](./06-DECISION-MATRIX.md) for migration decision criteria.
