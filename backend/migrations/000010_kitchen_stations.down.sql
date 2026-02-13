ALTER TABLE orders DROP COLUMN IF EXISTS source;
ALTER TABLE order_items DROP COLUMN IF EXISTS completed_at;
ALTER TABLE order_items DROP COLUMN IF EXISTS started_at;
DROP TABLE IF EXISTS station_categories;
DROP TABLE IF EXISTS kitchen_stations;
