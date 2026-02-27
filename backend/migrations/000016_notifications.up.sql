-- 000016_notifications: Persistent notification system
CREATE TABLE notifications (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id   UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    user_id         UUID REFERENCES users(id) ON DELETE CASCADE,  -- NULL = role-broadcast
    type            VARCHAR(50) NOT NULL,        -- 'order.new', 'stock.low', etc.
    title           VARCHAR(255) NOT NULL,
    message         TEXT NOT NULL,
    severity        VARCHAR(20) NOT NULL DEFAULT 'info',  -- info | warning | critical
    target_roles    TEXT[],                       -- roles that should see this
    reference_type  VARCHAR(50),                  -- 'order', 'table', 'ingredient'
    reference_id    UUID,
    metadata        JSONB DEFAULT '{}',
    is_read         BOOLEAN NOT NULL DEFAULT false,
    read_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ
);

CREATE INDEX idx_notifications_restaurant ON notifications(restaurant_id);
CREATE INDEX idx_notifications_user ON notifications(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_notifications_unread ON notifications(restaurant_id, is_read) WHERE is_read = false;
CREATE INDEX idx_notifications_created ON notifications(restaurant_id, created_at DESC);
CREATE INDEX idx_notifications_roles ON notifications USING GIN(target_roles);
