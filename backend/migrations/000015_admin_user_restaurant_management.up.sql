-- ════════════════════════════════════════════
-- Admin User & Restaurant Management Migration
-- ════════════════════════════════════════════

-- 1. Add OWNER to staff_role enum (must be outside transaction for enums)
ALTER TYPE staff_role ADD VALUE IF NOT EXISTS 'OWNER';

-- 2. Make restaurants.owner_id nullable (restaurants can exist without an owner)
ALTER TABLE restaurants ALTER COLUMN owner_id DROP NOT NULL;

-- 3. Add type column to restaurants
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS type VARCHAR(50) NOT NULL DEFAULT 'coffee_shop';

-- 4. Update audit_logs target_type constraint to allow ADMIN_USER
ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS valid_target_type;
ALTER TABLE audit_logs ADD CONSTRAINT valid_target_type CHECK (
    target_type IN (
        'RESTAURANT', 'SUBSCRIPTION', 'USER',
        'STAFF', 'IMPERSONATION', 'ADMIN_USER'
    )
);
