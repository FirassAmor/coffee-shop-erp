-- Restaurant Management Migration
-- Adds restaurant settings, business hours, and staff management tables

-- ============================================================================
-- Subscription and Status Enums
-- ============================================================================

-- Add subscription tier enum if not exists
DO $$ BEGIN
    CREATE TYPE subscription_tier AS ENUM ('FREE', 'BASIC', 'PREMIUM', 'ENTERPRISE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add subscription status enum if not exists
DO $$ BEGIN
    CREATE TYPE subscription_status AS ENUM ('ACTIVE', 'SUSPENDED', 'CANCELLED', 'TRIAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Add staff role enum if not exists
DO $$ BEGIN
    CREATE TYPE staff_role AS ENUM ('MANAGER', 'STAFF', 'KITCHEN', 'CASHIER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- Update Restaurants Table
-- ============================================================================

-- Add new columns to restaurants table
ALTER TABLE restaurants 
ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500),
ADD COLUMN IF NOT EXISTS cover_image_url VARCHAR(500),
ADD COLUMN IF NOT EXISTS website VARCHAR(255),
ADD COLUMN IF NOT EXISTS address_line1 VARCHAR(255),
ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255),
ADD COLUMN IF NOT EXISTS city VARCHAR(100),
ADD COLUMN IF NOT EXISTS state VARCHAR(100),
ADD COLUMN IF NOT EXISTS zip_code VARCHAR(20),
ADD COLUMN IF NOT EXISTS country VARCHAR(2) DEFAULT 'US',
ADD COLUMN IF NOT EXISTS latitude DECIMAL(10, 8),
ADD COLUMN IF NOT EXISTS longitude DECIMAL(11, 8),
ADD COLUMN IF NOT EXISTS service_charge_rate DECIMAL(5, 2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS subscription_tier subscription_tier DEFAULT 'FREE',
ADD COLUMN IF NOT EXISTS subscription_status subscription_status DEFAULT 'TRIAL',
ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS table_count INTEGER DEFAULT 10,
ADD COLUMN IF NOT EXISTS max_staff_count INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS onboarding_step INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS features_enabled JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add unique constraint on slug if not exists
DO $$ BEGIN
    ALTER TABLE restaurants ADD CONSTRAINT restaurants_slug_unique UNIQUE (slug);
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_restaurants_owner_id ON restaurants (owner_id);
CREATE INDEX IF NOT EXISTS idx_restaurants_slug ON restaurants (slug);
CREATE INDEX IF NOT EXISTS idx_restaurants_status ON restaurants (status);
CREATE INDEX IF NOT EXISTS idx_restaurants_subscription_tier ON restaurants (subscription_tier);
CREATE INDEX IF NOT EXISTS idx_restaurants_is_active ON restaurants (is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_restaurants_city_state ON restaurants (city, state);
CREATE INDEX IF NOT EXISTS idx_restaurants_location ON restaurants (latitude, longitude) WHERE latitude IS NOT NULL;

-- Full-text search index for name and description
CREATE INDEX IF NOT EXISTS idx_restaurants_search ON restaurants USING gin(
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))
);

-- ============================================================================
-- Restaurant Settings Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS restaurant_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    
    -- Ordering Settings
    allow_online_ordering BOOLEAN DEFAULT true,
    require_customer_info BOOLEAN DEFAULT false,
    auto_accept_orders BOOLEAN DEFAULT true,
    enable_table_service BOOLEAN DEFAULT true,
    enable_takeout BOOLEAN DEFAULT false,
    enable_delivery BOOLEAN DEFAULT false,
    
    -- Order Limits
    minimum_order_amount DECIMAL(10, 2) DEFAULT 0.00,
    max_items_per_order INTEGER DEFAULT 50,
    order_preparation_time INTEGER DEFAULT 15, -- minutes
    max_orders_per_hour INTEGER DEFAULT 100,
    
    -- Tips and Payments
    enable_tips BOOLEAN DEFAULT true,
    suggested_tip_percentages JSONB DEFAULT '[15, 18, 20, 25]',
    enable_split_payment BOOLEAN DEFAULT false,
    enable_cash_payment BOOLEAN DEFAULT true,
    enable_card_payment BOOLEAN DEFAULT true,
    
    -- Receipt and Display
    receipt_header_text TEXT,
    receipt_footer_text TEXT,
    receipt_show_logo BOOLEAN DEFAULT true,
    receipt_show_address BOOLEAN DEFAULT true,
    
    -- Notifications
    notify_new_order_email BOOLEAN DEFAULT true,
    notify_new_order_sms BOOLEAN DEFAULT false,
    notify_order_ready_customer BOOLEAN DEFAULT true,
    notification_sound BOOLEAN DEFAULT true,
    
    -- Kitchen Display
    kitchen_display_enabled BOOLEAN DEFAULT true,
    kitchen_display_columns INTEGER DEFAULT 3,
    kitchen_display_auto_print BOOLEAN DEFAULT false,
    
    -- Loyalty Program
    enable_loyalty_program BOOLEAN DEFAULT false,
    loyalty_points_per_dollar INTEGER DEFAULT 1,
    loyalty_points_redemption_rate DECIMAL(5, 2) DEFAULT 0.01, -- dollars per point
    
    -- QR Code Settings
    qr_code_style VARCHAR(20) DEFAULT 'default',
    qr_code_logo_enabled BOOLEAN DEFAULT true,
    qr_code_color VARCHAR(7) DEFAULT '#000000',
    
    -- Advanced Settings
    custom_css TEXT,
    custom_domain VARCHAR(255),
    api_key_enabled BOOLEAN DEFAULT false,
    webhook_url VARCHAR(500),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT restaurant_settings_restaurant_unique UNIQUE (restaurant_id)
);

-- Index for restaurant settings lookup
CREATE INDEX IF NOT EXISTS idx_restaurant_settings_restaurant ON restaurant_settings (restaurant_id);

-- ============================================================================
-- Business Hours Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS business_hours (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6), -- 0 = Sunday
    is_open BOOLEAN DEFAULT true,
    open_time TIME NOT NULL DEFAULT '09:00',
    close_time TIME NOT NULL DEFAULT '21:00',
    break_start TIME, -- Optional break time
    break_end TIME,
    notes VARCHAR(255), -- e.g., "Kitchen closes 30 min early"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT business_hours_restaurant_day_unique UNIQUE (restaurant_id, day_of_week),
    CONSTRAINT business_hours_times_valid CHECK (
        (NOT is_open) OR (open_time < close_time)
    ),
    CONSTRAINT business_hours_break_valid CHECK (
        (break_start IS NULL AND break_end IS NULL) OR
        (break_start IS NOT NULL AND break_end IS NOT NULL AND break_start < break_end)
    )
);

-- Index for business hours lookup
CREATE INDEX IF NOT EXISTS idx_business_hours_restaurant ON business_hours (restaurant_id);
CREATE INDEX IF NOT EXISTS idx_business_hours_day ON business_hours (restaurant_id, day_of_week);

-- ============================================================================
-- Special Hours Table (Holidays, Events)
-- ============================================================================

CREATE TABLE IF NOT EXISTS special_hours (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    is_closed BOOLEAN DEFAULT false,
    open_time TIME,
    close_time TIME,
    reason VARCHAR(255), -- e.g., "Christmas Day", "Private Event"
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT special_hours_restaurant_date_unique UNIQUE (restaurant_id, date),
    CONSTRAINT special_hours_times_valid CHECK (
        is_closed OR (open_time IS NOT NULL AND close_time IS NOT NULL AND open_time < close_time)
    )
);

-- Index for special hours lookup
CREATE INDEX IF NOT EXISTS idx_special_hours_restaurant_date ON special_hours (restaurant_id, date);

-- ============================================================================
-- Restaurant Staff Table (Junction)
-- ============================================================================

CREATE TABLE IF NOT EXISTS restaurant_staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role staff_role NOT NULL DEFAULT 'STAFF',
    permissions JSONB DEFAULT '{}', -- Additional fine-grained permissions
    is_primary BOOLEAN DEFAULT false, -- Primary contact for this restaurant
    can_manage_orders BOOLEAN DEFAULT true,
    can_manage_menu BOOLEAN DEFAULT false,
    can_manage_tables BOOLEAN DEFAULT false,
    can_view_reports BOOLEAN DEFAULT false,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    assigned_by UUID REFERENCES users(id),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT restaurant_staff_unique UNIQUE (restaurant_id, user_id)
);

-- Indexes for staff lookup
CREATE INDEX IF NOT EXISTS idx_restaurant_staff_restaurant ON restaurant_staff (restaurant_id);
CREATE INDEX IF NOT EXISTS idx_restaurant_staff_user ON restaurant_staff (user_id);
CREATE INDEX IF NOT EXISTS idx_restaurant_staff_role ON restaurant_staff (restaurant_id, role);

-- ============================================================================
-- Staff Invitations Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS staff_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role staff_role NOT NULL DEFAULT 'STAFF',
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    invited_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT staff_invitations_token_unique UNIQUE (token_hash)
);

-- Index for invitation lookup
CREATE INDEX IF NOT EXISTS idx_staff_invitations_email ON staff_invitations (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_staff_invitations_token ON staff_invitations (token_hash) WHERE accepted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_staff_invitations_restaurant ON staff_invitations (restaurant_id);

-- ============================================================================
-- Subscription Limits Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS subscription_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tier subscription_tier NOT NULL UNIQUE,
    max_tables INTEGER NOT NULL,
    max_staff INTEGER NOT NULL,
    max_menu_items INTEGER NOT NULL,
    max_orders_per_month INTEGER, -- NULL = unlimited
    max_storage_mb INTEGER NOT NULL,
    features JSONB NOT NULL DEFAULT '{}',
    price_monthly DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    price_yearly DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default subscription limits
INSERT INTO subscription_limits (tier, max_tables, max_staff, max_menu_items, max_orders_per_month, max_storage_mb, features, price_monthly, price_yearly)
VALUES 
    ('FREE', 5, 2, 25, 100, 50, 
     '{"online_ordering": false, "delivery": false, "loyalty_program": false, "api_access": false, "custom_domain": false, "white_label": false, "priority_support": false}',
     0.00, 0.00),
    ('BASIC', 20, 10, 100, 1000, 500,
     '{"online_ordering": true, "delivery": false, "loyalty_program": false, "api_access": false, "custom_domain": false, "white_label": false, "priority_support": false}',
     29.99, 299.99),
    ('PREMIUM', 100, 50, 500, NULL, 2000,
     '{"online_ordering": true, "delivery": true, "loyalty_program": true, "api_access": true, "custom_domain": false, "white_label": false, "priority_support": true}',
     79.99, 799.99),
    ('ENTERPRISE', -1, -1, -1, NULL, -1, -- -1 = unlimited
     '{"online_ordering": true, "delivery": true, "loyalty_program": true, "api_access": true, "custom_domain": true, "white_label": true, "priority_support": true}',
     199.99, 1999.99)
ON CONFLICT (tier) DO UPDATE SET
    max_tables = EXCLUDED.max_tables,
    max_staff = EXCLUDED.max_staff,
    max_menu_items = EXCLUDED.max_menu_items,
    max_orders_per_month = EXCLUDED.max_orders_per_month,
    max_storage_mb = EXCLUDED.max_storage_mb,
    features = EXCLUDED.features,
    price_monthly = EXCLUDED.price_monthly,
    price_yearly = EXCLUDED.price_yearly,
    updated_at = NOW();

-- ============================================================================
-- Restaurant Activity Log
-- ============================================================================

CREATE TABLE IF NOT EXISTS restaurant_activity_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for activity log
CREATE INDEX IF NOT EXISTS idx_restaurant_activity_restaurant ON restaurant_activity_log (restaurant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_restaurant_activity_user ON restaurant_activity_log (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_restaurant_activity_action ON restaurant_activity_log (restaurant_id, action);

-- ============================================================================
-- Functions
-- ============================================================================

-- Function to generate unique slug
CREATE OR REPLACE FUNCTION generate_unique_slug(base_name TEXT, existing_slug TEXT DEFAULT NULL)
RETURNS TEXT AS $$
DECLARE
    base_slug TEXT;
    final_slug TEXT;
    counter INTEGER := 0;
BEGIN
    -- If existing slug provided and still unique, return it
    IF existing_slug IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM restaurants WHERE slug = existing_slug) THEN
            RETURN existing_slug;
        END IF;
    END IF;
    
    -- Generate base slug from name
    base_slug := LOWER(REGEXP_REPLACE(TRIM(base_name), '[^a-zA-Z0-9]+', '-', 'g'));
    base_slug := REGEXP_REPLACE(base_slug, '^-|-$', '', 'g'); -- Trim leading/trailing hyphens
    base_slug := SUBSTRING(base_slug FROM 1 FOR 50); -- Limit length
    
    final_slug := base_slug;
    
    -- Find unique slug
    WHILE EXISTS (SELECT 1 FROM restaurants WHERE slug = final_slug) LOOP
        counter := counter + 1;
        final_slug := base_slug || '-' || counter;
    END LOOP;
    
    RETURN final_slug;
END;
$$ LANGUAGE plpgsql;

-- Function to check if restaurant is open
CREATE OR REPLACE FUNCTION is_restaurant_open(
    p_restaurant_id UUID,
    p_check_time TIMESTAMP WITH TIME ZONE DEFAULT NOW()
)
RETURNS BOOLEAN AS $$
DECLARE
    v_timezone TEXT;
    v_local_time TIMESTAMP;
    v_day_of_week INTEGER;
    v_current_time TIME;
    v_is_open BOOLEAN;
    v_special RECORD;
    v_hours RECORD;
BEGIN
    -- Get restaurant timezone
    SELECT timezone INTO v_timezone FROM restaurants WHERE id = p_restaurant_id;
    IF v_timezone IS NULL THEN
        v_timezone := 'America/New_York';
    END IF;
    
    -- Convert to local time
    v_local_time := p_check_time AT TIME ZONE v_timezone;
    v_day_of_week := EXTRACT(DOW FROM v_local_time)::INTEGER;
    v_current_time := v_local_time::TIME;
    
    -- Check for special hours first
    SELECT * INTO v_special 
    FROM special_hours 
    WHERE restaurant_id = p_restaurant_id 
      AND date = v_local_time::DATE;
    
    IF FOUND THEN
        IF v_special.is_closed THEN
            RETURN false;
        END IF;
        RETURN v_current_time BETWEEN v_special.open_time AND v_special.close_time;
    END IF;
    
    -- Check regular business hours
    SELECT * INTO v_hours
    FROM business_hours
    WHERE restaurant_id = p_restaurant_id
      AND day_of_week = v_day_of_week;
    
    IF NOT FOUND OR NOT v_hours.is_open THEN
        RETURN false;
    END IF;
    
    -- Check if current time is within open hours (excluding break time)
    IF v_current_time BETWEEN v_hours.open_time AND v_hours.close_time THEN
        -- Check if we're in break time
        IF v_hours.break_start IS NOT NULL AND v_hours.break_end IS NOT NULL THEN
            IF v_current_time BETWEEN v_hours.break_start AND v_hours.break_end THEN
                RETURN false;
            END IF;
        END IF;
        RETURN true;
    END IF;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql;

-- Function to get subscription limits for a restaurant
CREATE OR REPLACE FUNCTION get_restaurant_limits(p_restaurant_id UUID)
RETURNS TABLE (
    max_tables INTEGER,
    max_staff INTEGER,
    max_menu_items INTEGER,
    max_orders_per_month INTEGER,
    max_storage_mb INTEGER,
    features JSONB
) AS $$
BEGIN
    RETURN QUERY
    SELECT sl.max_tables, sl.max_staff, sl.max_menu_items, 
           sl.max_orders_per_month, sl.max_storage_mb, sl.features
    FROM restaurants r
    JOIN subscription_limits sl ON sl.tier = r.subscription_tier
    WHERE r.id = p_restaurant_id;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create default settings and business hours on restaurant creation
CREATE OR REPLACE FUNCTION create_restaurant_defaults()
RETURNS TRIGGER AS $$
BEGIN
    -- Create default settings
    INSERT INTO restaurant_settings (restaurant_id)
    VALUES (NEW.id)
    ON CONFLICT (restaurant_id) DO NOTHING;
    
    -- Create default business hours (Mon-Sun 9am-9pm)
    FOR i IN 0..6 LOOP
        INSERT INTO business_hours (restaurant_id, day_of_week, is_open, open_time, close_time)
        VALUES (NEW.id, i, true, '09:00', '21:00')
        ON CONFLICT (restaurant_id, day_of_week) DO NOTHING;
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger
DROP TRIGGER IF EXISTS trg_create_restaurant_defaults ON restaurants;
CREATE TRIGGER trg_create_restaurant_defaults
    AFTER INSERT ON restaurants
    FOR EACH ROW
    EXECUTE FUNCTION create_restaurant_defaults();

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE restaurant_settings IS 'Per-restaurant configuration settings';
COMMENT ON TABLE business_hours IS 'Regular weekly business hours for restaurants';
COMMENT ON TABLE special_hours IS 'Holiday and special event hours overrides';
COMMENT ON TABLE restaurant_staff IS 'Staff assignments to restaurants with roles';
COMMENT ON TABLE staff_invitations IS 'Pending staff invitations via email';
COMMENT ON TABLE subscription_limits IS 'Feature and usage limits per subscription tier';
COMMENT ON TABLE restaurant_activity_log IS 'Audit log of restaurant management actions';

COMMENT ON FUNCTION generate_unique_slug IS 'Generates a URL-friendly unique slug from a restaurant name';
COMMENT ON FUNCTION is_restaurant_open IS 'Checks if a restaurant is currently open based on business hours';
COMMENT ON FUNCTION get_restaurant_limits IS 'Returns the subscription limits for a restaurant';
