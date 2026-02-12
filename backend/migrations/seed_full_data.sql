-- ============================================================================
-- Full Coffee Shop Seed Data
-- Run with: docker compose exec postgres psql -U coffee_admin -d coffee_shop_erp -f /docker-entrypoint-initdb.d/seed_full_data.sql
-- Or:       make db-seed-full
-- ============================================================================

-- Use the first restaurant (Downtown Coffee House)
DO $$
DECLARE
    v_restaurant_id UUID := '550e8400-e29b-41d4-a716-446655440001';
    v_owner_id      UUID;
    v_manager_id    UUID;
    v_staff_id      UUID;
    v_kitchen_id    UUID;

    -- Ingredient IDs
    ing_coffee_beans     UUID := gen_random_uuid();
    ing_espresso_beans   UUID := gen_random_uuid();
    ing_whole_milk       UUID := gen_random_uuid();
    ing_oat_milk         UUID := gen_random_uuid();
    ing_almond_milk      UUID := gen_random_uuid();
    ing_vanilla_syrup    UUID := gen_random_uuid();
    ing_caramel_syrup    UUID := gen_random_uuid();
    ing_chocolate_sauce  UUID := gen_random_uuid();
    ing_whipped_cream    UUID := gen_random_uuid();
    ing_sugar            UUID := gen_random_uuid();
    ing_flour            UUID := gen_random_uuid();
    ing_butter           UUID := gen_random_uuid();
    ing_eggs             UUID := gen_random_uuid();
    ing_blueberries      UUID := gen_random_uuid();
    ing_cinnamon         UUID := gen_random_uuid();
    ing_turkey           UUID := gen_random_uuid();
    ing_lettuce          UUID := gen_random_uuid();
    ing_tomato           UUID := gen_random_uuid();
    ing_mozzarella       UUID := gen_random_uuid();
    ing_bread            UUID := gen_random_uuid();

    -- Supply IDs
    sup_cups_8oz         UUID := gen_random_uuid();
    sup_cups_12oz        UUID := gen_random_uuid();
    sup_cups_16oz        UUID := gen_random_uuid();
    sup_lids             UUID := gen_random_uuid();
    sup_paper_bags       UUID := gen_random_uuid();
    sup_napkins          UUID := gen_random_uuid();
    sup_stirrers         UUID := gen_random_uuid();
    sup_straws           UUID := gen_random_uuid();
    sup_togo_containers  UUID := gen_random_uuid();
    sup_plastic_wrap     UUID := gen_random_uuid();

    -- Menu item IDs (from existing seeded data)
    mi_espresso          UUID;
    mi_americano         UUID;
    mi_latte             UUID;
    mi_cappuccino        UUID;
    mi_mocha             UUID;
    mi_cold_brew         UUID;
    mi_iced_americano    UUID;
    mi_iced_latte        UUID;
    mi_frappe            UUID;
    mi_croissant         UUID;
    mi_chocolate_muffin  UUID;
    mi_blueberry_scone   UUID;
    mi_cinnamon_roll     UUID;
    mi_turkey_club       UUID;
    mi_caprese_panini    UUID;
    mi_veggie_wrap       UUID;

    -- Variant IDs
    var_id UUID;

    -- Option IDs
    opt_extra_shot       UUID := gen_random_uuid();
    opt_oat_milk_sub     UUID := gen_random_uuid();
    opt_almond_milk_sub  UUID := gen_random_uuid();
    opt_vanilla_shot     UUID := gen_random_uuid();
    opt_caramel_drizzle  UUID := gen_random_uuid();
    opt_whipped_cream    UUID := gen_random_uuid();
    opt_extra_cheese     UUID := gen_random_uuid();

    -- Table IDs
    tbl_1 UUID;
    tbl_2 UUID;
    tbl_3 UUID;
    tbl_4 UUID;
    tbl_5 UUID;
    tbl_6 UUID;

    -- Order IDs
    ord_id UUID;
    oi_id  UUID;

    -- Session IDs
    sess_id UUID;

BEGIN
    -- ========================================================================
    -- Lookup existing IDs
    -- ========================================================================
    SELECT id INTO v_owner_id   FROM users WHERE email = 'owner@coffeeshop.com';
    SELECT id INTO v_manager_id FROM users WHERE email = 'manager@coffeeshop.com';
    SELECT id INTO v_staff_id   FROM users WHERE email = 'staff@coffeeshop.com';
    SELECT id INTO v_kitchen_id FROM users WHERE email = 'kitchen@coffeeshop.com';

    SELECT mi.id INTO mi_espresso         FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Espresso'         AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_americano        FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Americano'        AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_latte            FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Latte'            AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_cappuccino       FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Cappuccino'       AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_mocha            FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Mocha'            AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_cold_brew        FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Cold Brew'        AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_iced_americano   FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Iced Americano'   AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_iced_latte       FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Iced Latte'       AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_frappe           FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Frappe'           AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_croissant        FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Croissant'        AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_chocolate_muffin FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Chocolate Muffin' AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_blueberry_scone  FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Blueberry Scone'  AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_cinnamon_roll    FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Cinnamon Roll'    AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_turkey_club      FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Turkey Club'      AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_caprese_panini   FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Caprese Panini'   AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;
    SELECT mi.id INTO mi_veggie_wrap      FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mi.name = 'Veggie Wrap'      AND mc.restaurant_id = v_restaurant_id AND mi.deleted_at IS NULL;

    SELECT id INTO tbl_1 FROM tables WHERE table_number = 1 AND restaurant_id = v_restaurant_id;
    SELECT id INTO tbl_2 FROM tables WHERE table_number = 2 AND restaurant_id = v_restaurant_id;
    SELECT id INTO tbl_3 FROM tables WHERE table_number = 3 AND restaurant_id = v_restaurant_id;
    SELECT id INTO tbl_4 FROM tables WHERE table_number = 4 AND restaurant_id = v_restaurant_id;
    SELECT id INTO tbl_5 FROM tables WHERE table_number = 5 AND restaurant_id = v_restaurant_id;
    SELECT id INTO tbl_6 FROM tables WHERE table_number = 6 AND restaurant_id = v_restaurant_id;

    -- ========================================================================
    -- 1. INGREDIENTS (20 items with realistic stock levels)
    -- ========================================================================
    -- Delete existing ingredients for this restaurant first
    DELETE FROM menu_item_ingredients WHERE menu_item_id IN (SELECT mi.id FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mc.restaurant_id = v_restaurant_id);
    DELETE FROM option_ingredients WHERE option_id IN (SELECT id FROM menu_item_options WHERE item_id IN (SELECT mi.id FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mc.restaurant_id = v_restaurant_id));
    DELETE FROM stock_movements WHERE restaurant_id = v_restaurant_id;
    DELETE FROM ingredients WHERE restaurant_id = v_restaurant_id;
    DELETE FROM supplies WHERE restaurant_id = v_restaurant_id;

    INSERT INTO ingredients (id, restaurant_id, name, category, purchase_unit, portions_per_unit, current_portions, minimum_alert_portions, cost_per_unit) VALUES
    (ing_coffee_beans,    v_restaurant_id, 'Arabica Coffee Beans',  'COFFEE',    'Bag (1kg)',  50,  180, 30,  24.99),
    (ing_espresso_beans,  v_restaurant_id, 'Espresso Blend Beans',  'COFFEE',    'Bag (1kg)',  60,  240, 40,  29.99),
    (ing_whole_milk,      v_restaurant_id, 'Whole Milk',            'DAIRY',     'Gallon',     16,   42, 10,   4.99),
    (ing_oat_milk,        v_restaurant_id, 'Oat Milk',              'DAIRY',     'Carton (1L)', 8,   20,  6,   5.49),
    (ing_almond_milk,     v_restaurant_id, 'Almond Milk',           'DAIRY',     'Carton (1L)', 8,   14,  6,   5.99),
    (ing_vanilla_syrup,   v_restaurant_id, 'Vanilla Syrup',         'SYRUP',     'Bottle',     30,   55, 15,   8.99),
    (ing_caramel_syrup,   v_restaurant_id, 'Caramel Syrup',         'SYRUP',     'Bottle',     30,   40, 15,   8.99),
    (ing_chocolate_sauce, v_restaurant_id, 'Chocolate Sauce',       'SYRUP',     'Bottle',     25,   18, 12,   7.49),
    (ing_whipped_cream,   v_restaurant_id, 'Whipped Cream',         'DAIRY',     'Can',        20,   32, 10,   3.99),
    (ing_sugar,           v_restaurant_id, 'Sugar',                  'OTHER',     'Bag (2kg)', 200,  500, 50,   3.49),
    (ing_flour,           v_restaurant_id, 'All-Purpose Flour',     'BAKING',    'Bag (5kg)', 100,  280, 40,   5.99),
    (ing_butter,          v_restaurant_id, 'Unsalted Butter',       'DAIRY',     'Block (500g)',20,   35, 10,   4.49),
    (ing_eggs,            v_restaurant_id, 'Eggs',                   'OTHER',     'Dozen',      12,   30,  8,   3.99),
    (ing_blueberries,     v_restaurant_id, 'Fresh Blueberries',     'FRUIT',     'Punnet',     10,    8,  5,   4.99),
    (ing_cinnamon,        v_restaurant_id, 'Ground Cinnamon',       'SPICE',     'Jar',        40,   65, 15,   6.99),
    (ing_turkey,          v_restaurant_id, 'Sliced Turkey',         'MEAT',      'Pack (500g)',10,   15,  5,  12.99),
    (ing_lettuce,         v_restaurant_id, 'Romaine Lettuce',       'PRODUCE',   'Head',        8,   12,  4,   2.49),
    (ing_tomato,          v_restaurant_id, 'Tomatoes',              'PRODUCE',   'Pack (6)',   12,   20,  6,   3.99),
    (ing_mozzarella,      v_restaurant_id, 'Fresh Mozzarella',      'DAIRY',     'Ball (250g)',  8,   10,  4,   6.99),
    (ing_bread,           v_restaurant_id, 'Panini Bread',          'BAKING',    'Pack (6)',    6,   18,  6,   4.49);

    RAISE NOTICE 'Seeded 20 ingredients';

    -- ========================================================================
    -- 2. SUPPLIES (10 items)
    -- ========================================================================
    INSERT INTO supplies (id, restaurant_id, name, category, unit, items_per_unit, current_boxes, minimum_alert_boxes, cost_per_unit) VALUES
    (sup_cups_8oz,        v_restaurant_id, '8oz Paper Cups',      'CUPS',       'Case',  500, 8,  3, 32.99),
    (sup_cups_12oz,       v_restaurant_id, '12oz Paper Cups',     'CUPS',       'Case',  500, 12, 3, 36.99),
    (sup_cups_16oz,       v_restaurant_id, '16oz Paper Cups',     'CUPS',       'Case',  500, 6,  3, 39.99),
    (sup_lids,            v_restaurant_id, 'Universal Cup Lids',  'CUPS',       'Case', 1000, 10, 3, 24.99),
    (sup_paper_bags,      v_restaurant_id, 'Paper Bags (small)',   'PACKAGING', 'Pack',  200, 5,  2, 18.99),
    (sup_napkins,         v_restaurant_id, 'Paper Napkins',        'CLEANING',  'Pack',  500, 15, 4, 12.99),
    (sup_stirrers,        v_restaurant_id, 'Wooden Stirrers',      'UTENSILS',  'Box',  1000, 7,  2,  8.99),
    (sup_straws,          v_restaurant_id, 'Paper Straws',         'UTENSILS',  'Pack',  200, 4,  2, 14.99),
    (sup_togo_containers, v_restaurant_id, 'To-Go Containers',     'PACKAGING', 'Case',  100, 3,  2, 28.99),
    (sup_plastic_wrap,    v_restaurant_id, 'Plastic Wrap',         'PACKAGING', 'Roll',    1, 6,  2,  5.99);

    RAISE NOTICE 'Seeded 10 supplies';

    -- ========================================================================
    -- 3. STOCK MOVEMENTS (purchase history for ingredients + supplies)
    -- ========================================================================

    -- Ingredient purchases (last 2 weeks of restocking)
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_units, quantity_portions, reason, notes, cost, performed_by, created_at) VALUES
    -- Week 1: Initial big purchase
    (v_restaurant_id, 'INGREDIENT', ing_coffee_beans,    'ADD', 4, 200, 'PURCHASE', 'Weekly coffee bean delivery',  99.96, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_espresso_beans,  'ADD', 5, 300, 'PURCHASE', 'Weekly espresso delivery',    149.95, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_whole_milk,      'ADD', 4,  64, 'PURCHASE', 'Milk delivery',               19.96, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_oat_milk,        'ADD', 4,  32, 'PURCHASE', 'Alt milk restock',            21.96, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_almond_milk,     'ADD', 3,  24, 'PURCHASE', 'Alt milk restock',            17.97, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_vanilla_syrup,   'ADD', 2,  60, 'PURCHASE', 'Syrup order',                 17.98, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_caramel_syrup,   'ADD', 2,  60, 'PURCHASE', 'Syrup order',                 17.98, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_chocolate_sauce, 'ADD', 2,  50, 'PURCHASE', 'Chocolate restock',           14.98, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_flour,           'ADD', 3, 300, 'PURCHASE', 'Baking supplies',             17.97, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_butter,          'ADD', 3,  60, 'PURCHASE', 'Baking supplies',             13.47, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_eggs,            'ADD', 4,  48, 'PURCHASE', 'Egg delivery',                15.96, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_turkey,          'ADD', 3,  30, 'PURCHASE', 'Deli delivery',               38.97, v_manager_id, NOW() - INTERVAL '12 days'),
    (v_restaurant_id, 'INGREDIENT', ing_bread,           'ADD', 4,  24, 'PURCHASE', 'Bread delivery',              17.96, v_manager_id, NOW() - INTERVAL '12 days'),

    -- Week 2: Mid-week restock
    (v_restaurant_id, 'INGREDIENT', ing_whole_milk,      'ADD', 3,  48, 'PURCHASE', 'Mid-week milk restock',       14.97, v_manager_id, NOW() - INTERVAL '5 days'),
    (v_restaurant_id, 'INGREDIENT', ing_espresso_beans,  'ADD', 2, 120, 'PURCHASE', 'Running low on espresso',     59.98, v_manager_id, NOW() - INTERVAL '5 days'),
    (v_restaurant_id, 'INGREDIENT', ing_blueberries,     'ADD', 3,  30, 'PURCHASE', 'Fresh berry delivery',        14.97, v_manager_id, NOW() - INTERVAL '4 days'),
    (v_restaurant_id, 'INGREDIENT', ing_tomato,          'ADD', 2,  24, 'PURCHASE', 'Produce delivery',             7.98, v_manager_id, NOW() - INTERVAL '4 days'),
    (v_restaurant_id, 'INGREDIENT', ing_lettuce,         'ADD', 3,  24, 'PURCHASE', 'Produce delivery',             7.47, v_manager_id, NOW() - INTERVAL '4 days'),
    (v_restaurant_id, 'INGREDIENT', ing_mozzarella,      'ADD', 2,  16, 'PURCHASE', 'Cheese delivery',             13.98, v_manager_id, NOW() - INTERVAL '4 days'),

    -- Some usage/waste
    (v_restaurant_id, 'INGREDIENT', ing_whole_milk,      'REDUCE', NULL, 8,  'WASTE',   'Expired milk',            NULL, v_staff_id, NOW() - INTERVAL '3 days'),
    (v_restaurant_id, 'INGREDIENT', ing_blueberries,     'REDUCE', NULL, 5,  'WASTE',   'Overripe berries',        NULL, v_staff_id, NOW() - INTERVAL '2 days'),
    (v_restaurant_id, 'INGREDIENT', ing_chocolate_sauce, 'REDUCE', NULL, 3,  'DAMAGED', 'Dropped bottle',          NULL, v_staff_id, NOW() - INTERVAL '1 day');

    -- Supply purchases
    INSERT INTO stock_movements (restaurant_id, item_type, item_id, movement_type, quantity_boxes, reason, notes, cost, performed_by, created_at) VALUES
    (v_restaurant_id, 'SUPPLY', sup_cups_8oz,        'ADD', 10, 'PURCHASE', 'Monthly cup order',   329.90, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_cups_12oz,       'ADD', 15, 'PURCHASE', 'Monthly cup order',   554.85, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_cups_16oz,       'ADD', 8,  'PURCHASE', 'Monthly cup order',   319.92, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_lids,            'ADD', 12, 'PURCHASE', 'Lid restock',         299.88, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_napkins,         'ADD', 20, 'PURCHASE', 'Napkin order',        259.80, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_straws,          'ADD', 6,  'PURCHASE', 'Straw restock',        89.94, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_paper_bags,      'ADD', 8,  'PURCHASE', 'Bag order',           151.92, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_stirrers,        'ADD', 10, 'PURCHASE', 'Stirrer order',        89.90, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_togo_containers, 'ADD', 5,  'PURCHASE', 'To-go container restock', 144.95, v_manager_id, NOW() - INTERVAL '14 days'),
    (v_restaurant_id, 'SUPPLY', sup_plastic_wrap,    'ADD', 8,  'PURCHASE', 'Wrap restock',         47.92, v_manager_id, NOW() - INTERVAL '14 days');

    RAISE NOTICE 'Seeded stock movements';

    -- ========================================================================
    -- 4. MENU ITEM VARIANTS (Small/Medium/Large for drinks)
    -- ========================================================================
    DELETE FROM menu_item_variants WHERE item_id IN (SELECT mi.id FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mc.restaurant_id = v_restaurant_id);

    -- Espresso variants
    INSERT INTO menu_item_variants (item_id, name, price_diff, is_default, sort_order) VALUES
    (mi_espresso, 'Single',  0,    true,  1),
    (mi_espresso, 'Double',  100,  false, 2);

    -- Latte / Cappuccino / Mocha / Iced Latte / Frappe sizes
    INSERT INTO menu_item_variants (item_id, name, price_diff, is_default, sort_order) VALUES
    (mi_latte,       'Small (8oz)',   -100, false, 1),
    (mi_latte,       'Medium (12oz)',    0, true,  2),
    (mi_latte,       'Large (16oz)',   100, false, 3),
    (mi_cappuccino,  'Small (8oz)',   -100, false, 1),
    (mi_cappuccino,  'Medium (12oz)',    0, true,  2),
    (mi_cappuccino,  'Large (16oz)',   100, false, 3),
    (mi_mocha,       'Small (8oz)',   -100, false, 1),
    (mi_mocha,       'Medium (12oz)',    0, true,  2),
    (mi_mocha,       'Large (16oz)',   100, false, 3),
    (mi_americano,   'Small (8oz)',   -50,  false, 1),
    (mi_americano,   'Medium (12oz)',    0, true,  2),
    (mi_americano,   'Large (16oz)',    50, false, 3),
    (mi_iced_latte,  'Medium (12oz)',    0, true,  1),
    (mi_iced_latte,  'Large (16oz)',   100, false, 2),
    (mi_iced_americano, 'Medium (12oz)',  0, true, 1),
    (mi_iced_americano, 'Large (16oz)',  50, false, 2),
    (mi_cold_brew,   'Medium (12oz)',    0, true,  1),
    (mi_cold_brew,   'Large (16oz)',   100, false, 2),
    (mi_frappe,      'Medium (12oz)',    0, true,  1),
    (mi_frappe,      'Large (16oz)',   100, false, 2);

    RAISE NOTICE 'Seeded menu item variants';

    -- ========================================================================
    -- 5. MENU ITEM OPTIONS (add-ons for drinks)
    -- ========================================================================
    DELETE FROM menu_item_options WHERE item_id IN (SELECT mi.id FROM menu_items mi JOIN menu_categories mc ON mi.category_id = mc.id WHERE mc.restaurant_id = v_restaurant_id);

    -- Options for all espresso-based drinks
    INSERT INTO menu_item_options (id, item_id, name, price, is_multiple, max_quantity, sort_order) VALUES
    -- Latte options
    (opt_extra_shot,      mi_latte, 'Extra Shot',      75, false, 3, 1),
    (opt_oat_milk_sub,    mi_latte, 'Oat Milk',        60, false, 1, 2),
    (opt_almond_milk_sub, mi_latte, 'Almond Milk',     60, false, 1, 3),
    (opt_vanilla_shot,    mi_latte, 'Vanilla Syrup',   50, false, 2, 4),
    (opt_caramel_drizzle, mi_latte, 'Caramel Drizzle', 50, false, 1, 5);

    -- Same options for other drinks (with new IDs)
    INSERT INTO menu_item_options (item_id, name, price, is_multiple, max_quantity, sort_order) VALUES
    (mi_cappuccino, 'Extra Shot',      75, false, 3, 1),
    (mi_cappuccino, 'Oat Milk',        60, false, 1, 2),
    (mi_cappuccino, 'Almond Milk',     60, false, 1, 3),
    (mi_cappuccino, 'Vanilla Syrup',   50, false, 2, 4),
    (mi_mocha,      'Extra Shot',      75, false, 3, 1),
    (mi_mocha,      'Oat Milk',        60, false, 1, 2),
    (mi_mocha,      'Whipped Cream',    0, false, 1, 3),
    (mi_americano,  'Extra Shot',      75, false, 3, 1),
    (mi_iced_latte, 'Extra Shot',      75, false, 3, 1),
    (mi_iced_latte, 'Oat Milk',        60, false, 1, 2),
    (mi_iced_latte, 'Vanilla Syrup',   50, false, 2, 3),
    (mi_iced_latte, 'Caramel Drizzle', 50, false, 1, 4),
    (mi_frappe,     'Extra Shot',      75, false, 3, 1),
    (mi_frappe,     'Whipped Cream',    0, false, 1, 2),
    (mi_frappe,     'Caramel Drizzle', 50, false, 1, 3),
    (mi_cold_brew,  'Vanilla Syrup',   50, false, 2, 1),
    (mi_cold_brew,  'Oat Milk',        60, false, 1, 2),
    -- Sandwich options
    (mi_turkey_club,    'Extra Cheese',    100, false, 1, 1),
    (mi_caprese_panini, 'Extra Cheese',    100, false, 1, 1),
    (mi_veggie_wrap,    'Extra Cheese',    100, false, 1, 1);

    RAISE NOTICE 'Seeded menu item options';

    -- ========================================================================
    -- 6. RECIPES (link ingredients to menu items)
    -- ========================================================================
    -- Espresso: 1 portion espresso beans
    INSERT INTO menu_item_ingredients (menu_item_id, ingredient_id, portions_required, is_optional) VALUES
    (mi_espresso,         ing_espresso_beans,  1, false),
    -- Americano: 1 espresso + hot water
    (mi_americano,        ing_espresso_beans,  1, false),
    -- Latte: 1 espresso + 2 portions milk
    (mi_latte,            ing_espresso_beans,  1, false),
    (mi_latte,            ing_whole_milk,      2, false),
    -- Cappuccino: 1 espresso + 1 milk (more foam, less milk)
    (mi_cappuccino,       ing_espresso_beans,  1, false),
    (mi_cappuccino,       ing_whole_milk,      1, false),
    -- Mocha: 1 espresso + 2 milk + 1 chocolate
    (mi_mocha,            ing_espresso_beans,  1, false),
    (mi_mocha,            ing_whole_milk,      2, false),
    (mi_mocha,            ing_chocolate_sauce, 1, false),
    -- Cold Brew: 2 portions coffee beans (long steep)
    (mi_cold_brew,        ing_coffee_beans,    2, false),
    -- Iced Americano: 1 espresso
    (mi_iced_americano,   ing_espresso_beans,  1, false),
    -- Iced Latte: 1 espresso + 2 milk
    (mi_iced_latte,       ing_espresso_beans,  1, false),
    (mi_iced_latte,       ing_whole_milk,      2, false),
    -- Frappe: 1 espresso + 2 milk + 1 whipped cream
    (mi_frappe,           ing_espresso_beans,  1, false),
    (mi_frappe,           ing_whole_milk,      2, false),
    (mi_frappe,           ing_whipped_cream,   1, false),
    -- Croissant: 3 flour + 2 butter + 1 egg
    (mi_croissant,        ing_flour,           3, false),
    (mi_croissant,        ing_butter,          2, false),
    (mi_croissant,        ing_eggs,            1, false),
    -- Chocolate Muffin: 2 flour + 1 butter + 1 egg + 1 chocolate + 1 sugar
    (mi_chocolate_muffin, ing_flour,           2, false),
    (mi_chocolate_muffin, ing_butter,          1, false),
    (mi_chocolate_muffin, ing_eggs,            1, false),
    (mi_chocolate_muffin, ing_chocolate_sauce, 1, false),
    (mi_chocolate_muffin, ing_sugar,           1, false),
    -- Blueberry Scone: 2 flour + 1 butter + 1 egg + 2 blueberries + 1 sugar
    (mi_blueberry_scone,  ing_flour,           2, false),
    (mi_blueberry_scone,  ing_butter,          1, false),
    (mi_blueberry_scone,  ing_eggs,            1, false),
    (mi_blueberry_scone,  ing_blueberries,     2, false),
    (mi_blueberry_scone,  ing_sugar,           1, false),
    -- Cinnamon Roll: 3 flour + 2 butter + 1 egg + 2 cinnamon + 2 sugar
    (mi_cinnamon_roll,    ing_flour,           3, false),
    (mi_cinnamon_roll,    ing_butter,          2, false),
    (mi_cinnamon_roll,    ing_eggs,            1, false),
    (mi_cinnamon_roll,    ing_cinnamon,        2, false),
    (mi_cinnamon_roll,    ing_sugar,           2, false),
    -- Turkey Club: 2 turkey + 1 lettuce + 1 tomato + 1 bread
    (mi_turkey_club,      ing_turkey,          2, false),
    (mi_turkey_club,      ing_lettuce,         1, false),
    (mi_turkey_club,      ing_tomato,          1, false),
    (mi_turkey_club,      ing_bread,           1, false),
    -- Caprese Panini: 2 mozzarella + 1 tomato + 1 bread
    (mi_caprese_panini,   ing_mozzarella,      2, false),
    (mi_caprese_panini,   ing_tomato,          1, false),
    (mi_caprese_panini,   ing_bread,           1, false),
    -- Veggie Wrap: 1 lettuce + 1 tomato + 1 mozzarella
    (mi_veggie_wrap,      ing_lettuce,         1, false),
    (mi_veggie_wrap,      ing_tomato,          1, false),
    (mi_veggie_wrap,      ing_mozzarella,      1, false);

    RAISE NOTICE 'Seeded recipes (menu_item_ingredients)';

    -- ========================================================================
    -- 7. OPTION INGREDIENT ADJUSTMENTS
    -- ========================================================================
    -- Extra Shot adds 1 espresso bean portion
    INSERT INTO option_ingredients (option_id, ingredient_id, portions_adjustment) VALUES
    (opt_extra_shot,      ing_espresso_beans,  1),
    -- Oat Milk sub: -2 whole milk, +2 oat milk
    (opt_oat_milk_sub,    ing_whole_milk,     -2),
    (opt_oat_milk_sub,    ing_oat_milk,        2),
    -- Almond Milk sub: -2 whole milk, +2 almond milk
    (opt_almond_milk_sub, ing_whole_milk,     -2),
    (opt_almond_milk_sub, ing_almond_milk,     2),
    -- Vanilla Syrup adds 1 portion
    (opt_vanilla_shot,    ing_vanilla_syrup,   1),
    -- Caramel Drizzle adds 1 portion
    (opt_caramel_drizzle, ing_caramel_syrup,   1);

    RAISE NOTICE 'Seeded option ingredients';

    -- ========================================================================
    -- 8. ORDERS (15 orders across last 7 days, mixed statuses)
    -- ========================================================================
    DELETE FROM order_item_options WHERE order_item_id IN (SELECT oi.id FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE o.restaurant_id = v_restaurant_id);
    DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE restaurant_id = v_restaurant_id);
    DELETE FROM orders WHERE restaurant_id = v_restaurant_id;

    -- Order 1: 6 days ago, completed, dine-in, table 1 (Latte + Croissant)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_1, 'ORD-001', 'dine_in', 'completed', 'paid', 'card', 890, 89, 979, 'Sarah M.', NOW()-INTERVAL '6 days 3 hours', NOW()-INTERVAL '6 days 2 hours', NOW()-INTERVAL '6 days 2 hours', 'COUNTER');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_latte,     'Latte',     1, 495, 495, 'served'),
    (gen_random_uuid(), ord_id, mi_croissant, 'Croissant', 1, 395, 395, 'served');

    -- Order 2: 5 days ago, completed, takeout (2x Espresso + Muffin)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, 'ORD-002', 'takeout', 'completed', 'paid', 'cash', 935, 94, 1029, 'Mike T.', NOW()-INTERVAL '5 days 6 hours', NOW()-INTERVAL '5 days 5 hours', NOW()-INTERVAL '5 days 5 hours', 'COUNTER');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_espresso,         'Espresso',         2, 295, 590, 'served'),
    (gen_random_uuid(), ord_id, mi_chocolate_muffin, 'Chocolate Muffin', 1, 345, 345, 'served');

    -- Order 3: 5 days ago, completed, dine-in table 3 (Mocha + Turkey Club)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_3, 'ORD-003', 'dine_in', 'completed', 'paid', 'card', 1440, 144, 1584, 'Emma K.', NOW()-INTERVAL '5 days 2 hours', NOW()-INTERVAL '5 days 1 hour', NOW()-INTERVAL '5 days 1 hour', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_mocha,       'Mocha',       1, 545, 545, 'served'),
    (gen_random_uuid(), ord_id, mi_turkey_club, 'Turkey Club', 1, 895, 895, 'served');

    -- Order 4: 4 days ago, completed, dine-in table 6 (big order)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_6, 'ORD-004', 'dine_in', 'completed', 'paid', 'card', 2775, 278, 3053, 'Alex & Friends', NOW()-INTERVAL '4 days 4 hours', NOW()-INTERVAL '4 days 3 hours', NOW()-INTERVAL '4 days 3 hours', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_latte,          'Latte',          2, 495, 990,  'served'),
    (gen_random_uuid(), ord_id, mi_cappuccino,     'Cappuccino',     1, 445, 445,  'served'),
    (gen_random_uuid(), ord_id, mi_iced_latte,     'Iced Latte',     1, 545, 545,  'served'),
    (gen_random_uuid(), ord_id, mi_cinnamon_roll,  'Cinnamon Roll',  2, 445, 890,  'served'),
    (gen_random_uuid(), ord_id, mi_blueberry_scone,'Blueberry Scone',1, 395, 395, 'served');

    -- Order 5: 3 days ago, cancelled (customer left)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, subtotal, tax, total, customer_name, notes, created_at, updated_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_2, 'ORD-005', 'dine_in', 'cancelled', 'pending', 545, 55, 600, 'John D.', 'Customer left before order was prepared', NOW()-INTERVAL '3 days 5 hours', NOW()-INTERVAL '3 days 5 hours', 'COUNTER');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_mocha, 'Mocha', 1, 545, 545, 'pending');

    -- Order 6: 3 days ago, completed, takeout (Cold Brew + Veggie Wrap)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, 'ORD-006', 'takeout', 'completed', 'paid', 'mobile', 1290, 129, 1419, 'Lisa P.', NOW()-INTERVAL '3 days 1 hour', NOW()-INTERVAL '3 days', NOW()-INTERVAL '3 days', 'ONLINE');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_cold_brew,   'Cold Brew',   1, 495, 495, 'served'),
    (gen_random_uuid(), ord_id, mi_veggie_wrap, 'Veggie Wrap', 1, 795, 795, 'served');

    -- Order 7: 2 days ago, completed, dine-in table 4
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_4, 'ORD-007', 'dine_in', 'completed', 'paid', 'card', 1385, 139, 1524, 'David R.', NOW()-INTERVAL '2 days 5 hours', NOW()-INTERVAL '2 days 4 hours', NOW()-INTERVAL '2 days 4 hours', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_cappuccino,     'Cappuccino',     1, 445,  445, 'served'),
    (gen_random_uuid(), ord_id, mi_caprese_panini, 'Caprese Panini', 1, 845,  845, 'served'),
    (gen_random_uuid(), ord_id, mi_espresso,       'Espresso',       1, 295,  295, 'served');

    -- Order 8: 2 days ago, completed, takeout
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, 'ORD-008', 'takeout', 'completed', 'paid', 'card', 890, 89, 979, 'Nina W.', NOW()-INTERVAL '2 days 2 hours', NOW()-INTERVAL '2 days 1 hour', NOW()-INTERVAL '2 days 1 hour', 'COUNTER');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_iced_americano, 'Iced Americano', 1, 395, 395, 'served'),
    (gen_random_uuid(), ord_id, mi_latte,          'Latte',          1, 495, 495, 'served');

    -- Order 9: yesterday, completed, dine-in table 5
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_5, 'ORD-009', 'dine_in', 'completed', 'paid', 'cash', 1685, 169, 1854, 'Tom & Jane', NOW()-INTERVAL '1 day 6 hours', NOW()-INTERVAL '1 day 5 hours', NOW()-INTERVAL '1 day 5 hours', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_latte,          'Latte',          2, 495, 990, 'served'),
    (gen_random_uuid(), ord_id, mi_croissant,      'Croissant',      1, 395, 395, 'served'),
    (gen_random_uuid(), ord_id, mi_espresso,       'Espresso',       1, 295, 295, 'served');

    -- Order 10: yesterday, completed, takeout
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, 'ORD-010', 'takeout', 'completed', 'paid', 'mobile', 1340, 134, 1474, 'Rachel G.', NOW()-INTERVAL '1 day 3 hours', NOW()-INTERVAL '1 day 2 hours', NOW()-INTERVAL '1 day 2 hours', 'ONLINE');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_frappe,         'Frappe',         1, 595, 595, 'served'),
    (gen_random_uuid(), ord_id, mi_turkey_club,    'Turkey Club',    1, 895, 895, 'served');

    -- Order 11: today, 2 hours ago, completed
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, payment_method, subtotal, tax, total, customer_name, created_at, updated_at, completed_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_1, 'ORD-011', 'dine_in', 'completed', 'paid', 'card', 940, 94, 1034, 'Kevin L.', NOW()-INTERVAL '2 hours', NOW()-INTERVAL '1 hour 30 min', NOW()-INTERVAL '1 hour 30 min', 'COUNTER');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_americano,        'Americano',        1, 345,  345, 'served'),
    (gen_random_uuid(), ord_id, mi_blueberry_scone,  'Blueberry Scone',  1, 395,  395, 'served');

    -- Order 12: today, 1 hour ago, currently being served (table 3 occupied)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, subtotal, tax, total, customer_name, created_at, updated_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_3, 'ORD-012', 'dine_in', 'served', 'pending', 1340, 134, 1474, 'Maria S.', NOW()-INTERVAL '1 hour', NOW()-INTERVAL '20 minutes', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_cappuccino,     'Cappuccino',     1, 445,  445, 'served'),
    (gen_random_uuid(), ord_id, mi_caprese_panini, 'Caprese Panini', 1, 845,  845, 'served');
    -- Set table 3 as occupied
    UPDATE tables SET status = 'occupied', current_order_id = ord_id, occupied_at = NOW()-INTERVAL '1 hour', occupied_by = 'Maria S.' WHERE id = tbl_3;

    -- Order 13: today, 45 min ago, preparing (table 6 occupied)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, subtotal, tax, total, customer_name, created_at, updated_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_6, 'ORD-013', 'dine_in', 'preparing', 'pending', 1785, 179, 1964, 'Carlos & Ana', NOW()-INTERVAL '45 minutes', NOW()-INTERVAL '30 minutes', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_latte,         'Latte',         2, 495, 990,  'preparing'),
    (gen_random_uuid(), ord_id, mi_veggie_wrap,   'Veggie Wrap',   1, 795, 795,  'pending');
    -- Set table 6 as occupied
    UPDATE tables SET status = 'occupied', current_order_id = ord_id, occupied_at = NOW()-INTERVAL '45 minutes', occupied_by = 'Carlos & Ana' WHERE id = tbl_6;

    -- Order 14: today, 15 min ago, pending (table 2 occupied)
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, table_id, order_number, type, status, payment_status, subtotal, tax, total, customer_name, created_at, updated_at, order_source) VALUES
    (ord_id, v_restaurant_id, tbl_2, 'ORD-014', 'dine_in', 'pending', 'pending', 840, 84, 924, 'Sophie R.', NOW()-INTERVAL '15 minutes', NOW()-INTERVAL '15 minutes', 'QR_SCAN');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_mocha,         'Mocha',          1, 545, 545, 'pending'),
    (gen_random_uuid(), ord_id, mi_espresso,      'Espresso',       1, 295, 295, 'pending');
    -- Set table 2 as occupied
    UPDATE tables SET status = 'occupied', current_order_id = ord_id, occupied_at = NOW()-INTERVAL '15 minutes', occupied_by = 'Sophie R.' WHERE id = tbl_2;

    -- Order 15: today, 5 min ago, pending takeout
    ord_id := gen_random_uuid();
    INSERT INTO orders (id, restaurant_id, order_number, type, status, payment_status, subtotal, tax, total, customer_name, customer_phone, created_at, updated_at, order_source) VALUES
    (ord_id, v_restaurant_id, 'ORD-015', 'takeout', 'pending', 'pending', 890, 89, 979, 'James B.', '+1-555-0123', NOW()-INTERVAL '5 minutes', NOW()-INTERVAL '5 minutes', 'PHONE');
    INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, total_price, status) VALUES
    (gen_random_uuid(), ord_id, mi_cold_brew,       'Cold Brew',       1, 495, 495, 'pending'),
    (gen_random_uuid(), ord_id, mi_chocolate_muffin, 'Chocolate Muffin',1, 345, 345, 'pending');

    RAISE NOTICE 'Seeded 15 orders with items';

    -- ========================================================================
    -- 9. TABLE SESSIONS (history for analytics)
    -- ========================================================================
    DELETE FROM table_sessions WHERE table_id IN (SELECT id FROM tables WHERE restaurant_id = v_restaurant_id);

    -- Past completed sessions
    INSERT INTO table_sessions (id, table_id, restaurant_id, customer_name, party_size, started_at, ended_at, duration_minutes, total_amount, status, created_at) VALUES
    (gen_random_uuid(), tbl_1, v_restaurant_id, 'Sarah M.',       2, NOW()-INTERVAL '6 days 3 hours',  NOW()-INTERVAL '6 days 2 hours',   60,  979,  'completed', NOW()-INTERVAL '6 days 3 hours'),
    (gen_random_uuid(), tbl_3, v_restaurant_id, 'Emma K.',        1, NOW()-INTERVAL '5 days 2 hours',  NOW()-INTERVAL '5 days 1 hour',    60,  1584, 'completed', NOW()-INTERVAL '5 days 2 hours'),
    (gen_random_uuid(), tbl_6, v_restaurant_id, 'Alex & Friends', 4, NOW()-INTERVAL '4 days 4 hours',  NOW()-INTERVAL '4 days 3 hours',   60,  3053, 'completed', NOW()-INTERVAL '4 days 4 hours'),
    (gen_random_uuid(), tbl_2, v_restaurant_id, 'John D.',        1, NOW()-INTERVAL '3 days 5 hours',  NOW()-INTERVAL '3 days 4 hours 55 min', 5,  0,    'cancelled', NOW()-INTERVAL '3 days 5 hours'),
    (gen_random_uuid(), tbl_4, v_restaurant_id, 'David R.',       1, NOW()-INTERVAL '2 days 5 hours',  NOW()-INTERVAL '2 days 4 hours',   60,  1524, 'completed', NOW()-INTERVAL '2 days 5 hours'),
    (gen_random_uuid(), tbl_5, v_restaurant_id, 'Tom & Jane',     2, NOW()-INTERVAL '1 day 6 hours',   NOW()-INTERVAL '1 day 5 hours',    60,  1854, 'completed', NOW()-INTERVAL '1 day 6 hours'),
    (gen_random_uuid(), tbl_1, v_restaurant_id, 'Kevin L.',       1, NOW()-INTERVAL '2 hours',         NOW()-INTERVAL '1 hour 30 min',    30,  1034, 'completed', NOW()-INTERVAL '2 hours');

    -- Current active sessions (tables 2, 3, 6 are occupied)
    INSERT INTO table_sessions (id, table_id, restaurant_id, customer_name, party_size, started_at, status, created_at) VALUES
    (gen_random_uuid(), tbl_3, v_restaurant_id, 'Maria S.',      1, NOW()-INTERVAL '1 hour',       'active', NOW()-INTERVAL '1 hour'),
    (gen_random_uuid(), tbl_6, v_restaurant_id, 'Carlos & Ana',  2, NOW()-INTERVAL '45 minutes',   'active', NOW()-INTERVAL '45 minutes'),
    (gen_random_uuid(), tbl_2, v_restaurant_id, 'Sophie R.',     1, NOW()-INTERVAL '15 minutes',   'active', NOW()-INTERVAL '15 minutes');

    -- Set table 4 to cleaning (just finished)
    UPDATE tables SET status = 'cleaning' WHERE id = tbl_4;

    RAISE NOTICE 'Seeded table sessions';

    -- ========================================================================
    -- 10. TABLE LOCATIONS / SECTIONS
    -- ========================================================================
    UPDATE tables SET section = 'Indoor',  location = 'Window'   WHERE table_number IN (1, 2)    AND restaurant_id = v_restaurant_id;
    UPDATE tables SET section = 'Indoor',  location = 'Center'   WHERE table_number IN (3, 4, 5) AND restaurant_id = v_restaurant_id;
    UPDATE tables SET section = 'Patio',   location = 'Outside'  WHERE table_number IN (6, 7, 8) AND restaurant_id = v_restaurant_id;
    UPDATE tables SET section = 'Bar',     location = 'Counter'  WHERE table_number IN (9, 10)   AND restaurant_id = v_restaurant_id;

    RAISE NOTICE 'Updated table sections and locations';
    RAISE NOTICE '====================================';
    RAISE NOTICE 'Full seed data complete!';
    RAISE NOTICE 'Tables: 2,3,6 occupied | 4 cleaning | rest available';
    RAISE NOTICE 'Orders: 15 total (10 completed, 1 cancelled, 1 served, 1 preparing, 2 pending)';
    RAISE NOTICE '====================================';

END $$;
