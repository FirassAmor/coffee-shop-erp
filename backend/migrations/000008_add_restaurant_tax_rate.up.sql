-- Add missing tax_rate column to restaurants table
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS tax_rate NUMERIC(5,2) DEFAULT 0.00;
