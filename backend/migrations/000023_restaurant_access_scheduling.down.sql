ALTER TABLE restaurants DROP CONSTRAINT IF EXISTS valid_active_range;
DROP INDEX IF EXISTS idx_restaurants_access_range;
ALTER TABLE restaurants
    DROP COLUMN IF EXISTS active_from,
    DROP COLUMN IF EXISTS active_until,
    DROP COLUMN IF EXISTS last_access_check;
