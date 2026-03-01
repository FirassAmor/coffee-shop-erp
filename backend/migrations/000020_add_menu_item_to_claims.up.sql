ALTER TABLE claims ADD COLUMN menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL;
ALTER TABLE claims ADD COLUMN menu_item_name VARCHAR(255) DEFAULT '';

CREATE INDEX idx_claims_menu_item_id ON claims(menu_item_id) WHERE menu_item_id IS NOT NULL;
