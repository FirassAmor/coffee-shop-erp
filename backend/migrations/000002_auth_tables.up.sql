-- Authentication Tables Migration
-- Adds refresh_tokens, login_attempts, and password_reset_tokens tables
-- Also adds missing columns to users table for security features

-- Add security columns to users table if they don't exist
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP WITH TIME ZONE;

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

-- Create index on role for filtering
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- Create index on restaurant_id for tenant queries
CREATE INDEX IF NOT EXISTS idx_users_restaurant_id ON users (restaurant_id) WHERE restaurant_id IS NOT NULL;

-- ============================================================================
-- Refresh Tokens Table
-- Stores hashed refresh tokens for token management and revocation
-- ============================================================================
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL, -- SHA-256 hash of the token
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    ip_address VARCHAR(45), -- IPv6 can be up to 45 chars
    user_agent TEXT,
    device_info JSONB, -- Additional device metadata
    
    CONSTRAINT refresh_tokens_token_hash_unique UNIQUE (token_hash)
);

-- Index for looking up tokens by hash
CREATE INDEX idx_refresh_tokens_token_hash ON refresh_tokens (token_hash) WHERE revoked_at IS NULL;

-- Index for finding user's active tokens
CREATE INDEX idx_refresh_tokens_user_active ON refresh_tokens (user_id, expires_at) WHERE revoked_at IS NULL;

-- Index for cleanup of expired tokens
CREATE INDEX idx_refresh_tokens_expires_at ON refresh_tokens (expires_at) WHERE revoked_at IS NULL;

-- ============================================================================
-- Login Attempts Table
-- Tracks login attempts for security monitoring and rate limiting
-- ============================================================================
CREATE TABLE IF NOT EXISTS login_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45) NOT NULL,
    success BOOLEAN NOT NULL,
    attempted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    failure_reason VARCHAR(100),
    user_agent TEXT,
    
    -- Store geolocation if available
    country_code VARCHAR(2),
    city VARCHAR(100)
);

-- Index for rate limiting by IP
CREATE INDEX idx_login_attempts_ip_time ON login_attempts (ip_address, attempted_at DESC);

-- Index for rate limiting by email
CREATE INDEX idx_login_attempts_email_time ON login_attempts (LOWER(email), attempted_at DESC);

-- Index for failed attempts analysis
CREATE INDEX idx_login_attempts_failed ON login_attempts (attempted_at DESC) WHERE success = false;

-- Partition-ready index (for future scaling)
CREATE INDEX idx_login_attempts_attempted_at ON login_attempts (attempted_at DESC);

-- ============================================================================
-- Password Reset Tokens Table
-- Stores hashed password reset tokens with expiration
-- ============================================================================
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL, -- SHA-256 hash of the token
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    ip_address VARCHAR(45),
    
    CONSTRAINT password_reset_tokens_hash_unique UNIQUE (token_hash)
);

-- Index for looking up tokens
CREATE INDEX idx_password_reset_tokens_hash ON password_reset_tokens (token_hash) WHERE used_at IS NULL;

-- Index for finding user's pending resets
CREATE INDEX idx_password_reset_tokens_user ON password_reset_tokens (user_id, created_at DESC);

-- Index for cleanup
CREATE INDEX idx_password_reset_tokens_expires ON password_reset_tokens (expires_at) WHERE used_at IS NULL;

-- ============================================================================
-- Email Verification Tokens Table
-- Stores hashed email verification tokens
-- ============================================================================
CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    
    CONSTRAINT email_verification_tokens_hash_unique UNIQUE (token_hash)
);

-- Index for looking up tokens
CREATE INDEX idx_email_verification_tokens_hash ON email_verification_tokens (token_hash) WHERE used_at IS NULL;

-- ============================================================================
-- User Sessions Table (Optional - for tracking active sessions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_id UUID REFERENCES refresh_tokens(id) ON DELETE SET NULL,
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT,
    device_name VARCHAR(100),
    last_active_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    
    -- Session metadata
    is_mobile BOOLEAN DEFAULT false,
    browser VARCHAR(50),
    os VARCHAR(50)
);

-- Index for user's active sessions
CREATE INDEX idx_user_sessions_user_active ON user_sessions (user_id, last_active_at DESC) WHERE ended_at IS NULL;

-- ============================================================================
-- Functions
-- ============================================================================

-- Function to clean up expired tokens (run via cron job)
CREATE OR REPLACE FUNCTION cleanup_expired_tokens()
RETURNS void AS $$
BEGIN
    -- Delete expired refresh tokens
    DELETE FROM refresh_tokens 
    WHERE expires_at < NOW() - INTERVAL '7 days';
    
    -- Delete old revoked refresh tokens
    DELETE FROM refresh_tokens 
    WHERE revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '30 days';
    
    -- Delete expired password reset tokens
    DELETE FROM password_reset_tokens 
    WHERE expires_at < NOW() - INTERVAL '1 day';
    
    -- Delete used password reset tokens older than 30 days
    DELETE FROM password_reset_tokens 
    WHERE used_at IS NOT NULL AND used_at < NOW() - INTERVAL '30 days';
    
    -- Delete expired email verification tokens
    DELETE FROM email_verification_tokens 
    WHERE expires_at < NOW() - INTERVAL '7 days';
    
    -- Delete old login attempts (keep 90 days for analysis)
    DELETE FROM login_attempts 
    WHERE attempted_at < NOW() - INTERVAL '90 days';
    
    -- End stale sessions
    UPDATE user_sessions 
    SET ended_at = NOW() 
    WHERE ended_at IS NULL 
    AND last_active_at < NOW() - INTERVAL '30 days';
END;
$$ LANGUAGE plpgsql;

-- Function to check if user is locked
CREATE OR REPLACE FUNCTION is_user_locked(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_locked_until TIMESTAMP WITH TIME ZONE;
BEGIN
    SELECT locked_until INTO v_locked_until
    FROM users
    WHERE id = p_user_id;
    
    IF v_locked_until IS NOT NULL AND v_locked_until > NOW() THEN
        RETURN true;
    END IF;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql;

-- Function to increment failed login attempts
CREATE OR REPLACE FUNCTION increment_failed_login(p_user_id UUID, p_lockout_threshold INTEGER DEFAULT 5, p_lockout_duration INTERVAL DEFAULT '30 minutes')
RETURNS void AS $$
DECLARE
    v_attempts INTEGER;
BEGIN
    UPDATE users 
    SET 
        failed_login_attempts = failed_login_attempts + 1,
        updated_at = NOW()
    WHERE id = p_user_id
    RETURNING failed_login_attempts INTO v_attempts;
    
    -- Lock account if threshold exceeded
    IF v_attempts >= p_lockout_threshold THEN
        UPDATE users 
        SET locked_until = NOW() + p_lockout_duration
        WHERE id = p_user_id;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to reset failed login attempts on successful login
CREATE OR REPLACE FUNCTION reset_failed_login(p_user_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE users 
    SET 
        failed_login_attempts = 0,
        locked_until = NULL,
        last_login_at = NOW(),
        updated_at = NOW()
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Comments for documentation
-- ============================================================================
COMMENT ON TABLE refresh_tokens IS 'Stores hashed refresh tokens for JWT authentication';
COMMENT ON TABLE login_attempts IS 'Audit log of all login attempts for security monitoring';
COMMENT ON TABLE password_reset_tokens IS 'Stores password reset tokens with expiration';
COMMENT ON TABLE email_verification_tokens IS 'Stores email verification tokens';
COMMENT ON TABLE user_sessions IS 'Tracks active user sessions across devices';

COMMENT ON COLUMN refresh_tokens.token_hash IS 'SHA-256 hash of the refresh token';
COMMENT ON COLUMN users.failed_login_attempts IS 'Counter for consecutive failed login attempts';
COMMENT ON COLUMN users.locked_until IS 'Timestamp until which the account is locked';
