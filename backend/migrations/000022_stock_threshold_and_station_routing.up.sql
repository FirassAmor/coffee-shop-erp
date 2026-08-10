-- Track max stock ever held per ingredient for percentage-based alerts
ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS max_portions INT NOT NULL DEFAULT 0;
-- Seed max_portions from current stock for existing rows
UPDATE ingredients SET max_portions = current_portions WHERE max_portions = 0 AND current_portions > 0;

-- Attach menu items to a kitchen station for café/kitchen separation
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS station_id UUID REFERENCES kitchen_stations(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_menu_items_station ON menu_items(station_id);
