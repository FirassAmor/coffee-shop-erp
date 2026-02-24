# Multi-Tenancy Strategies Overview

## What Is Multi-Tenancy?

Multi-tenancy is a software architecture where a single instance of an application serves multiple customers (tenants). Each tenant's data is isolated from others, but the underlying infrastructure is shared to varying degrees.

In the Coffee Shop ERP context, each **restaurant** is a tenant. The platform must ensure that Restaurant A can never see, modify, or affect Restaurant B's data.

---

## The Three Approaches

### Approach 1: Shared Database with Row-Level Isolation

All tenants share the same database, same tables. Each row is tagged with a `tenant_id` (in our case, `restaurant_id`), and every query filters by it.

```
┌─────────────────────────────────────────────┐
│              PostgreSQL Database             │
│                                             │
│  ┌─────────────────────────────────────┐    │
│  │           orders table              │    │
│  │  id │ restaurant_id │ total │ ...   │    │
│  │  1  │ rest_AAA      │ 25.00 │       │ ←── Restaurant A's data
│  │  2  │ rest_BBB      │ 18.50 │       │ ←── Restaurant B's data
│  │  3  │ rest_AAA      │ 32.00 │       │ ←── Restaurant A's data
│  │  4  │ rest_CCC      │ 45.00 │       │ ←── Restaurant C's data
│  └─────────────────────────────────────┘    │
│                                             │
│  Every query: WHERE restaurant_id = $1      │
└─────────────────────────────────────────────┘
```

**How It Works:**
1. User authenticates and their JWT contains `restaurant_id`
2. Middleware extracts `restaurant_id` and validates access
3. Every repository query includes `WHERE restaurant_id = $1`
4. Indexes on `restaurant_id` ensure query performance

**Advantages:**
- Simplest to implement and maintain
- Single database to back up, monitor, and tune
- Migrations run once and apply to all tenants
- Connection pooling is straightforward
- Cross-tenant reporting and analytics are simple (single DB)
- Lowest infrastructure cost
- Works well for thousands of tenants

**Disadvantages:**
- A missing `WHERE restaurant_id` clause leaks data across tenants
- No physical isolation; a corrupt table affects everyone
- Noisy neighbor problem: one tenant's heavy queries slow down all
- Cannot easily comply with data residency requirements (e.g., EU data stays in EU)
- Cannot do per-tenant backup/restore without custom tooling
- Table sizes grow with total tenants, not per tenant
- Index bloat as data grows across all tenants

**Best For:**
- SaaS platforms with many small-to-medium tenants
- Projects in early-to-mid stage with limited DevOps resources
- When tenants don't require contractual data isolation

---

### Approach 2: Shared Database with Schema-per-Tenant

All tenants share the same PostgreSQL instance, but each tenant gets their own schema. Shared data (plans, admin users) lives in the `public` schema.

```
┌──────────────────────────────────────────────┐
│              PostgreSQL Database              │
│                                              │
│  ┌──────────────┐  ┌──────────────┐          │
│  │ tenant_aaa   │  │ tenant_bbb   │   ...    │
│  │  orders      │  │  orders      │          │
│  │  menu_items  │  │  menu_items  │          │
│  │  tables      │  │  tables      │          │
│  │  users       │  │  users       │          │
│  └──────────────┘  └──────────────┘          │
│                                              │
│  ┌──────────────┐                            │
│  │   public     │  (shared across tenants)   │
│  │  admin_users │                            │
│  │  sub_plans   │                            │
│  │  restaurants │                            │
│  └──────────────┘                            │
└──────────────────────────────────────────────┘
```

**How It Works:**
1. On tenant creation, a new schema is created with all tenant tables
2. Each request sets the PostgreSQL `search_path` to the tenant's schema
3. Queries hit tenant-specific tables without needing `restaurant_id` filters
4. Shared tables in `public` schema are always accessible

**Advantages:**
- Stronger logical isolation than row-level
- Impossible to accidentally query another tenant's data (wrong schema = table not found)
- Per-tenant backup/restore is possible (`pg_dump -n tenant_schema`)
- Easier to reason about data ownership
- Moderate infrastructure cost (single DB)

**Disadvantages:**
- Migrations must run per schema (N tenants = N migration executions)
- Schema count has practical limits (~1000-5000 in PostgreSQL)
- Connection pooling is harder (PgBouncer needs `SET search_path` per transaction)
- Catalog bloat: PostgreSQL `pg_class` grows with schemas x tables
- More complex tenant provisioning (create schema + all tables)
- Cross-tenant queries require explicit schema prefixing or `UNION ALL` across schemas

**Best For:**
- Regulated industries needing logical separation
- Medium tenant count (tens to low hundreds)
- When per-tenant backup/restore is important but full DB isolation is overkill

---

### Approach 3: Database-per-Tenant

Each tenant gets a completely separate PostgreSQL database. A routing layer directs requests to the correct database.

```
┌────────────────┐   ┌────────────────┐   ┌────────────────┐
│  DB: coffee_a  │   │  DB: coffee_b  │   │  DB: coffee_c  │
│                │   │                │   │                │
│  orders        │   │  orders        │   │  orders        │
│  menu_items    │   │  menu_items    │   │  menu_items    │
│  tables        │   │  tables        │   │  tables        │
│  users         │   │  users         │   │  users         │
└────────────────┘   └────────────────┘   └────────────────┘
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                    ┌────────▼────────┐
                    │  Routing Layer  │  (maps tenant → DB connection)
                    └────────▼────────┘
                             │
                    ┌────────▼────────┐
                    │   Backend API   │
                    └─────────────────┘
```

**How It Works:**
1. A tenant registry maps `restaurant_id` to a database connection string
2. Middleware resolves the tenant and selects the appropriate DB connection
3. All queries run against the tenant's dedicated database
4. Shared platform data may live in a separate "platform" database

**Advantages:**
- Complete physical data isolation
- Per-tenant performance tuning (indexes, memory, CPU)
- Easy per-tenant backup, restore, and disaster recovery
- Can place tenant DBs in specific regions for data residency
- Can migrate high-value tenants to dedicated hardware
- No risk of cross-tenant data leakage at the DB level
- Independent scaling per tenant

**Disadvantages:**
- Highest infrastructure cost (each DB needs memory, connections, storage)
- Migrations are a deployment event per database
- Connection management is complex (connection pool per DB)
- Cross-tenant reporting requires a data warehouse or federation
- Tenant provisioning is slow (create DB, run all migrations, seed data)
- Monitoring and alerting must cover N databases
- Operational overhead scales linearly with tenant count

**Best For:**
- Enterprise clients with contractual isolation requirements
- Data residency compliance (GDPR, HIPAA, SOC2)
- When tenants have vastly different data volumes or performance needs
- Low tenant count with high per-tenant value

---

## Comparison Matrix

| Criteria | Shared DB + Rows | Schema-per-Tenant | DB-per-Tenant |
|----------|------------------|--------------------|---------------|
| **Data Isolation** | Logical (app-level) | Logical (schema-level) | Physical |
| **Infrastructure Cost** | $ | $$ | $$$ |
| **Ops Complexity** | Low | Medium | High |
| **Max Tenants** | 10,000+ | ~1,000-5,000 | ~100-500 |
| **Migration Speed** | Fast (once) | Medium (per schema) | Slow (per DB) |
| **Per-Tenant Backup** | No | Yes | Yes |
| **Data Residency** | No | Partial | Full |
| **Noisy Neighbor Risk** | High | Medium | None |
| **Cross-Tenant Reports** | Easy | Medium | Hard |
| **Dev Complexity** | Low | Medium | High |
| **Provisioning Speed** | Instant | Seconds | Minutes |
| **Connection Pooling** | Simple | Moderate | Complex |
| **Compliance (GDPR)** | Harder | Easier | Easiest |

---

## Hybrid Approaches

In practice, many platforms use hybrid strategies:

### Tiered Isolation

```
FREE / BASIC tenants  →  Shared DB + Row-Level  (cost-efficient)
PRO tenants           →  Schema-per-Tenant       (better isolation)
ENTERPRISE tenants    →  Database-per-Tenant      (full isolation)
```

This aligns with your existing subscription tiers:

| Plan | Isolation Strategy |
|------|-------------------|
| FREE | Shared DB + Row-Level |
| BASIC | Shared DB + Row-Level |
| PRO | Schema-per-Tenant (optional upgrade) |
| ENTERPRISE | Database-per-Tenant |

### Shard Groups

Instead of one DB per tenant, group tenants into shards:

```
Shard 1: tenants 1-100     (PostgreSQL instance A)
Shard 2: tenants 101-200   (PostgreSQL instance B)
Shard 3: tenants 201-300   (PostgreSQL instance C)
```

Benefits:
- Limits blast radius (a shard failure only affects ~100 tenants)
- Better than single DB for noisy neighbor
- Cheaper than DB-per-tenant
- Can place shards in specific regions

---

## Key Takeaway

There is no universally "best" approach. The right choice depends on:

1. **How many tenants** you expect (10s, 100s, 1000s?)
2. **Compliance requirements** (GDPR, HIPAA, contractual isolation)
3. **Revenue per tenant** (justifies infrastructure cost)
4. **Operational maturity** (DevOps team size and expertise)
5. **Performance requirements** (SLAs, data volume per tenant)

Start simple (shared DB + rows), add safety layers (RLS), and migrate upward only when business requirements demand it.
