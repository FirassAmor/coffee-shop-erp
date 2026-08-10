ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS active_from TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS active_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_access_check TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_restaurants_access_range
    ON restaurants(active_from, active_until)
    WHERE deleted_at IS NULL;

UPDATE restaurants SET active_from = created_at WHERE active_from IS NULL;

ALTER TABLE restaurants
    DROP CONSTRAINT IF EXISTS valid_active_range;
ALTER TABLE restaurants
    ADD CONSTRAINT valid_active_range
    CHECK (active_until IS NULL OR active_from IS NULL OR active_until > active_from);
