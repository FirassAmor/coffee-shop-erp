# Decision Matrix: When to Migrate Between Approaches

This document provides criteria for deciding when to upgrade your multi-tenancy strategy and how to execute the migration.

---

## Decision Flowchart

```
START: You're on Shared DB + Row-Level (Current)
  │
  ├─── Tenant count < 5,000?
  │     ├── YES ──┐
  │     └── NO ───┤──→ Consider Shard Groups
  │               │
  ├─── Enterprise client demands isolation?
  │     ├── YES ──┤──→ DB-per-Tenant for that client only (Hybrid)
  │     └── NO ───┤
  │               │
  ├─── Data residency required by law?
  │     ├── YES ──┤──→ DB-per-Tenant with regional placement
  │     └── NO ───┤
  │               │
  ├─── Per-tenant backup/restore needed?
  │     ├── YES ──┤──→ Schema-per-Tenant
  │     └── NO ───┤
  │               │
  ├─── Noisy neighbor is a real problem?
  │     ├── YES ──┤──→ Add Read Replicas + Rate Limiting first
  │     │         │    Still a problem? → Schema-per-Tenant
  │     └── NO ───┤
  │               │
  └─── All NO? ───┤──→ Stay on Shared DB + Row-Level
                  │    Add RLS + Composite Indexes + PgBouncer
                  │
                  └──→ DONE
```

---

## Trigger Thresholds

### When to ADD Hardening to Current Approach

These are improvements to your current shared-DB setup that don't require architectural change:

| Trigger | Threshold | Action |
|---------|-----------|--------|
| Security concern | Any | Implement PostgreSQL RLS |
| Query latency increasing | P95 > 200ms | Add composite indexes |
| Connection errors | Pool exhausted | Add PgBouncer |
| One tenant slowing others | Observed | Per-tenant rate limiting |
| Reporting queries slow | > 5s | Add read replica |
| Table row count | > 10M rows | Partition large tables |

### When to MIGRATE to Schema-per-Tenant

| Trigger | Threshold | Justification |
|---------|-----------|---------------|
| Per-tenant backup requests | Any paying client | Schema enables `pg_dump -n` |
| Compliance audit | Auditor flags shared tables | Logical separation satisfies most audits |
| Tenant count | 100-1,000 tenants | Still manageable schema count |
| Data size variance | 10x between largest/smallest | Schemas allow independent vacuum/analyze |
| Development velocity | Frequent `restaurant_id` bugs | Schema isolation eliminates this class of bugs |

### When to MIGRATE to Database-per-Tenant

| Trigger | Threshold | Justification |
|---------|-----------|---------------|
| Contractual isolation | Enterprise contract requires it | Legal obligation |
| Data residency law | GDPR, HIPAA, etc. | Must place data in specific region |
| Per-tenant SLA | 99.99% uptime per client | Dedicated resources needed |
| Revenue per tenant | > $500/month | Justifies infrastructure cost |
| Tenant data volume | > 100GB per tenant | Needs dedicated storage/performance |
| Performance isolation | Mission-critical workloads | Zero noisy-neighbor risk |

---

## Migration Paths

### Path 1: Shared DB → Schema-per-Tenant

**Estimated Effort:** 2-4 weeks for a team of 2
**Risk:** Medium
**Downtime:** Minutes (with careful planning)

#### Step-by-Step Migration

**Phase 1: Preparation (Week 1)**

1. Create migration tooling:
   ```go
   // Tool: create_tenant_schema
   // For each restaurant, create schema and copy tables
   func MigrateTenantToSchema(restaurantID uuid.UUID) error {
       schemaName := tenantSchemaName(restaurantID)

       // Create schema
       exec("CREATE SCHEMA IF NOT EXISTS " + schemaName)

       // Create tables in schema (from current migrations)
       runTenantMigrations(schemaName)

       // Copy data from shared tables to tenant schema
       exec(fmt.Sprintf(`
           INSERT INTO %s.orders
           SELECT * FROM public.orders WHERE restaurant_id = $1
       `, schemaName), restaurantID)

       // Repeat for all tenant tables...
       return nil
   }
   ```

2. Update repository layer to support both modes:
   ```go
   type OrderRepository struct {
       db         *sqlx.DB
       multiTenant bool  // Feature flag
   }

   func (r *OrderRepository) List(ctx context.Context, restaurantID uuid.UUID) ([]*Order, error) {
       if r.multiTenant {
           return r.listFromSchema(ctx, restaurantID)
       }
       return r.listFromSharedTable(ctx, restaurantID)
   }
   ```

**Phase 2: Dual-Write (Week 2)**

3. Enable dual-write: writes go to both shared tables and tenant schemas
4. Verify data consistency between shared tables and schemas
5. Monitor for discrepancies

**Phase 3: Cutover (Week 3)**

6. Switch reads to schema-per-tenant (feature flag)
7. Monitor for errors
8. If stable, disable dual-write and drop `restaurant_id` from schema tables
9. Keep shared tables as backup for 1 week

**Phase 4: Cleanup (Week 4)**

10. Remove shared tenant data from public tables
11. Remove feature flags and old code paths
12. Update documentation

#### Rollback Plan

At any phase, revert feature flag to use shared tables. No data loss since dual-write kept both in sync.

---

### Path 2: Shared DB → Database-per-Tenant

**Estimated Effort:** 4-8 weeks for a team of 2-3
**Risk:** High
**Downtime:** Requires maintenance window per tenant

#### Step-by-Step Migration

**Phase 1: Infrastructure (Weeks 1-2)**

1. Build tenant provisioning system:
   - Database creation automation
   - Migration runner for individual databases
   - Connection routing layer
   - Tenant registry table in platform DB

2. Build operational tooling:
   - Health check across all tenant DBs
   - Backup/restore per tenant
   - Migration status dashboard
   - Monitoring per tenant DB

**Phase 2: Tenant Router (Week 3)**

3. Implement TenantRouter with connection pool management
4. Add middleware to resolve tenant → DB connection
5. Update all repositories to accept DB connection parameter

**Phase 3: Gradual Migration (Weeks 4-6)**

6. Migrate tenants one at a time (starting with least active):
   ```
   For each tenant:
     a. Create tenant database
     b. Run migrations
     c. Copy data from shared DB (during low-traffic window)
     d. Enable dual-write for this tenant
     e. Verify data consistency
     f. Switch reads to tenant DB
     g. Disable dual-write
     h. Mark migration complete
   ```

7. Monitor each migration for 24-48 hours before proceeding to next

**Phase 4: Cleanup (Weeks 7-8)**

8. Remove migrated tenant data from shared DB
9. Remove shared-DB code paths
10. Update CI/CD for multi-DB migrations
11. Update documentation and runbooks

#### Rollback Plan

Each tenant can be rolled back individually by switching the routing back to the shared DB. Dual-write ensures no data loss.

---

### Path 3: Schema-per-Tenant → Database-per-Tenant

**Estimated Effort:** 2-3 weeks for a team of 2
**Risk:** Medium
**Downtime:** Minutes per tenant

Simpler than Path 2 because schemas already isolate tenant data.

1. Create tenant database
2. `pg_dump -n tenant_schema | pg_restore` to new database
3. Update tenant registry to point to new database
4. Verify and switch traffic
5. Drop schema from shared database

---

## Cost Comparison at Scale

### Monthly Infrastructure Costs (Estimated)

| Tenant Count | Shared DB | Schema-per-Tenant | DB-per-Tenant |
|-------------|-----------|-------------------|---------------|
| 10 | $50 | $60 | $150 |
| 50 | $80 | $100 | $500 |
| 100 | $120 | $150 | $1,000 |
| 500 | $300 | $500 | $5,000 |
| 1,000 | $500 | $1,000 | $10,000 |
| 5,000 | $1,500 | $3,000 | $50,000 |

*Assumes managed PostgreSQL (Cloud SQL / RDS), standard storage, single region.*

### Engineering Cost (One-Time)

| Migration Path | Engineering Weeks | Estimated Cost* |
|---------------|-------------------|-----------------|
| Add RLS to current | 1 week | $5,000 |
| Shared → Schema | 2-4 weeks | $10,000-20,000 |
| Shared → DB-per-Tenant | 4-8 weeks | $20,000-40,000 |
| Schema → DB-per-Tenant | 2-3 weeks | $10,000-15,000 |

*Based on $2,500/week per engineer.*

---

## Hybrid Strategy (Recommended Long-Term)

For most SaaS platforms, a tiered approach optimizes cost vs. isolation:

```
┌─────────────────────────────────────────────────────────┐
│                    Platform                              │
│                                                         │
│  FREE / BASIC Tier                                      │
│  ┌──────────────────────────────────────────────┐       │
│  │  Shared Database + Row-Level Isolation (RLS) │       │
│  │  Tenants: 1-5,000                            │       │
│  │  Cost per tenant: ~$0.10/month               │       │
│  └──────────────────────────────────────────────┘       │
│                                                         │
│  PRO Tier                                               │
│  ┌──────────────────────────────────────────────┐       │
│  │  Schema-per-Tenant (optional upgrade)        │       │
│  │  Tenants: 50-500                             │       │
│  │  Cost per tenant: ~$1-2/month                │       │
│  └──────────────────────────────────────────────┘       │
│                                                         │
│  ENTERPRISE Tier                                        │
│  ┌──────────────────────────────────────────────┐       │
│  │  Database-per-Tenant                         │       │
│  │  Tenants: 10-100                             │       │
│  │  Cost per tenant: ~$10-50/month              │       │
│  │  + Regional placement available              │       │
│  └──────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘
```

### Implementation Order

1. **Now**: Stay on shared DB, add RLS and composite indexes
2. **100+ tenants**: Add PgBouncer, read replicas, rate limiting
3. **First enterprise client**: Build DB-per-tenant for that one client
4. **Growing mid-tier demand**: Consider schema-per-tenant for PRO
5. **Multiple enterprise clients**: Productize DB-per-tenant provisioning

---

## Decision Record Template

Use this template when making architectural decisions:

```markdown
## ADR-XXX: [Title]

**Date:** YYYY-MM-DD
**Status:** Proposed / Accepted / Deprecated
**Context:** What is the issue that we're seeing that is motivating this decision?
**Decision:** What is the change that we're proposing and/or doing?
**Consequences:** What becomes easier or more difficult to do because of this change?
**Alternatives Considered:**
  1. Option A - pros/cons
  2. Option B - pros/cons
**Metrics to Monitor:** What signals tell us if this was the right decision?
**Rollback Plan:** How do we undo this if it goes wrong?
```

---

## Summary Recommendations for Coffee Shop ERP

| Timeframe | Action | Priority |
|-----------|--------|----------|
| **Immediate** | Add PostgreSQL RLS policies | High |
| **Immediate** | Add composite indexes on `(restaurant_id, status)` etc. | High |
| **Short-term** | Add PgBouncer for connection pooling | Medium |
| **Short-term** | Add per-tenant rate limiting via Redis | Medium |
| **Medium-term** | Add read replica for reporting/dashboard queries | Medium |
| **Medium-term** | Implement tenant data export (GDPR compliance) | Medium |
| **On-demand** | DB-per-tenant for enterprise clients (when first client needs it) | Low |
| **Future** | Schema-per-tenant for PRO tier (if backup/restore becomes a selling point) | Low |

The current shared-DB architecture with proper hardening (RLS, indexes, pooling, rate limiting) will comfortably support thousands of restaurant tenants. Migrate only when business requirements demand it.
