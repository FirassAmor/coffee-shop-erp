-- Rollback additional inventory indexes

DROP INDEX IF EXISTS idx_ingredients_category;
DROP INDEX IF EXISTS idx_movements_reason;
