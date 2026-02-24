# Database-per-Tenant Architecture

## Overview

Each restaurant tenant gets a completely separate PostgreSQL database. A routing layer in the application maps incoming requests to the correct database connection. This provides the highest level of data isolation but comes with significant operational complexity.

---

## High-Level Architecture

```
                         ┌──────────────────┐
                         │   Load Balancer   │
                         └────────┬─────────┘
                                  │
                    ┌─────────────┼─────────────┐
                    │             │             │
              ┌─────▼────┐ ┌─────▼────┐ ┌─────▼────┐
              │ Backend  │ │ Backend  │ │ Backend  │
              │  Pod 1   │ │  Pod 2   │ │  Pod 3   │
              └─────┬────┘ └─────┬────┘ └─────┬────┘
                    │            │            │
                    └────────────┼────────────┘
                                 │
                    ┌────────────▼────────────┐
                    │     Tenant Router       │
                    │  (resolves tenant →     │
                    │   DB connection)        │
                    └────────────┬────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
     ┌────────▼────────┐ ┌──────▼──────┐ ┌────────▼────────┐
     │   PgBouncer A   │ │ PgBouncer B │ │   PgBouncer C   │
     └────────┬────────┘ └──────┬──────┘ └────────┬────────┘
              │                  │                  │
     ┌────────▼────────┐ ┌──────▼──────┐ ┌────────▼────────┐
     │   Platform DB   │ │ Tenant DB 1 │ │ Tenant DB 2     │
     │  (shared data)  │ │ (rest. AAA) │ │ (rest. BBB)     │
     │                 │ │             │ │                  │
     │  restaurants    │ │  orders     │ │  orders          │
     │  users          │ │  menu_*    │ │  menu_*          │
     │  admin_users    │ │  tables    │ │  tables          │
     │  subscriptions  │ │  inventory │ │  inventory       │
     │  audit_logs     │ │  settings  │ │  settings        │
     └─────────────────┘ └────────────┘ └──────────────────┘
```

---

## Implementation Details

### Tenant Registry (Platform Database)

The platform database stores a mapping of tenants to their database connections:

```sql
-- In platform database
CREATE TABLE tenant_databases (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id   UUID NOT NULL REFERENCES restaurants(id),
    db_host         TEXT NOT NULL,
    db_port         INTEGER NOT NULL DEFAULT 5432,
    db_name         TEXT NOT NULL,
    db_user         TEXT NOT NULL,
    db_password_enc TEXT NOT NULL,          -- Encrypted with KMS
    region          TEXT NOT NULL DEFAULT 'us-east-1',
    shard_group     TEXT,                   -- Optional grouping
    status          TEXT NOT NULL DEFAULT 'active',
    max_connections  INTEGER DEFAULT 20,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(restaurant_id)
);

CREATE INDEX idx_tenant_databases_restaurant ON tenant_databases(restaurant_id);
CREATE INDEX idx_tenant_databases_region ON tenant_databases(region);
```

### Tenant Router (Go Implementation)

```go
type TenantRouter struct {
    platformDB   *sqlx.DB
    pools        map[string]*sqlx.DB  // restaurant_id -> connection pool
    poolsMu      sync.RWMutex
    cache        *redis.Client        // Cache tenant -> DB mapping
}

// GetConnection returns the database connection for a specific tenant
func (tr *TenantRouter) GetConnection(ctx context.Context, restaurantID string) (*sqlx.DB, error) {
    // 1. Check in-memory pool cache
    tr.poolsMu.RLock()
    if pool, ok := tr.pools[restaurantID]; ok {
        tr.poolsMu.RUnlock()
        return pool, nil
    }
    tr.poolsMu.RUnlock()

    // 2. Check Redis cache for connection details
    cacheKey := fmt.Sprintf("tenant_db:%s", restaurantID)
    cached, err := tr.cache.Get(ctx, cacheKey).Result()
    if err == nil {
        var config TenantDBConfig
        json.Unmarshal([]byte(cached), &config)
        return tr.getOrCreatePool(restaurantID, config)
    }

    // 3. Look up in platform database
    var config TenantDBConfig
    err = tr.platformDB.GetContext(ctx, &config,
        `SELECT db_host, db_port, db_name, db_user, db_password_enc
         FROM tenant_databases
         WHERE restaurant_id = $1 AND status = 'active'`,
        restaurantID)
    if err != nil {
        return nil, fmt.Errorf("tenant DB not found: %w", err)
    }

    // Decrypt password
    config.DBPassword, err = tr.decryptPassword(config.DBPasswordEnc)
    if err != nil {
        return nil, fmt.Errorf("decrypt password: %w", err)
    }

    // Cache in Redis (5 minute TTL)
    configJSON, _ := json.Marshal(config)
    tr.cache.Set(ctx, cacheKey, configJSON, 5*time.Minute)

    return tr.getOrCreatePool(restaurantID, config)
}

func (tr *TenantRouter) getOrCreatePool(restaurantID string, config TenantDBConfig) (*sqlx.DB, error) {
    tr.poolsMu.Lock()
    defer tr.poolsMu.Unlock()

    // Double-check after acquiring write lock
    if pool, ok := tr.pools[restaurantID]; ok {
        return pool, nil
    }

    dsn := fmt.Sprintf("host=%s port=%d dbname=%s user=%s password=%s sslmode=require",
        config.DBHost, config.DBPort, config.DBName, config.DBUser, config.DBPassword)

    pool, err := sqlx.Open("postgres", dsn)
    if err != nil {
        return nil, err
    }

    pool.SetMaxOpenConns(config.MaxConnections)
    pool.SetMaxIdleConns(config.MaxConnections / 2)
    pool.SetConnMaxLifetime(30 * time.Minute)

    tr.pools[restaurantID] = pool
    return pool, nil
}

// CloseAll closes all tenant connection pools (for graceful shutdown)
func (tr *TenantRouter) CloseAll() {
    tr.poolsMu.Lock()
    defer tr.poolsMu.Unlock()

    for id, pool := range tr.pools {
        pool.Close()
        delete(tr.pools, id)
    }
}
```

### Middleware Integration

```go
func DBPerTenantMiddleware(router *TenantRouter) gin.HandlerFunc {
    return func(c *gin.Context) {
        restaurantID := c.GetString("restaurant_id")

        db, err := router.GetConnection(c.Request.Context(), restaurantID)
        if err != nil {
            c.AbortWithStatusJSON(500, gin.H{"error": "database unavailable"})
            return
        }

        // Set tenant DB in context for use cases and repositories
        c.Set("tenant_db", db)
        c.Next()
    }
}
```

### Repository Changes

Repositories must accept the database connection rather than using a global one:

```go
type OrderRepository struct {
    // No longer holds a single *sqlx.DB
}

func (r *OrderRepository) List(ctx context.Context, db *sqlx.DB) ([]*Order, error) {
    // db is the tenant-specific connection
    var orders []*Order
    err := db.SelectContext(ctx, &orders,
        `SELECT * FROM orders WHERE deleted_at IS NULL ORDER BY created_at DESC`)
    return orders, err
}
```

---

## Tenant Provisioning

### Automated Database Creation

```go
func (p *TenantProvisioner) ProvisionDatabase(ctx context.Context, restaurant *Restaurant) error {
    dbName := fmt.Sprintf("tenant_%s", strings.ReplaceAll(restaurant.ID.String(), "-", "_"))
    dbUser := fmt.Sprintf("tenant_%s_user", restaurant.ID.String()[:8])
    dbPassword := generateSecurePassword()

    // 1. Create database on target server
    adminConn := p.getAdminConnection(restaurant.Region)

    _, err := adminConn.ExecContext(ctx,
        fmt.Sprintf("CREATE DATABASE %s", pq.QuoteIdentifier(dbName)))
    if err != nil {
        return fmt.Errorf("create database: %w", err)
    }

    // 2. Create dedicated user
    _, err = adminConn.ExecContext(ctx,
        fmt.Sprintf("CREATE ROLE %s LOGIN PASSWORD %s",
            pq.QuoteIdentifier(dbUser),
            pq.QuoteLiteral(dbPassword)))
    if err != nil {
        return fmt.Errorf("create role: %w", err)
    }

    // 3. Grant privileges
    _, err = adminConn.ExecContext(ctx,
        fmt.Sprintf("GRANT ALL PRIVILEGES ON DATABASE %s TO %s",
            pq.QuoteIdentifier(dbName),
            pq.QuoteIdentifier(dbUser)))
    if err != nil {
        return fmt.Errorf("grant privileges: %w", err)
    }

    // 4. Connect to new database and run migrations
    tenantDSN := fmt.Sprintf("host=%s port=%d dbname=%s user=%s password=%s sslmode=require",
        p.getHost(restaurant.Region), 5432, dbName, dbUser, dbPassword)

    tenantConn, err := sqlx.Open("postgres", tenantDSN)
    if err != nil {
        return fmt.Errorf("connect to tenant db: %w", err)
    }
    defer tenantConn.Close()

    if err := p.migrator.RunAll(ctx, tenantConn); err != nil {
        return fmt.Errorf("run migrations: %w", err)
    }

    // 5. Seed defaults
    if err := p.seeder.SeedDefaults(ctx, tenantConn, restaurant); err != nil {
        return fmt.Errorf("seed defaults: %w", err)
    }

    // 6. Register in platform database
    encPassword, err := p.encryptPassword(dbPassword)
    if err != nil {
        return fmt.Errorf("encrypt password: %w", err)
    }

    _, err = p.platformDB.ExecContext(ctx,
        `INSERT INTO tenant_databases
            (restaurant_id, db_host, db_port, db_name, db_user, db_password_enc, region)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        restaurant.ID, p.getHost(restaurant.Region), 5432, dbName, dbUser, encPassword, restaurant.Region)

    return err
}
```

### Provisioning Time Estimates

| Step | Duration |
|------|----------|
| Create database | ~200ms |
| Create user + grants | ~100ms |
| Run 10 migrations | ~2-5s |
| Seed default data | ~500ms |
| Register in platform DB | ~50ms |
| **Total** | **~3-6 seconds** |

Compare: row-level tenant creation is instant (just an INSERT).

---

## Migration Strategy

### Rolling Migrations Across All Tenant Databases

```go
func (m *TenantMigrator) MigrateAllDatabases(ctx context.Context) error {
    // Get all active tenant databases
    var tenants []TenantDBConfig
    err := m.platformDB.SelectContext(ctx, &tenants,
        `SELECT * FROM tenant_databases WHERE status = 'active'`)
    if err != nil {
        return err
    }

    // Rate-limit migrations to avoid overwhelming infrastructure
    semaphore := make(chan struct{}, 10) // Max 10 concurrent migrations
    var wg sync.WaitGroup
    errChan := make(chan error, len(tenants))

    for _, tenant := range tenants {
        wg.Add(1)
        go func(t TenantDBConfig) {
            defer wg.Done()
            semaphore <- struct{}{}        // Acquire
            defer func() { <-semaphore }() // Release

            if err := m.migrateSingleTenant(ctx, t); err != nil {
                errChan <- fmt.Errorf("tenant %s: %w", t.RestaurantID, err)
            }
        }(tenant)
    }

    wg.Wait()
    close(errChan)

    // Collect errors
    var errs []error
    for err := range errChan {
        errs = append(errs, err)
    }

    if len(errs) > 0 {
        return fmt.Errorf("%d migrations failed: %v", len(errs), errs)
    }
    return nil
}
```

### Migration Tracking

Each tenant database has its own `schema_migrations` table:
```sql
CREATE TABLE schema_migrations (
    version     INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checksum    TEXT NOT NULL,
    duration_ms INTEGER
);
```

Platform database tracks migration state across all tenants:
```sql
-- In platform DB
CREATE TABLE tenant_migration_status (
    restaurant_id   UUID REFERENCES restaurants(id),
    version         INTEGER NOT NULL,
    status          TEXT NOT NULL, -- 'applied', 'failed', 'pending'
    error_message   TEXT,
    applied_at      TIMESTAMPTZ,
    PRIMARY KEY (restaurant_id, version)
);
```

### Handling Migration Failures

When a migration fails for some tenants:
1. Mark failed tenants in `tenant_migration_status`
2. Investigate the failure
3. Fix the migration or tenant data
4. Re-run only for failed tenants:

```go
func (m *TenantMigrator) RetryFailed(ctx context.Context, version int) error {
    var failed []TenantDBConfig
    err := m.platformDB.SelectContext(ctx, &failed,
        `SELECT td.* FROM tenant_databases td
         JOIN tenant_migration_status tms ON td.restaurant_id = tms.restaurant_id
         WHERE tms.version = $1 AND tms.status = 'failed'`, version)
    // ... retry each
}
```

---

## Data Residency and Regional Deployment

DB-per-tenant enables placing tenant data in specific geographic regions:

```
                    ┌──────────────────┐
                    │  Global Router   │
                    └────────┬─────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
     ┌────────▼──────┐ ┌────▼─────┐ ┌──────▼────────┐
     │  US-EAST-1    │ │ EU-WEST-1│ │  AP-SOUTH-1   │
     │               │ │          │ │               │
     │ Platform DB   │ │ (replica)│ │ (replica)     │
     │ Tenant DB 1   │ │ Tenant 3 │ │ Tenant 5      │
     │ Tenant DB 2   │ │ Tenant 4 │ │ Tenant 6      │
     └───────────────┘ └──────────┘ └───────────────┘
```

**Regional tenant assignment:**
```go
type Region struct {
    Name      string // "us-east-1", "eu-west-1", etc.
    DBHost    string
    Available bool
}

func (p *Provisioner) GetRegionForTenant(country string) string {
    regionMap := map[string]string{
        "US": "us-east-1",
        "CA": "us-east-1",
        "GB": "eu-west-1",
        "DE": "eu-west-1",
        "FR": "eu-west-1",
        "IN": "ap-south-1",
        "AU": "ap-southeast-2",
    }
    if region, ok := regionMap[country]; ok {
        return region
    }
    return "us-east-1" // Default
}
```

---

## Cross-Tenant Reporting

The biggest challenge with DB-per-tenant. Options:

### Option A: Data Warehouse (Recommended)

```
Tenant DB 1 ──┐
Tenant DB 2 ──┤──→ ETL Pipeline ──→ Data Warehouse ──→ Reports
Tenant DB 3 ──┤                     (BigQuery/Redshift)
   ...        │
Tenant DB N ──┘
```

- Use Change Data Capture (CDC) or scheduled ETL
- Reports query the warehouse, not tenant DBs
- Add latency (minutes to hours depending on ETL schedule)

### Option B: Foreign Data Wrappers (Small Scale)

```sql
-- In platform/reporting database
CREATE EXTENSION postgres_fdw;

CREATE SERVER tenant_1_server
    FOREIGN DATA WRAPPER postgres_fdw
    OPTIONS (host 'tenant1-host', port '5432', dbname 'tenant_1');

CREATE USER MAPPING FOR reporting_user
    SERVER tenant_1_server
    OPTIONS (user 'readonly', password 'xxx');

CREATE FOREIGN TABLE tenant_1_orders (
    id UUID, total NUMERIC, created_at TIMESTAMPTZ
) SERVER tenant_1_server OPTIONS (table_name 'orders');
```

Works for < 50 tenants. Beyond that, use Option A.

### Option C: Application-Level Aggregation

```go
func (r *ReportingService) GetPlatformRevenue(ctx context.Context) ([]TenantRevenue, error) {
    tenants, _ := r.getAllTenants(ctx)

    results := make(chan TenantRevenue, len(tenants))
    sem := make(chan struct{}, 20) // Max 20 concurrent queries

    for _, t := range tenants {
        go func(tenant TenantDBConfig) {
            sem <- struct{}{}
            defer func() { <-sem }()

            db, _ := r.router.GetConnection(ctx, tenant.RestaurantID)
            var revenue float64
            db.GetContext(ctx, &revenue,
                `SELECT COALESCE(SUM(total), 0) FROM orders
                 WHERE created_at >= NOW() - INTERVAL '30 days'
                 AND status IN ('completed', 'served')`)

            results <- TenantRevenue{
                RestaurantID: tenant.RestaurantID,
                Revenue:      revenue,
            }
        }(t)
    }
    // ... collect results
}
```

---

## Connection Pool Management

### The Problem

Each tenant database needs its own connection pool. With 500 tenants and 10 connections each, that's 5,000 connections to manage.

### Solution: Lazy Pool Creation + LRU Eviction

```go
type PoolManager struct {
    pools     *lru.Cache       // LRU cache of connection pools
    maxPools  int              // Max simultaneous pools
    mu        sync.RWMutex
}

func NewPoolManager(maxPools int) *PoolManager {
    cache, _ := lru.NewWithEvict(maxPools, func(key, value interface{}) {
        // Close pool when evicted from LRU
        if pool, ok := value.(*sqlx.DB); ok {
            pool.Close()
        }
    })

    return &PoolManager{
        pools:    cache,
        maxPools: maxPools,
    }
}
```

### Connection Budget

| Tenant Count | Connections per Tenant | Total Connections | PgBouncer Instances |
|-------------|----------------------|-------------------|---------------------|
| 10 | 20 | 200 | 1 |
| 50 | 10 | 500 | 2 |
| 100 | 5 | 500 | 2 |
| 500 | 3 | 1,500 | 5 |
| 1,000 | 2 | 2,000 | 8 |

---

## Operational Runbook

### Health Check Across All Tenant DBs
```go
func (h *HealthChecker) CheckAllTenants(ctx context.Context) []TenantHealth {
    tenants, _ := h.getAllTenants(ctx)
    results := make([]TenantHealth, 0, len(tenants))

    for _, t := range tenants {
        health := TenantHealth{RestaurantID: t.RestaurantID}

        db, err := h.router.GetConnection(ctx, t.RestaurantID)
        if err != nil {
            health.Status = "unreachable"
            health.Error = err.Error()
        } else if err := db.PingContext(ctx); err != nil {
            health.Status = "unhealthy"
            health.Error = err.Error()
        } else {
            health.Status = "healthy"
        }

        results = append(results, health)
    }
    return results
}
```

### Backup Strategy
```bash
#!/bin/bash
# backup_all_tenants.sh

# Get all active tenant databases
TENANTS=$(psql -h platform-host -U admin -d platform \
    -t -A -c "SELECT db_name FROM tenant_databases WHERE status = 'active'")

for DB in $TENANTS; do
    echo "Backing up $DB..."
    pg_dump -h "$DB_HOST" -U backup_user -d "$DB" \
        -F c --compress=9 \
        -f "/backups/$(date +%Y%m%d)/${DB}.dump" &

    # Limit parallel backups
    [ $(jobs -r | wc -l) -ge 5 ] && wait -n
done

wait
echo "All backups complete"
```

### Tenant DB Size Monitoring
```sql
-- Run against each tenant DB
SELECT
    pg_database.datname AS database_name,
    pg_size_pretty(pg_database_size(pg_database.datname)) AS size
FROM pg_database
WHERE datname LIKE 'tenant_%'
ORDER BY pg_database_size(pg_database.datname) DESC;
```

---

## Cost Analysis

### Infrastructure Cost per Tenant (Cloud SQL / RDS)

| Component | Per Tenant | 100 Tenants | 500 Tenants |
|-----------|-----------|-------------|-------------|
| DB Instance (shared) | $0 (shared) | $200/mo (2 instances) | $1,000/mo (10 instances) |
| Storage (10GB avg) | $1.70/mo | $170/mo | $850/mo |
| Backups (7 days) | $0.50/mo | $50/mo | $250/mo |
| Connection Pooler | Shared | $50/mo | $200/mo |
| **Total** | **~$5/mo** | **~$470/mo** | **~$2,300/mo** |

Compare with shared DB: ~$100/mo total for 500 tenants.

### When It's Worth It

DB-per-tenant makes economic sense when:
- Revenue per tenant > $50/month (to justify the infrastructure cost)
- Contractual SLAs require dedicated resources
- Data residency regulations apply (GDPR, HIPAA)
- Tenant requires dedicated performance guarantees

---

## Pros and Cons Summary

**Choose this approach when:**
- Enterprise clients demand contractual data isolation
- Data residency compliance is legally required
- Tenants have vastly different data volumes
- Per-tenant scaling and performance SLAs are needed
- You have a mature DevOps team and tooling

**Avoid this approach when:**
- You have many small tenants (cost prohibitive)
- Your team is small and cannot manage N databases
- Cross-tenant reporting is critical to the business
- You're in early stages and iterating quickly
- Tenants have similar, small data volumes
