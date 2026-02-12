-- Rollback: Enhance table management system

-- ============================================================================
-- Remove trigger and function
-- ============================================================================

DROP TRIGGER IF EXISTS trg_calculate_session_duration ON table_sessions;
DROP FUNCTION IF EXISTS calculate_session_duration();

-- ============================================================================
-- Rollback orders table
-- ============================================================================

DROP INDEX IF EXISTS idx_orders_source;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_source_check;
ALTER TABLE orders DROP COLUMN IF EXISTS order_source;

-- ============================================================================
-- Rollback table_sessions table
-- ============================================================================

DROP INDEX IF EXISTS idx_table_sessions_status;
DROP INDEX IF EXISTS idx_table_sessions_order;
DROP INDEX IF EXISTS idx_table_sessions_started;
DROP INDEX IF EXISTS idx_table_sessions_restaurant;

ALTER TABLE table_sessions DROP CONSTRAINT IF EXISTS check_session_end;
ALTER TABLE table_sessions DROP CONSTRAINT IF EXISTS table_sessions_status_check;

ALTER TABLE table_sessions
    DROP COLUMN IF EXISTS status,
    DROP COLUMN IF EXISTS total_amount,
    DROP COLUMN IF EXISTS customer_count,
    DROP COLUMN IF EXISTS duration_minutes,
    DROP COLUMN IF EXISTS order_id,
    DROP COLUMN IF EXISTS restaurant_id;

-- ============================================================================
-- Rollback tables table
-- ============================================================================

DROP INDEX IF EXISTS idx_tables_active;
DROP INDEX IF EXISTS idx_tables_current_order;

-- Restore original status constraint (without out_of_service)
ALTER TABLE tables DROP CONSTRAINT IF EXISTS tables_status_check;
-- Reset any out_of_service tables to available before re-adding constraint
UPDATE tables SET status = 'available' WHERE status = 'out_of_service';
ALTER TABLE tables ADD CONSTRAINT tables_status_check
    CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning'));

ALTER TABLE tables
    DROP COLUMN IF EXISTS is_active,
    DROP COLUMN IF EXISTS occupied_by,
    DROP COLUMN IF EXISTS occupied_at,
    DROP COLUMN IF EXISTS current_order_id,
    DROP COLUMN IF EXISTS location,
    DROP COLUMN IF EXISTS qr_code_data,
    DROP COLUMN IF EXISTS qr_code_url;
