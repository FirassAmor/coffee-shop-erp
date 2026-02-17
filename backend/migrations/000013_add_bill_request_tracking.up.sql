-- Add bill request tracking to orders table
ALTER TABLE orders
    ADD COLUMN bill_requested_at TIMESTAMP,
    ADD COLUMN bill_acknowledged_at TIMESTAMP,
    ADD COLUMN bill_acknowledged_by_id UUID REFERENCES users(id);

-- Index for fast "pending bill requests" queries
CREATE INDEX idx_orders_bill_pending
    ON orders(restaurant_id, bill_requested_at)
    WHERE bill_requested_at IS NOT NULL
      AND bill_acknowledged_at IS NULL
      AND deleted_at IS NULL;

COMMENT ON COLUMN orders.bill_requested_at IS
    'When customer requested the bill from QR page';
COMMENT ON COLUMN orders.bill_acknowledged_at IS
    'When staff acknowledged the bill request';
COMMENT ON COLUMN orders.bill_acknowledged_by_id IS
    'Which staff member acknowledged the request';
