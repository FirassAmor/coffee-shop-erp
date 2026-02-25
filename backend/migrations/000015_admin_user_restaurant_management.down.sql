-- ════════════════════════════════════════════
-- Rollback: Admin User & Restaurant Management
-- ════════════════════════════════════════════

-- Restore original audit_logs constraint
ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS valid_target_type;
ALTER TABLE audit_logs ADD CONSTRAINT valid_target_type CHECK (
    target_type IN (
        'RESTAURANT', 'SUBSCRIPTION', 'USER',
        'STAFF', 'IMPERSONATION'
    )
);

-- Remove type column from restaurants
ALTER TABLE restaurants DROP COLUMN IF EXISTS type;

-- Make owner_id NOT NULL again (will fail if any NULL values exist)
ALTER TABLE restaurants ALTER COLUMN owner_id SET NOT NULL;

-- Note: Cannot remove OWNER from staff_role enum in PostgreSQL.
-- Enum values cannot be removed once added. This is a known PostgreSQL limitation.
