-- Add indexes to optimize analytics date range queries

-- Optimize date range queries on orders
CREATE INDEX IF NOT EXISTS idx_orders_date_range
    ON orders(restaurant_id, created_at)
    WHERE deleted_at IS NULL;

-- Optimize paid orders analytics
CREATE INDEX IF NOT EXISTS idx_orders_paid_date_range
    ON orders(restaurant_id, paid_at)
    WHERE paid_at IS NOT NULL
      AND deleted_at IS NULL;

-- Optimize table session analytics
CREATE INDEX IF NOT EXISTS idx_table_sessions_date_range
    ON table_sessions(restaurant_id, started_at);

-- Optimize order items for product analytics
CREATE INDEX IF NOT EXISTS idx_order_items_analytics
    ON order_items(menu_item_id, created_at);
