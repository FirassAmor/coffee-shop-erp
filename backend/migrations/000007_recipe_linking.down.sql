-- Rollback recipe linking tables

DROP TRIGGER IF EXISTS trigger_option_ingredients_updated_at ON option_ingredients;
DROP TRIGGER IF EXISTS trigger_menu_item_ingredients_updated_at ON menu_item_ingredients;

DROP TABLE IF EXISTS option_ingredients;
DROP TABLE IF EXISTS menu_item_ingredients;

ALTER TABLE menu_items 
    DROP COLUMN IF EXISTS unavailability_reason,
    DROP COLUMN IF EXISTS last_availability_check;
