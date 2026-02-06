-- Inventory Seed Data Script
-- Run this script to populate the database with sample inventory data
-- Usage: docker compose exec postgres psql -U coffee_admin -d coffee_shop_erp -f /scripts/seed_inventory.sql

-- ============================================================================
-- Get the restaurant ID (assuming Downtown Coffee House exists)
-- ============================================================================

DO $$
DECLARE
    v_restaurant_id UUID;
    v_user_id UUID;
    v_ingredient_coffee UUID;
    v_ingredient_milk UUID;
    v_ingredient_oat_milk UUID;
    v_ingredient_vanilla UUID;
    v_ingredient_caramel UUID;
    v_supply_cups UUID;
    v_supply_lids UUID;
    v_supply_napkins UUID;
BEGIN
    -- Get the first restaurant (Downtown Coffee House)
    SELECT id INTO v_restaurant_id FROM restaurants WHERE slug = 'downtown-coffee-house' LIMIT 1;
    
    IF v_restaurant_id IS NULL THEN
        SELECT id INTO v_restaurant_id FROM restaurants LIMIT 1;
    END IF;
    
    IF v_restaurant_id IS NULL THEN
        RAISE EXCEPTION 'No restaurant found. Please create a restaurant first.';
    END IF;
    
    -- Get an owner user for performed_by
    SELECT id INTO v_user_id FROM users WHERE role = 'owner' LIMIT 1;
    
    RAISE NOTICE 'Seeding inventory for restaurant: %', v_restaurant_id;

    -- ========================================================================
    -- INGREDIENTS
    -- ========================================================================
    
    -- 1. Coffee Beans (Espresso)
    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Espresso Coffee Beans', 'COFFEE', 'Bag', 100, 250, 50, 45.00, true)
    RETURNING id INTO v_ingredient_coffee;
    
    -- 2. Whole Milk
    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Whole Milk', 'MILK', 'Gallon', 16, 48, 16, 4.50, true)
    RETURNING id INTO v_ingredient_milk;
    
    -- 3. Oat Milk
    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Oat Milk', 'MILK', 'Liter', 8, 24, 8, 5.99, true)
    RETURNING id INTO v_ingredient_oat_milk;
    
    -- 4. Vanilla Syrup
    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Vanilla Syrup', 'SYRUP', 'Bottle', 50, 120, 25, 12.99, true)
    RETURNING id INTO v_ingredient_vanilla;
    
    -- 5. Caramel Syrup
    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Caramel Syrup', 'SYRUP', 'Bottle', 50, 80, 25, 12.99, true)
    RETURNING id INTO v_ingredient_caramel;
    
    -- 6. Chocolate Powder (low stock example)
    INSERT INTO ingredients (restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (v_restaurant_id, 'Chocolate Powder', 'OTHER', 'Kilogram', 40, 15, 20, 18.50, true);
    
    -- 7. Whipped Cream (out of stock example)
    INSERT INTO ingredients (restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit, is_active)
    VALUES (v_restaurant_id, 'Whipped Cream', 'OTHER', 'Case', 24, 0, 6, 32.00, true);

    -- ========================================================================
    -- SUPPLIES
    -- ========================================================================
    
    -- 1. 12oz Cups
    INSERT INTO supplies (id, restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, '12oz Paper Cups', 'CUPS', 'Case', 500, 8, 3, 45.00, true)
    RETURNING id INTO v_supply_cups;
    
    -- 2. Dome Lids
    INSERT INTO supplies (id, restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Dome Lids (12oz)', 'LIDS', 'Case', 500, 6, 2, 28.00, true)
    RETURNING id INTO v_supply_lids;
    
    -- 3. Napkins
    INSERT INTO supplies (id, restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit, is_active)
    VALUES (gen_random_uuid(), v_restaurant_id, 'Beverage Napkins', 'NAPKINS', 'Case', 1000, 4, 2, 22.00, true)
    RETURNING id INTO v_supply_napkins;
    
    -- 4. Straws (low stock example)
    INSERT INTO supplies (restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit, is_active)
    VALUES (v_restaurant_id, 'Paper Straws', 'STRAWS', 'Box', 200, 1, 3, 15.00, true);
    
    -- 5. To-Go Bags
    INSERT INTO supplies (restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit, is_active)
    VALUES (v_restaurant_id, 'Small To-Go Bags', 'BAGS', 'Case', 250, 5, 2, 35.00, true);

    -- ========================================================================
    -- STOCK MOVEMENTS (Initial purchases)
    -- ========================================================================
    
    -- Initial stock for Coffee Beans
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_units, quantity_portions, reason, notes, cost, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_coffee, 'ADD', 3, 300, 'PURCHASE', 'Initial stock - 3 bags of espresso beans', 135.00, v_user_id);
    
    -- Reduce (used) some coffee
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_portions, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_coffee, 'REDUCE', 50, 'ORDER', 'Daily usage estimate', v_user_id);
    
    -- Initial stock for Milk
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_units, quantity_portions, reason, notes, cost, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_milk, 'ADD', 4, 64, 'PURCHASE', 'Weekly milk delivery - 4 gallons', 18.00, v_user_id);
    
    -- Some milk used
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_portions, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_milk, 'REDUCE', 16, 'ORDER', 'Morning rush usage', v_user_id);
    
    -- Initial stock for Vanilla Syrup
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_units, quantity_portions, reason, notes, cost, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_vanilla, 'ADD', 3, 150, 'PURCHASE', '3 bottles of vanilla syrup', 38.97, v_user_id);
    
    -- Some syrup used
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_portions, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'INGREDIENT', v_ingredient_vanilla, 'REDUCE', 30, 'ORDER', 'Weekly usage', v_user_id);
    
    -- Initial stock for Cups
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, cost, performed_by)
    VALUES (v_restaurant_id, 'SUPPLY', v_supply_cups, 'ADD', 10, 'PURCHASE', 'Monthly supply order - 10 cases', 450.00, v_user_id);
    
    -- Used some cups
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'SUPPLY', v_supply_cups, 'REDUCE', 2, 'ORDER', 'Weekly cup usage', v_user_id);
    
    -- Initial stock for Lids
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, cost, performed_by)
    VALUES (v_restaurant_id, 'SUPPLY', v_supply_lids, 'ADD', 8, 'PURCHASE', 'Monthly supply order - 8 cases', 224.00, v_user_id);
    
    -- Used some lids
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'SUPPLY', v_supply_lids, 'REDUCE', 2, 'ORDER', 'Weekly lid usage', v_user_id);
    
    -- Waste example
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, performed_by)
    VALUES (v_restaurant_id, 'SUPPLY', v_supply_napkins, 'REDUCE', 1, 'DAMAGED', 'Water damage from leak', v_user_id);

    RAISE NOTICE 'Inventory seed data loaded successfully!';
    
END $$;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

SELECT 'Inventory seed data loaded!' as status;

SELECT 'INGREDIENTS:' as table_name, COUNT(*) as count FROM ingredients
UNION ALL
SELECT 'SUPPLIES:', COUNT(*) FROM supplies
UNION ALL
SELECT 'STOCK_MOVEMENTS:', COUNT(*) FROM stock_movements;

-- Show low stock items
SELECT 'Low Stock Ingredients:' as alert_type;
SELECT name, category, current_portions, minimum_alert_portions 
FROM ingredients 
WHERE current_portions <= minimum_alert_portions AND is_active = true AND deleted_at IS NULL;

SELECT 'Low Stock Supplies:' as alert_type;
SELECT name, category, current_boxes, minimum_alert_boxes 
FROM supplies 
WHERE current_boxes <= minimum_alert_boxes AND is_active = true AND deleted_at IS NULL;
