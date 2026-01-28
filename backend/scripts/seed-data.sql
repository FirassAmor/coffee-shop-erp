-- Coffee Shop ERP - Seed Data Script
-- Run this script to populate the database with sample data
-- Usage: docker compose exec postgres psql -U coffee_admin -d coffee_shop_erp -f /scripts/seed-data.sql

-- ============================================================================
-- SAMPLE ORDERS
-- ============================================================================

-- Clear existing sample orders (optional - comment out to keep existing data)
-- DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE order_number LIKE '20260128-%');
-- DELETE FROM orders WHERE order_number LIKE '20260128-%';

-- Insert sample orders for Downtown Coffee House
INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, subtotal, tax, discount, total, notes, customer_name, created_at, updated_at)
VALUES
  -- Active orders (for kitchen display)
  ('a0000001-0001-0001-0001-000000000001', '550e8400-e29b-41d4-a716-446655440001', 'fd86eafc-0a84-40fd-b4b1-7d8f2d44a3cf', '20260128-0001', 'dine_in', 'pending', 'pending', 1235, 99, 0, 1334, NULL, 'John Smith', NOW() - INTERVAL '5 minutes', NOW()),
  ('a0000001-0001-0001-0001-000000000002', '550e8400-e29b-41d4-a716-446655440001', '5f97a9ff-0efb-418b-833d-8fa4250acea6', '20260128-0002', 'dine_in', 'preparing', 'pending', 1785, 143, 0, 1928, 'Extra hot please', 'Jane Doe', NOW() - INTERVAL '10 minutes', NOW()),
  ('a0000001-0001-0001-0001-000000000003', '550e8400-e29b-41d4-a716-446655440001', 'f959ea54-2f6e-4574-b386-88d8fe089f26', '20260128-0003', 'dine_in', 'ready', 'paid', 2340, 187, 0, 2527, NULL, 'Bob Wilson', NOW() - INTERVAL '15 minutes', NOW()),
  ('a0000001-0001-0001-0001-000000000004', '550e8400-e29b-41d4-a716-446655440001', NULL, '20260128-0004', 'takeout', 'confirmed', 'pending', 890, 71, 0, 961, 'Customer will pick up in 10 min', 'Alice Brown', NOW() - INTERVAL '3 minutes', NOW()),
  -- Completed orders (for history/dashboard)
  ('a0000001-0001-0001-0001-000000000005', '550e8400-e29b-41d4-a716-446655440001', '1e3fb955-9c44-4ce2-8e24-806386ee303a', '20260128-0005', 'dine_in', 'completed', 'paid', 1540, 123, 0, 1663, NULL, 'Chris Lee', NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour'),
  ('a0000001-0001-0001-0001-000000000006', '550e8400-e29b-41d4-a716-446655440001', '6ebe0ea1-717f-4c60-8106-701124fcde8f', '20260128-0006', 'dine_in', 'completed', 'paid', 2100, 168, 100, 2168, 'Great service!', 'Sarah Davis', NOW() - INTERVAL '3 hours', NOW() - INTERVAL '2 hours')
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  payment_status = EXCLUDED.payment_status,
  updated_at = NOW();

-- Insert order items
INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status, created_at, updated_at)
VALUES
  -- Order 1 items (pending)
  ('b0000001-0001-0001-0001-000000000001', 'a0000001-0001-0001-0001-000000000001', 'de58c487-515e-4c4f-bfbc-06a1fe9b866f', 'Espresso', 2, 295, 590, 'pending', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000002', 'a0000001-0001-0001-0001-000000000001', '540bd283-249d-4f35-82e9-7ba93d8ae097', 'Cappuccino', 1, 445, 445, 'pending', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000003', 'a0000001-0001-0001-0001-000000000001', 'fa4ae861-a541-4fda-b074-70f8acc267d8', 'Latte', 1, 495, 495, 'pending', NOW(), NOW()),

  -- Order 2 items (preparing)
  ('b0000001-0001-0001-0001-000000000004', 'a0000001-0001-0001-0001-000000000002', 'fc2e45c7-ba2f-4d14-832b-fc67e8b9caa4', 'Mocha', 2, 545, 1090, 'preparing', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000005', 'a0000001-0001-0001-0001-000000000002', '217fe01e-43c0-4810-bff0-38f9a605bc2a', 'Americano', 1, 345, 345, 'preparing', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000006', 'a0000001-0001-0001-0001-000000000002', 'de58c487-515e-4c4f-bfbc-06a1fe9b866f', 'Espresso', 1, 295, 295, 'ready', NOW(), NOW()),

  -- Order 3 items (ready)
  ('b0000001-0001-0001-0001-000000000007', 'a0000001-0001-0001-0001-000000000003', 'fa4ae861-a541-4fda-b074-70f8acc267d8', 'Latte', 3, 495, 1485, 'ready', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000008', 'a0000001-0001-0001-0001-000000000003', '540bd283-249d-4f35-82e9-7ba93d8ae097', 'Cappuccino', 2, 445, 890, 'ready', NOW(), NOW()),

  -- Order 4 items (confirmed - takeout)
  ('b0000001-0001-0001-0001-000000000009', 'a0000001-0001-0001-0001-000000000004', '217fe01e-43c0-4810-bff0-38f9a605bc2a', 'Americano', 2, 345, 690, 'pending', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000010', 'a0000001-0001-0001-0001-000000000004', 'de58c487-515e-4c4f-bfbc-06a1fe9b866f', 'Espresso', 1, 295, 295, 'pending', NOW(), NOW()),

  -- Order 5 items (completed)
  ('b0000001-0001-0001-0001-000000000011', 'a0000001-0001-0001-0001-000000000005', 'fc2e45c7-ba2f-4d14-832b-fc67e8b9caa4', 'Mocha', 2, 545, 1090, 'served', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000012', 'a0000001-0001-0001-0001-000000000005', '540bd283-249d-4f35-82e9-7ba93d8ae097', 'Cappuccino', 1, 445, 450, 'served', NOW(), NOW()),

  -- Order 6 items (completed)
  ('b0000001-0001-0001-0001-000000000013', 'a0000001-0001-0001-0001-000000000006', 'fa4ae861-a541-4fda-b074-70f8acc267d8', 'Latte', 4, 495, 1980, 'served', NOW(), NOW()),
  ('b0000001-0001-0001-0001-000000000014', 'a0000001-0001-0001-0001-000000000006', 'de58c487-515e-4c4f-bfbc-06a1fe9b866f', 'Espresso', 1, 295, 295, 'served', NOW(), NOW())
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  updated_at = NOW();

-- Update table statuses for tables with active orders
UPDATE tables SET status = 'occupied' WHERE id IN (
  'fd86eafc-0a84-40fd-b4b1-7d8f2d44a3cf',
  '5f97a9ff-0efb-418b-833d-8fa4250acea6',
  'f959ea54-2f6e-4574-b386-88d8fe089f26'
);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

SELECT 'Seed data loaded successfully!' as status;
SELECT
  (SELECT COUNT(*) FROM orders) as orders,
  (SELECT COUNT(*) FROM order_items) as order_items,
  (SELECT COUNT(*) FROM tables WHERE status = 'occupied') as occupied_tables;
