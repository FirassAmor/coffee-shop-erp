-- Additional indexes for inventory tables
-- These were specified in the requirements but missed in the initial migration

-- Index on ingredients category for filtering
CREATE INDEX IF NOT EXISTS idx_ingredients_category ON ingredients(category);

-- Index on stock_movements reason for filtering/reporting
CREATE INDEX IF NOT EXISTS idx_movements_reason ON stock_movements(reason);
