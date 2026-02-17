ALTER TABLE restaurants
    ADD COLUMN active_from TIMESTAMPTZ,
    ADD COLUMN active_until TIMESTAMPTZ,
    ADD COLUMN last_access_check TIMESTAMPTZ;

CREATE INDEX idx_restaurants_access_range
    ON restaurants(active_from, active_until)
    WHERE deleted_at IS NULL;

UPDATE restaurants SET active_from = created_at WHERE active_from IS NULL;

ALTER TABLE restaurants
    ADD CONSTRAINT valid_active_range
    CHECK (active_until IS NULL OR active_from IS NULL OR active_until > active_from);
