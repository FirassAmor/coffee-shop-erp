-- Rollback Inventory & Stock Management Migration

-- Drop triggers
DROP TRIGGER IF EXISTS update_ingredients_updated_at ON ingredients;
DROP TRIGGER IF EXISTS update_supplies_updated_at ON supplies;

-- Drop functions
DROP FUNCTION IF EXISTS get_low_stock_ingredients(UUID);
DROP FUNCTION IF EXISTS get_low_stock_supplies(UUID);
-- Note: update_updated_at_column may be used by other tables, keep it

-- Drop tables
DROP TABLE IF EXISTS stock_movements CASCADE;
DROP TABLE IF EXISTS supplies CASCADE;
DROP TABLE IF EXISTS ingredients CASCADE;

-- Remove columns from restaurant_settings
ALTER TABLE restaurant_settings DROP COLUMN IF EXISTS enable_inventory_tracking;
ALTER TABLE restaurant_settings DROP COLUMN IF EXISTS auto_deduct_inventory;
ALTER TABLE restaurant_settings DROP COLUMN IF EXISTS low_stock_email_alerts;
