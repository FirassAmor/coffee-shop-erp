---
name: sql-database
description: >
  Use this skill for ALL SQL tasks: writing migrations, queries,
  indexes, and schema design. Enforces PostgreSQL conventions,
  multi-tenancy patterns, and performance best practices.
---

# SQL Database Skill

## Database: PostgreSQL (latest stable)
## ORM: None - raw SQL via SQLX
## Migration tool: golang-migrate

## Every Table MUST Have
```sql
CREATE TABLE example_table (
    -- Primary key: always UUID
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Tenant isolation: always present
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,

    -- Your columns here
    name VARCHAR(255) NOT NULL,

    -- Soft delete: nullable timestamp
    deleted_at TIMESTAMP,

    -- Audit timestamps
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    -- Constraints
    CONSTRAINT example_name_not_empty CHECK (name <> '')
);

-- Auto-update updated_at (call trigger creator once, reuse)
CREATE TRIGGER update_example_updated_at
    BEFORE UPDATE ON example_table
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

## Required Indexes (Always Add)
```sql
-- 1. Tenant isolation index on every table
CREATE INDEX idx_example_restaurant ON example_table(restaurant_id);

-- 2. Soft delete filter (if table uses deleted_at)
CREATE INDEX idx_example_active
    ON example_table(restaurant_id)
    WHERE deleted_at IS NULL;

-- 3. FK indexes (every foreign key gets one)
CREATE INDEX idx_example_order ON example_table(order_id);

-- 4. Status index (if table has status column used in WHERE)
CREATE INDEX idx_example_status ON example_table(restaurant_id, status);

-- 5. Partial index for hot queries (use when querying specific status)
CREATE INDEX idx_orders_active
    ON orders(restaurant_id, created_at DESC)
    WHERE status IN ('PENDING','CONFIRMED','PREPARING','READY');
```

## Enum Pattern (Use CHECK, Not PostgreSQL ENUM)
```sql
-- GOOD: CHECK constraint - easy to add values via migration
status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CONSTRAINT valid_status CHECK (
        status IN ('PENDING','ACTIVE','INACTIVE')
    );

-- BAD: PostgreSQL ENUM - hard to alter
-- status order_status NOT NULL DEFAULT 'PENDING'
```

## Multi-Tenancy Pattern
```sql
-- ALWAYS filter by restaurant_id first in WHERE clauses
SELECT * FROM orders
WHERE restaurant_id = $1        -- tenant filter FIRST
  AND status = 'ACTIVE'         -- then other filters
  AND deleted_at IS NULL;       -- soft delete last

-- ALWAYS include restaurant_id in unique constraints
CONSTRAINT unique_table_number
    UNIQUE(restaurant_id, table_number);
```

## Aggregation Query Pattern
```sql
-- Efficient stats with single query using FILTER
SELECT
    COUNT(*) FILTER (WHERE status = 'NEW')       AS new_count,
    COUNT(*) FILTER (WHERE status = 'PREPARING') AS preparing_count,
    COUNT(*) FILTER (WHERE status = 'READY')     AS ready_count,
    AVG(EXTRACT(EPOCH FROM (completed_at - created_at)))
        FILTER (WHERE completed_at IS NOT NULL)  AS avg_duration_sec
FROM orders
WHERE restaurant_id = $1
  AND created_at > NOW() - INTERVAL '8 hours';
```

## Join Query Pattern
```sql
-- Use LEFT JOIN for optional relations (table might not exist)
-- Use INNER JOIN for required relations
SELECT
    o.id            AS order_id,
    o.status        AS order_status,
    t.table_number  AS table_number,   -- LEFT JOIN (order might have no table)
    mi.name         AS item_name,      -- INNER JOIN (item always exists)
    oi.quantity     AS quantity
FROM orders o
LEFT JOIN tables t ON t.id = o.table_id
JOIN order_items oi ON oi.order_id = o.id
JOIN menu_items mi ON mi.id = oi.menu_item_id
WHERE o.restaurant_id = $1
  AND o.deleted_at IS NULL
ORDER BY o.created_at DESC;
```

## Migration Rules
```sql
-- File naming: YYYYMMDDHHMMSS_verb_noun.sql
-- 20240115120000_create_tables.up.sql
-- 20240115120000_create_tables.down.sql

-- UP migration: additive only
ALTER TABLE orders ADD COLUMN table_id UUID REFERENCES tables(id);
CREATE INDEX idx_orders_table ON orders(table_id);

-- DOWN migration: exact reverse
DROP INDEX IF EXISTS idx_orders_table;
ALTER TABLE orders DROP COLUMN IF EXISTS table_id;

-- NEVER do in UP migration:
-- DROP TABLE / DROP COLUMN / RENAME COLUMN (breaking changes)
-- Instead: add new column, migrate data, deprecate old
```

## Query Performance Rules

1. `EXPLAIN ANALYZE` before adding any complex query to production
2. Use `LIMIT` on all list queries (default 50, max 100)
3. Prefer `EXISTS` over `COUNT(*)` for existence checks
4. Use `RETURNING *` after INSERT/UPDATE to avoid extra SELECT
5. Never `SELECT *` in production code - list columns explicitly
6. Use parameterized queries ALWAYS - never string concatenation

## Naming Conventions

| What | Convention | Example |
|------|-----------|---------|
| Tables | snake_case plural | `order_items` |
| Columns | snake_case | `restaurant_id` |
| Indexes | `idx_[table]_[column(s)]` | `idx_orders_status` |
| FK constraints | `fk_[table]_[column]` | `fk_orders_restaurant` |
| Check constraints | `valid_[column]` | `valid_status` |
| Unique constraints | `unique_[description]` | `unique_table_number` |
| Triggers | `update_[table]_updated_at` | `update_orders_updated_at` |
