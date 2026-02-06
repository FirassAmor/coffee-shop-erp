-- Inventory & Stock Management Migration
-- Simpler schema for ingredients, supplies, and stock tracking

-- ============================================================================
-- INGREDIENTS (Recipe ingredients that auto-deduct)
-- ============================================================================

CREATE TABLE IF NOT EXISTS ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL, 
        -- COFFEE, MILK, SYRUP, PASTRY, PRODUCE, CONDIMENT, OTHER
    purchase_unit VARCHAR(50) NOT NULL,
        -- Bag, Bottle, Box, Gallon, Kilogram, Liter, Case, Piece
    portions_per_unit INTEGER NOT NULL CHECK (portions_per_unit > 0),
    current_portions INTEGER NOT NULL DEFAULT 0 CHECK (current_portions >= 0),
    minimum_alert_portions INTEGER NOT NULL DEFAULT 0,
    cost_per_unit DECIMAL(10, 2) DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP,
    
    CONSTRAINT unique_ingredient_per_restaurant 
        UNIQUE(restaurant_id, name, deleted_at)
);

CREATE INDEX IF NOT EXISTS idx_ingredients_restaurant ON ingredients(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_ingredients_name ON ingredients(name);
CREATE INDEX IF NOT EXISTS idx_ingredients_active ON ingredients(restaurant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_ingredients_low_stock ON ingredients(restaurant_id) 
    WHERE current_portions <= minimum_alert_portions AND is_active = true AND deleted_at IS NULL;

-- ============================================================================
-- SUPPLIES (Non-recipe items, manual tracking only)
-- ============================================================================

CREATE TABLE IF NOT EXISTS supplies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(50) NOT NULL,
        -- CUPS, LIDS, NAPKINS, STRAWS, BAGS, UTENSILS, CLEANING, OTHER
    unit VARCHAR(50) NOT NULL,
        -- Box, Roll, Case, Piece
    items_per_unit INTEGER, -- optional: e.g., 50 cups per box
    current_boxes INTEGER NOT NULL DEFAULT 0 CHECK (current_boxes >= 0),
    minimum_alert_boxes INTEGER NOT NULL DEFAULT 0,
    cost_per_unit DECIMAL(10, 2) DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP,
    
    CONSTRAINT unique_supply_per_restaurant 
        UNIQUE(restaurant_id, name, deleted_at)
);

CREATE INDEX IF NOT EXISTS idx_supplies_restaurant ON supplies(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_supplies_active ON supplies(restaurant_id, is_active);
CREATE INDEX IF NOT EXISTS idx_supplies_low_stock ON supplies(restaurant_id) 
    WHERE current_boxes <= minimum_alert_boxes AND is_active = true AND deleted_at IS NULL;

-- ============================================================================
-- STOCK MOVEMENTS (History log for all stock changes)
-- ============================================================================

CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    
    -- Polymorphic reference (either ingredient or supply)
    item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('INGREDIENT', 'SUPPLY')),
    item_id UUID NOT NULL,
    
    movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('ADD', 'REDUCE', 'AUTO_DEDUCT', 'RESTORE')),
    
    -- For ingredients (portions)
    quantity_units INTEGER,
    quantity_portions INTEGER,
    
    -- For supplies (boxes)
    quantity_boxes INTEGER,
    
    reason VARCHAR(50) NOT NULL CHECK (reason IN (
        'PURCHASE', 'DONATION', 'WASTE', 'DAMAGED', 'THEFT', 
        'CORRECTION', 'ORDER', 'ORDER_CANCELLED', 'STOCKTAKE', 'INITIAL'
    )),
    
    reference_type VARCHAR(50), -- ORDER, PURCHASE_ORDER, etc.
    reference_id UUID, -- order_id, etc.
    
    notes TEXT,
    cost DECIMAL(10, 2), -- optional for purchases
    
    performed_by UUID REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_movements_restaurant ON stock_movements(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_movements_item ON stock_movements(item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_movements_created ON stock_movements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_type ON stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_movements_reference ON stock_movements(reference_type, reference_id) 
    WHERE reference_id IS NOT NULL;

-- ============================================================================
-- Add to existing restaurant_settings table
-- ============================================================================

ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS 
    enable_inventory_tracking BOOLEAN NOT NULL DEFAULT false;
    
ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS 
    auto_deduct_inventory BOOLEAN NOT NULL DEFAULT true;
    
ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS 
    low_stock_email_alerts BOOLEAN NOT NULL DEFAULT true;

-- ============================================================================
-- Trigger to update updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_ingredients_updated_at ON ingredients;
CREATE TRIGGER update_ingredients_updated_at BEFORE UPDATE ON ingredients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_supplies_updated_at ON supplies;
CREATE TRIGGER update_supplies_updated_at BEFORE UPDATE ON supplies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Helper Functions
-- ============================================================================

-- Get low stock ingredients for a restaurant
CREATE OR REPLACE FUNCTION get_low_stock_ingredients(p_restaurant_id UUID)
RETURNS TABLE (
    ingredient_id UUID,
    name VARCHAR,
    category VARCHAR,
    current_portions INTEGER,
    minimum_alert_portions INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        i.id,
        i.name,
        i.category,
        i.current_portions,
        i.minimum_alert_portions
    FROM ingredients i
    WHERE i.restaurant_id = p_restaurant_id
      AND i.is_active = true
      AND i.deleted_at IS NULL
      AND i.current_portions <= i.minimum_alert_portions;
END;
$$ LANGUAGE plpgsql;

-- Get low stock supplies for a restaurant
CREATE OR REPLACE FUNCTION get_low_stock_supplies(p_restaurant_id UUID)
RETURNS TABLE (
    supply_id UUID,
    name VARCHAR,
    category VARCHAR,
    current_boxes INTEGER,
    minimum_alert_boxes INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.id,
        s.name,
        s.category,
        s.current_boxes,
        s.minimum_alert_boxes
    FROM supplies s
    WHERE s.restaurant_id = p_restaurant_id
      AND s.is_active = true
      AND s.deleted_at IS NULL
      AND s.current_boxes <= s.minimum_alert_boxes;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE ingredients IS 'Recipe ingredients that auto-deduct when orders are placed';
COMMENT ON TABLE supplies IS 'Non-recipe items like cups, napkins - manual tracking only';
COMMENT ON TABLE stock_movements IS 'Historical log of all stock changes for audit trail';
COMMENT ON COLUMN ingredients.portions_per_unit IS 'How many portions can be made from one purchase unit';
COMMENT ON COLUMN ingredients.current_portions IS 'Current available portions in stock';
COMMENT ON COLUMN supplies.items_per_unit IS 'Optional: items contained in one unit (e.g., 50 cups per box)';
