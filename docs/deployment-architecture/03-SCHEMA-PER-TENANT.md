# Schema-per-Tenant Architecture

## Overview

In this approach, each restaurant tenant gets its own PostgreSQL schema within the same database. Shared platform data (admin users, subscription plans, restaurants registry) lives in the `public` schema, while tenant-specific data (orders, menu, tables, inventory) lives in per-tenant schemas.

---

## Database Layout

```
coffee_shop_erp (database)
│
├── public (schema)                    ← Shared platform data
│   ├── restaurants                    ← Tenant registry
│   ├── users                         ← All users (cross-tenant)
│   ├── admin_users                   ← Super admin accounts
│   ├── subscription_plans            ← Plan definitions
│   ├── subscriptions                 ← Tenant subscriptions
│   ├── audit_logs                    ← Admin audit trail
│   ├── impersonation_tokens          ← Support access
│   └── signup_attempts               ← Rate limiting
│
├── tenant_<restaurant_id> (schema)    ← Restaurant A
│   ├── orders
│   ├── order_items
│   ├── order_item_options
│   ├── menu_categories
│   ├── menu_items
│   ├── menu_item_variants
│   ├── menu_item_options
│   ├── menu_item_ingredients
│   ├── option_ingredients
│   ├── tables
│   ├── table_sessions
│   ├── ingredients
│   ├── supplies
│   ├── stock_movements
│   ├── restaurant_settings
│   ├── restaurant_staff
│   └── business_hours
│
├── tenant_<restaurant_id_2> (schema)  ← Restaurant B
│   ├── orders
│   ├── ...
│   └── business_hours
│
└── ... (more tenant schemas)
```

---

## Implementation Details

### Tenant Provisioning

When a new restaurant is created:

```go
func (uc *RestaurantUseCase) Create(ctx context.Context, input CreateRestaurantInput) (*Restaurant, error) {
    tx, err := uc.db.BeginTxx(ctx, nil)
    if err != nil {
        return nil, err
    }
    defer tx.Rollback()

    // 1. Insert restaurant record in public schema
    restaurant, err := uc.restaurantRepo.Create(ctx, tx, input)
    if err != nil {
        return nil, err
    }

    // 2. Create tenant schema
    schemaName := fmt.Sprintf("tenant_%s", strings.ReplaceAll(restaurant.ID.String(), "-", "_"))
    if _, err := tx.ExecContext(ctx,
        fmt.Sprintf("CREATE SCHEMA IF NOT EXISTS %s", pq.QuoteIdentifier(schemaName))); err != nil {
        return nil, fmt.Errorf("create schema: %w", err)
    }

    // 3. Run tenant table migrations within schema
    if err := uc.migrator.RunTenantMigrations(ctx, tx, schemaName); err != nil {
        return nil, fmt.Errorf("tenant migrations: %w", err)
    }

    // 4. Seed default data (e.g., default settings)
    if err := uc.seeder.SeedTenantDefaults(ctx, tx, schemaName); err != nil {
        return nil, fmt.Errorf("seed defaults: %w", err)
    }

    return restaurant, tx.Commit()
}
```

### Connection Routing

Set the `search_path` per request so queries automatically target the correct schema:

```go
func SchemaPerTenantMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        restaurantID := c.GetString("restaurant_id")
        schemaName := fmt.Sprintf("tenant_%s", strings.ReplaceAll(restaurantID, "-", "_"))

        // Store schema name in context for repository layer
        c.Set("tenant_schema", schemaName)
        c.Next()
    }
}
```

In the repository layer:
```go
func (r *OrderRepository) List(ctx context.Context, schema string) ([]*Order, error) {
    tx, err := r.db.BeginTxx(ctx, nil)
    if err != nil {
        return nil, err
    }
    defer tx.Rollback()

    // Set search_path to tenant schema + public (for shared tables)
    _, err = tx.ExecContext(ctx,
        fmt.Sprintf("SET LOCAL search_path TO %s, public",
            pq.QuoteIdentifier(schema)))
    if err != nil {
        return nil, err
    }

    var orders []*Order
    // No restaurant_id needed - schema isolation handles it
    err = tx.SelectContext(ctx, &orders,
        `SELECT * FROM orders WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    if err != nil {
        return nil, err
    }

    return orders, tx.Commit()
}
```

### Migration Strategy

Migrations must run once per tenant schema:

```go
type TenantMigrator struct {
    migrations []Migration
}

func (m *TenantMigrator) MigrateAll(ctx context.Context, db *sqlx.DB) error {
    // Get all tenant schemas
    var schemas []string
    err := db.SelectContext(ctx, &schemas,
        `SELECT schema_name FROM information_schema.schemata
         WHERE schema_name LIKE 'tenant_%'`)
    if err != nil {
        return err
    }

    // Run migrations for each schema
    for _, schema := range schemas {
        log.Printf("Migrating schema: %s", schema)

        tx, err := db.BeginTxx(ctx, nil)
        if err != nil {
            return fmt.Errorf("schema %s: begin tx: %w", schema, err)
        }

        _, err = tx.ExecContext(ctx,
            fmt.Sprintf("SET LOCAL search_path TO %s", pq.QuoteIdentifier(schema)))
        if err != nil {
            tx.Rollback()
            return fmt.Errorf("schema %s: set path: %w", schema, err)
        }

        for _, migration := range m.migrations {
            if err := migration.Up(ctx, tx); err != nil {
                tx.Rollback()
                return fmt.Errorf("schema %s, migration %s: %w",
                    schema, migration.Name, err)
            }
        }

        if err := tx.Commit(); err != nil {
            return fmt.Errorf("schema %s: commit: %w", schema, err)
        }
    }

    return nil
}
```

**Migration version tracking** per schema:
```sql
-- Each tenant schema has its own migration_versions table
CREATE TABLE migration_versions (
    version    INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Connection Pooling with PgBouncer

Schema-per-tenant requires `transaction` mode pooling:

```ini
[pgbouncer]
pool_mode = transaction    # MUST use transaction mode
                          # SET LOCAL search_path is scoped to transaction
                          # Session mode would leak search_path between tenants
```

**Warning:** In `transaction` mode, prepared statements don't work across transactions. Use `query` mode if you rely heavily on prepared statements (at the cost of more connections).

---

## Tenant Lifecycle

### Creating a Tenant
1. Insert record in `public.restaurants`
2. Create schema `tenant_<id>`
3. Run all tenant migrations
4. Seed default data (settings, initial categories)

### Suspending a Tenant
1. Update `public.restaurants.status = 'SUSPENDED'`
2. Optionally revoke schema privileges: `REVOKE ALL ON SCHEMA tenant_<id> FROM coffee_app`
3. Middleware checks status and rejects requests for suspended tenants

### Deleting a Tenant
1. Export tenant data for compliance (if required)
2. `DROP SCHEMA tenant_<id> CASCADE` (irreversible)
3. Delete from `public.restaurants`
4. Archive audit logs

### Backing Up a Single Tenant
```bash
# Dump only one tenant's schema
pg_dump -U coffee_admin -d coffee_shop_erp \
    -n tenant_abc123 \
    -F c -f tenant_abc123_backup.dump

# Restore a single tenant (into same or different DB)
pg_restore -U coffee_admin -d coffee_shop_erp \
    --clean --if-exists \
    tenant_abc123_backup.dump
```

---

## Schema Changes Required from Current Architecture

### Tables That Move to Tenant Schema
- `orders`, `order_items`, `order_item_options`
- `menu_categories`, `menu_items`, `menu_item_variants`, `menu_item_options`
- `menu_item_ingredients`, `option_ingredients`
- `tables`, `table_sessions`
- `ingredients`, `supplies`, `stock_movements`
- `restaurant_settings`, `restaurant_staff`, `business_hours`

### Tables That Stay in Public Schema
- `restaurants` (tenant registry)
- `users` (shared user accounts)
- `admin_users`, `audit_logs`
- `subscription_plans`, `subscriptions`
- `impersonation_tokens`, `signup_attempts`

### Column Changes
- All tables in tenant schemas **drop** the `restaurant_id` column (not needed)
- Foreign keys referencing `public.users` need explicit schema qualification
- Indexes on `restaurant_id` are no longer needed in tenant schemas

### Code Changes
- Remove `restaurant_id` from all tenant-scoped queries
- Add `SET LOCAL search_path` to all repository methods
- Update middleware to resolve schema name
- Update migration runner to iterate schemas
- Update seed scripts per schema

---

## Performance Considerations

### PostgreSQL Catalog Impact

Each schema with 15 tables adds ~15 entries to `pg_class`, ~100+ entries to `pg_attribute`, etc. At scale:

| Tenant Count | `pg_class` Rows | Impact |
|-------------|-----------------|--------|
| 100 | ~1,500 | Negligible |
| 500 | ~7,500 | Slight DDL slowdown |
| 1,000 | ~15,000 | Noticeable `pg_dump` slowdown |
| 5,000 | ~75,000 | Significant catalog bloat, consider alternatives |

### Query Performance

- Queries within a schema perform identically to shared-table queries
- No additional index overhead per query
- `ANALYZE` and `VACUUM` must run per schema (or auto-vacuum handles it)

### Connection Count

Schema-per-tenant does NOT require more connections (unlike DB-per-tenant):
- One connection pool serves all schemas
- `SET LOCAL search_path` switches context per transaction

---

## Operational Runbook

### Health Check
```sql
-- Count tables per tenant schema (should all be equal)
SELECT schemaname, count(*) as table_count
FROM pg_tables
WHERE schemaname LIKE 'tenant_%'
GROUP BY schemaname
ORDER BY table_count;
```

### Find Schemas Missing Migrations
```sql
-- Compare migration versions across schemas
SELECT
    t.schemaname,
    (SELECT max(version) FROM pg_catalog.pg_tables
     WHERE schemaname = t.schemaname) as max_version
FROM (
    SELECT DISTINCT schemaname
    FROM pg_tables
    WHERE schemaname LIKE 'tenant_%'
) t;
```

### Schema Size
```sql
-- Size per tenant
SELECT
    schema_name,
    pg_size_pretty(sum(pg_total_relation_size(quote_ident(schema_name) || '.' || quote_ident(table_name)))) as total_size
FROM information_schema.tables
WHERE table_schema LIKE 'tenant_%'
GROUP BY schema_name
ORDER BY sum(pg_total_relation_size(quote_ident(schema_name) || '.' || quote_ident(table_name))) DESC;
```

---

## Pros and Cons Summary

**Choose this approach when:**
- You need per-tenant backup/restore
- You have 50-500 tenants
- Regulated industry requires logical data separation
- You want stronger isolation without the cost of DB-per-tenant

**Avoid this approach when:**
- You expect 5,000+ tenants (catalog bloat)
- Your tenants are small and numerous (overkill)
- Your team lacks experience with PostgreSQL schema management
- Cross-tenant reporting is a primary use case
