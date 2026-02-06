-- Recipe linking tables for connecting menu items to ingredients
-- This enables "can make" calculations and automatic stock deduction when orders are placed.

-- Junction table: Menu Items to Ingredients (recipes)
CREATE TABLE menu_item_ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    portions_required INTEGER NOT NULL CHECK (portions_required > 0),
    is_optional BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT unique_menu_item_ingredient UNIQUE(menu_item_id, ingredient_id)
);

COMMENT ON TABLE menu_item_ingredients IS 'Links menu items to required ingredients with portion quantities';
COMMENT ON COLUMN menu_item_ingredients.portions_required IS 'Number of ingredient portions required to make one serving';
COMMENT ON COLUMN menu_item_ingredients.is_optional IS 'If true, item can still be made without this ingredient';

CREATE INDEX idx_menu_item_ingredients_menu_item ON menu_item_ingredients(menu_item_id);
CREATE INDEX idx_menu_item_ingredients_ingredient ON menu_item_ingredients(ingredient_id);

-- Junction table: Menu Item Options to Ingredient adjustments
-- Options (modifiers) can add or subtract ingredient requirements
CREATE TABLE option_ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    option_id UUID NOT NULL REFERENCES menu_item_options(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
    portions_adjustment INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT unique_option_ingredient UNIQUE(option_id, ingredient_id)
);

COMMENT ON TABLE option_ingredients IS 'Defines how menu options adjust ingredient requirements';
COMMENT ON COLUMN option_ingredients.portions_adjustment IS 'Positive to add portions, negative to reduce';

CREATE INDEX idx_option_ingredients_option ON option_ingredients(option_id);
CREATE INDEX idx_option_ingredients_ingredient ON option_ingredients(ingredient_id);

-- Add availability tracking fields to menu_items if not present
ALTER TABLE menu_items 
    ADD COLUMN IF NOT EXISTS unavailability_reason VARCHAR(50),
    ADD COLUMN IF NOT EXISTS last_availability_check TIMESTAMPTZ;

COMMENT ON COLUMN menu_items.unavailability_reason IS 'Reason item is unavailable: OUT_OF_STOCK, MANUAL, SCHEDULED';
COMMENT ON COLUMN menu_items.last_availability_check IS 'When availability was last calculated from stock levels';

-- Trigger for updated_at on menu_item_ingredients
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_menu_item_ingredients_updated_at 
    BEFORE UPDATE ON menu_item_ingredients
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_option_ingredients_updated_at 
    BEFORE UPDATE ON option_ingredients
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();
