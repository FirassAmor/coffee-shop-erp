-- Reverse of 000011_super_admin_system.up.sql

DROP TABLE IF EXISTS signup_attempts;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS impersonation_tokens;
DROP TABLE IF EXISTS admin_users;

-- Remove indexes added to users
DROP INDEX IF EXISTS idx_users_verification_token;

-- Remove columns added to users
ALTER TABLE users
    DROP COLUMN IF EXISTS email_verification_token,
    DROP COLUMN IF EXISTS email_verification_sent_at;

-- Remove columns and restore original constraint on restaurants
DROP INDEX IF EXISTS idx_restaurants_status;

ALTER TABLE restaurants
    DROP COLUMN IF EXISTS suspended_at,
    DROP COLUMN IF EXISTS suspended_reason;

ALTER TABLE restaurants
    DROP CONSTRAINT restaurants_status_check;

ALTER TABLE restaurants
    ADD CONSTRAINT restaurants_status_check CHECK (
        status IN ('active', 'inactive', 'closed')
    );

-- Drop subscription tables
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS subscription_plans;
