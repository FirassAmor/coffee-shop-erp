-- Performance indexes for high-frequency query patterns
-- Migration: 000012_performance_indexes

-- Orders: most queries filter by restaurant + status or restaurant + date
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_restaurant_status
  ON orders(restaurant_id, status)
  WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_restaurant_created
  ON orders(restaurant_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_restaurant_payment_status
  ON orders(restaurant_id, payment_status)
  WHERE deleted_at IS NULL;

-- Order items: always queried by order_id
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_order_items_order_id
  ON order_items(order_id);

-- Tables: filtered by restaurant + status
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tables_restaurant_status
  ON tables(restaurant_id, status)
  WHERE deleted_at IS NULL;

-- Ingredients: stock queries need current_portions
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ingredients_restaurant_id
  ON ingredients(restaurant_id)
  WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ingredients_restaurant_stock
  ON ingredients(restaurant_id, current_portions)
  WHERE deleted_at IS NULL;

-- Supplies: same pattern as ingredients
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_supplies_restaurant_id
  ON supplies(restaurant_id)
  WHERE deleted_at IS NULL;

-- Stock movements: audit queries filter by ingredient + date
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stock_movements_ingredient_created
  ON stock_movements(ingredient_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stock_movements_restaurant_created
  ON stock_movements(restaurant_id, created_at DESC);

-- Table sessions: analytics queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_table_sessions_table_created
  ON table_sessions(table_id, started_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_table_sessions_restaurant_active
  ON table_sessions(restaurant_id, ended_at)
  WHERE ended_at IS NULL;

-- Audit logs: admin panel queries filter by date and admin
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_admin_created
  ON audit_logs(admin_id, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_created
  ON audit_logs(created_at DESC);

-- Menu categories and items: tenant scoped queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_menu_categories_restaurant_id
  ON menu_categories(restaurant_id)
  WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_menu_items_category_id
  ON menu_items(category_id)
  WHERE deleted_at IS NULL;
