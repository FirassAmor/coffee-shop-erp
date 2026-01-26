-- Coffee Shop ERP - Rollback Initial Schema Migration
-- This migration drops all tables created in the up migration.

-- Drop triggers first
DROP TRIGGER IF EXISTS update_order_items_updated_at ON order_items;
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
DROP TRIGGER IF EXISTS update_tables_updated_at ON tables;
DROP TRIGGER IF EXISTS update_menu_item_options_updated_at ON menu_item_options;
DROP TRIGGER IF EXISTS update_menu_item_variants_updated_at ON menu_item_variants;
DROP TRIGGER IF EXISTS update_menu_items_updated_at ON menu_items;
DROP TRIGGER IF EXISTS update_menu_categories_updated_at ON menu_categories;
DROP TRIGGER IF EXISTS update_restaurants_updated_at ON restaurants;
DROP TRIGGER IF EXISTS update_users_updated_at ON users;

-- Drop trigger function
DROP FUNCTION IF EXISTS update_updated_at_column();

-- Drop tables in reverse order of creation (respecting foreign keys)
DROP TABLE IF EXISTS order_item_options;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS table_sessions;
DROP TABLE IF EXISTS tables;
DROP TABLE IF EXISTS menu_item_options;
DROP TABLE IF EXISTS menu_item_variants;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS menu_categories;
DROP TABLE IF EXISTS operating_hours;

-- Remove foreign key from users before dropping restaurants
ALTER TABLE IF EXISTS users DROP CONSTRAINT IF EXISTS fk_users_restaurant;

DROP TABLE IF EXISTS restaurants;
DROP TABLE IF EXISTS users;

-- Drop extension (optional - might be needed by other databases)
-- DROP EXTENSION IF EXISTS "uuid-ossp";
