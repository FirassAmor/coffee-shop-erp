-- Rollback Authentication Tables Migration

-- Drop functions
DROP FUNCTION IF EXISTS reset_failed_login(UUID);
DROP FUNCTION IF EXISTS increment_failed_login(UUID, INTEGER, INTERVAL);
DROP FUNCTION IF EXISTS is_user_locked(UUID);
DROP FUNCTION IF EXISTS cleanup_expired_tokens();

-- Drop tables in reverse order of creation (respecting foreign keys)
DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS email_verification_tokens;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS refresh_tokens;

-- Remove security columns from users table
ALTER TABLE users 
DROP COLUMN IF EXISTS locked_until,
DROP COLUMN IF EXISTS failed_login_attempts,
DROP COLUMN IF EXISTS last_login_at,
DROP COLUMN IF EXISTS email_verified_at,
DROP COLUMN IF EXISTS is_email_verified;

-- Drop indexes
DROP INDEX IF EXISTS idx_users_restaurant_id;
DROP INDEX IF EXISTS idx_users_role;
DROP INDEX IF EXISTS idx_users_email_lower;
