ALTER TABLE orders
    ADD COLUMN paid_at TIMESTAMP,
    ADD COLUMN paid_by_id UUID REFERENCES users(id),
    ADD COLUMN payment_amount BIGINT;

CREATE INDEX idx_orders_paid ON orders(restaurant_id, paid_at) WHERE paid_at IS NOT NULL AND deleted_at IS NULL;
