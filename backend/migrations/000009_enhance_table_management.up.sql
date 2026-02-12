-- Enhance table management system
-- Adds QR code URLs, session analytics, order source tracking, and OUT_OF_SERVICE status

-- ============================================================================
-- Update tables table
-- ============================================================================

-- Add new columns for enhanced QR code support and occupancy tracking
ALTER TABLE tables
    ADD COLUMN IF NOT EXISTS qr_code_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS qr_code_data TEXT,
    ADD COLUMN IF NOT EXISTS location VARCHAR(100),
    ADD COLUMN IF NOT EXISTS current_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS occupied_at TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS occupied_by VARCHAR(200),
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- Backfill: copy existing section values into location
UPDATE tables SET location = section WHERE section IS NOT NULL AND location IS NULL;

-- Backfill: copy existing qr_code into qr_code_data where missing
UPDATE tables SET qr_code_data = qr_code WHERE qr_code IS NOT NULL AND qr_code_data IS NULL;

-- Drop the old status constraint and add the expanded one with OUT_OF_SERVICE
ALTER TABLE tables DROP CONSTRAINT IF EXISTS tables_status_check;
ALTER TABLE tables ADD CONSTRAINT tables_status_check
    CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning', 'out_of_service'));

-- New indexes
CREATE INDEX IF NOT EXISTS idx_tables_current_order ON tables(current_order_id) WHERE current_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tables_active ON tables(restaurant_id, is_active) WHERE deleted_at IS NULL;

-- ============================================================================
-- Update table_sessions table
-- ============================================================================

-- Add analytics columns
ALTER TABLE table_sessions
    ADD COLUMN IF NOT EXISTS restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS duration_minutes INTEGER,
    ADD COLUMN IF NOT EXISTS customer_count INTEGER,
    ADD COLUMN IF NOT EXISTS total_amount BIGINT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';

-- Backfill restaurant_id from the tables FK
UPDATE table_sessions ts
SET restaurant_id = t.restaurant_id
FROM tables t
WHERE ts.table_id = t.id
  AND ts.restaurant_id IS NULL;

-- Backfill customer_count from party_size where missing
UPDATE table_sessions
SET customer_count = party_size
WHERE customer_count IS NULL AND party_size IS NOT NULL;

-- Add constraint for session status
ALTER TABLE table_sessions ADD CONSTRAINT table_sessions_status_check
    CHECK (status IN ('active', 'completed', 'cancelled'));

-- Add constraint for session end time
ALTER TABLE table_sessions ADD CONSTRAINT check_session_end
    CHECK (ended_at IS NULL OR ended_at > started_at);

-- New indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_table_sessions_restaurant ON table_sessions(restaurant_id) WHERE restaurant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_table_sessions_started ON table_sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_table_sessions_order ON table_sessions(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_table_sessions_status ON table_sessions(table_id, status);

-- ============================================================================
-- Update orders table
-- ============================================================================

-- Add order source tracking
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS order_source VARCHAR(20) DEFAULT 'COUNTER';

-- Add constraint for order source
ALTER TABLE orders ADD CONSTRAINT orders_source_check
    CHECK (order_source IN ('QR_SCAN', 'COUNTER', 'PHONE', 'ONLINE', 'THIRD_PARTY'));

CREATE INDEX IF NOT EXISTS idx_orders_source ON orders(restaurant_id, order_source) WHERE deleted_at IS NULL;

-- ============================================================================
-- Function: auto-calculate session duration on close
-- ============================================================================

CREATE OR REPLACE FUNCTION calculate_session_duration()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ended_at IS NOT NULL AND OLD.ended_at IS NULL THEN
        NEW.duration_minutes := EXTRACT(EPOCH FROM (NEW.ended_at - NEW.started_at)) / 60;
        IF NEW.status = 'active' THEN
            NEW.status := 'completed';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calculate_session_duration
    BEFORE UPDATE ON table_sessions
    FOR EACH ROW
    EXECUTE FUNCTION calculate_session_duration();
