-- Seed Super Admin System
-- Run after migration 000011_super_admin_system.up.sql

-- Create first super admin
-- Password: 'ChangeMe123!' hashed with bcrypt cost 12
-- REPLACE THIS HASH IN PRODUCTION
INSERT INTO admin_users (email, password_hash, full_name)
VALUES (
    'admin@yourplatform.com',
    '$2a$12$LJ3m4ys3Lk0TSwHIeOUq3OOLp.QBDkyFOjcVl/7M3oiqyGEmVx44i',
    'Platform Admin'
) ON CONFLICT (email) DO NOTHING;

-- Backfill subscriptions for existing restaurants
-- Assigns FREE plan with 14-day trial to any restaurant without a subscription
INSERT INTO subscriptions (restaurant_id, plan_id, status, trial_ends_at)
SELECT
    r.id,
    (SELECT id FROM subscription_plans WHERE name = 'FREE'),
    'TRIAL',
    NOW() + INTERVAL '14 days'
FROM restaurants r
WHERE NOT EXISTS (
    SELECT 1 FROM subscriptions s WHERE s.restaurant_id = r.id
);
