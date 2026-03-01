DROP INDEX IF EXISTS idx_claims_menu_item_id;
ALTER TABLE claims DROP COLUMN IF EXISTS menu_item_name;
ALTER TABLE claims DROP COLUMN IF EXISTS menu_item_id;
