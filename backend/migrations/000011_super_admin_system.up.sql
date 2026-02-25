-- ════════════════════════════════════════════
-- Super Admin System Migration
-- ════════════════════════════════════════════

-- ════════════════════════════════════════════
-- 1. SUBSCRIPTION PLANS (static reference data)
-- ════════════════════════════════════════════

CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    max_tables INTEGER NOT NULL DEFAULT 0,
    max_staff INTEGER NOT NULL DEFAULT 0,
    max_menu_items INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_plan_name CHECK (
        name IN ('FREE','BASIC','PRO','ENTERPRISE')
    )
);

-- Seed default plans immediately
INSERT INTO subscription_plans
    (name, display_name, max_tables, max_staff, max_menu_items)
VALUES
    ('FREE',       'Free',       2,   3,   20),
    ('BASIC',      'Basic',      10,  10,  100),
    ('PRO',        'Pro',        30,  30,  500),
    ('ENTERPRISE', 'Enterprise', 0,   0,   0);

-- ════════════════════════════════════════════
-- 2. SUBSCRIPTIONS (one per restaurant)
-- ════════════════════════════════════════════

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL UNIQUE
        REFERENCES restaurants(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL
        REFERENCES subscription_plans(id),
    status VARCHAR(20) NOT NULL DEFAULT 'TRIAL',
    trial_ends_at TIMESTAMP,
    current_period_start TIMESTAMP NOT NULL DEFAULT NOW(),
    current_period_end TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_subscription_status CHECK (
        status IN ('TRIAL','ACTIVE','SUSPENDED','EXPIRED','CANCELLED')
    )
);

CREATE INDEX idx_subscriptions_restaurant
    ON subscriptions(restaurant_id);
CREATE INDEX idx_subscriptions_status
    ON subscriptions(status);

CREATE TRIGGER update_subscriptions_updated_at
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ════════════════════════════════════════════
-- 3. EXTEND RESTAURANTS TABLE
-- ════════════════════════════════════════════
-- status and deleted_at already exist from 000001_init_schema
-- Update status constraint to include new values

ALTER TABLE restaurants
    DROP CONSTRAINT restaurants_status_check;

ALTER TABLE restaurants
    ADD CONSTRAINT restaurants_status_check CHECK (
        status IN ('active','inactive','closed','pending','suspended','deleted')
    );

ALTER TABLE restaurants
    ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_restaurants_status
    ON restaurants(status)
    WHERE deleted_at IS NULL;

-- ════════════════════════════════════════════
-- 4. EXTEND USERS TABLE (security + sign-up)
-- ════════════════════════════════════════════
-- email_verified_at, failed_login_attempts, locked_until,
-- last_login_at, deleted_at already exist from earlier migrations

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS email_verification_token VARCHAR(255),
    ADD COLUMN IF NOT EXISTS email_verification_sent_at TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_verification_token
    ON users(email_verification_token)
    WHERE email_verification_token IS NOT NULL;

-- ════════════════════════════════════════════
-- 5. SUPER ADMIN USERS
-- ════════════════════════════════════════════

CREATE TABLE admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_admin_users_updated_at
    BEFORE UPDATE ON admin_users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ════════════════════════════════════════════
-- 6. IMPERSONATION TOKENS
-- ════════════════════════════════════════════

CREATE TABLE impersonation_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES admin_users(id),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id),
    target_user_id UUID NOT NULL REFERENCES users(id),
    token VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_impersonation_token
    ON impersonation_tokens(token)
    WHERE used_at IS NULL;

CREATE INDEX idx_impersonation_admin
    ON impersonation_tokens(admin_id);

CREATE INDEX idx_impersonation_expires
    ON impersonation_tokens(expires_at)
    WHERE used_at IS NULL;

-- ════════════════════════════════════════════
-- 7. AUDIT LOG
-- ════════════════════════════════════════════

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID REFERENCES admin_users(id),
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(50) NOT NULL,
    target_id UUID,
    before_state JSONB,
    after_state JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),

    CONSTRAINT valid_target_type CHECK (
        target_type IN (
            'RESTAURANT','SUBSCRIPTION','USER',
            'STAFF','IMPERSONATION'
        )
    )
);

CREATE INDEX idx_audit_admin   ON audit_logs(admin_id);
CREATE INDEX idx_audit_target  ON audit_logs(target_type, target_id);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- ════════════════════════════════════════════
-- 8. SIGN-UP RATE LIMITING
-- ════════════════════════════════════════════

CREATE TABLE signup_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET NOT NULL,
    email VARCHAR(255),
    attempted_at TIMESTAMP NOT NULL DEFAULT NOW(),
    success BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX idx_signup_ip_recent
    ON signup_attempts(ip_address, attempted_at DESC);


-- Create first super admin
-- Password: 'ChangeMe123!' hashed with bcrypt cost 12
-- REPLACE THIS HASH IN PRODUCTION
INSERT INTO admin_users (email, password_hash, full_name)
VALUES (
    'admin@yourplatform.com',
    '$2a$12$LJ3m4ys3Lk0TSwHIeOUq3OOLp.QBDkyFOjcVl/7M3oiqyGEmVx44i',
    'Platform Admin'
) ON CONFLICT (email) DO NOTHING;
