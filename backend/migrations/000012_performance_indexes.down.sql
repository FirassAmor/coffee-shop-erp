-- Rollback: 000012_performance_indexes

DROP INDEX CONCURRENTLY IF EXISTS idx_orders_restaurant_status;
DROP INDEX CONCURRENTLY IF EXISTS idx_orders_restaurant_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_orders_restaurant_payment_status;
DROP INDEX CONCURRENTLY IF EXISTS idx_order_items_order_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_tables_restaurant_status;
DROP INDEX CONCURRENTLY IF EXISTS idx_ingredients_restaurant_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_ingredients_restaurant_stock;
DROP INDEX CONCURRENTLY IF EXISTS idx_supplies_restaurant_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_stock_movements_ingredient_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_stock_movements_restaurant_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_table_sessions_table_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_table_sessions_restaurant_active;
DROP INDEX CONCURRENTLY IF EXISTS idx_audit_logs_admin_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_audit_logs_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_menu_categories_restaurant_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_menu_items_category_id;
