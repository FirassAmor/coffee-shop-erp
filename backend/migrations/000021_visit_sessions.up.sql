-- Visit sessions track a customer's presence at a table (one QR scan = one visit).
-- A visit expires after 45 minutes (hard) or 20 minutes of inactivity (soft).
-- Orders submitted through the public API must reference an active visit session.

CREATE TABLE IF NOT EXISTS visit_sessions (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    table_id        UUID         NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
    restaurant_id   UUID         NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    -- 64-character hex token generated with crypto/rand (32 bytes)
    token           VARCHAR(64)  NOT NULL UNIQUE,
    expires_at      TIMESTAMP    NOT NULL,
    last_active_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),

    CONSTRAINT visit_session_token_not_empty CHECK (token <> '')
);

-- Fast lookup by token (used on every order request)
CREATE UNIQUE INDEX IF NOT EXISTS idx_visit_sessions_token
    ON visit_sessions(token);

-- Tenant isolation index
CREATE INDEX IF NOT EXISTS idx_visit_sessions_restaurant
    ON visit_sessions(restaurant_id);

-- Clean-up index: find expired sessions efficiently
CREATE INDEX IF NOT EXISTS idx_visit_sessions_expires
    ON visit_sessions(expires_at);

-- Index for active sessions lookup per table
CREATE INDEX IF NOT EXISTS idx_visit_sessions_table
    ON visit_sessions(table_id);
