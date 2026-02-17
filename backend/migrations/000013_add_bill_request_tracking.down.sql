DROP INDEX IF EXISTS idx_orders_bill_pending;

ALTER TABLE orders
    DROP COLUMN IF EXISTS bill_requested_at,
    DROP COLUMN IF EXISTS bill_acknowledged_at,
    DROP COLUMN IF EXISTS bill_acknowledged_by_id;
