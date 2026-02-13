-- Kitchen stations for organizing order display
CREATE TABLE IF NOT EXISTS kitchen_stations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_order INT NOT NULL DEFAULT 0,
    color VARCHAR(7) NOT NULL DEFAULT '#3B82F6',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_kitchen_stations_restaurant ON kitchen_stations(restaurant_id);

-- Junction table: which menu categories a station handles
CREATE TABLE IF NOT EXISTS station_categories (
    station_id UUID NOT NULL REFERENCES kitchen_stations(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
    PRIMARY KEY (station_id, category_id)
);

-- Add started_at and completed_at tracking to order_items for elapsed timers
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Add source column to orders for tracking where orders came from
ALTER TABLE orders ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'pos';
