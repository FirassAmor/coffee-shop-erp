-- Rollback Restaurant Management Migration

-- Drop triggers
DROP TRIGGER IF EXISTS trg_create_restaurant_defaults ON restaurants;

-- Drop functions
DROP FUNCTION IF EXISTS create_restaurant_defaults();
DROP FUNCTION IF EXISTS get_restaurant_limits(UUID);
DROP FUNCTION IF EXISTS is_restaurant_open(UUID, TIMESTAMP WITH TIME ZONE);
DROP FUNCTION IF EXISTS generate_unique_slug(TEXT, TEXT);

-- Drop tables in reverse order
DROP TABLE IF EXISTS restaurant_activity_log;
DROP TABLE IF EXISTS subscription_limits;
DROP TABLE IF EXISTS staff_invitations;
DROP TABLE IF EXISTS restaurant_staff;
DROP TABLE IF EXISTS special_hours;
DROP TABLE IF EXISTS business_hours;
DROP TABLE IF EXISTS restaurant_settings;

-- Remove columns from restaurants table
ALTER TABLE restaurants 
DROP COLUMN IF EXISTS metadata,
DROP COLUMN IF EXISTS features_enabled,
DROP COLUMN IF EXISTS onboarding_step,
DROP COLUMN IF EXISTS onboarding_completed,
DROP COLUMN IF EXISTS is_active,
DROP COLUMN IF EXISTS max_staff_count,
DROP COLUMN IF EXISTS table_count,
DROP COLUMN IF EXISTS trial_ends_at,
DROP COLUMN IF EXISTS subscription_expires_at,
DROP COLUMN IF EXISTS subscription_status,
DROP COLUMN IF EXISTS subscription_tier,
DROP COLUMN IF EXISTS service_charge_rate,
DROP COLUMN IF EXISTS longitude,
DROP COLUMN IF EXISTS latitude,
DROP COLUMN IF EXISTS country,
DROP COLUMN IF EXISTS zip_code,
DROP COLUMN IF EXISTS state,
DROP COLUMN IF EXISTS city,
DROP COLUMN IF EXISTS address_line2,
DROP COLUMN IF EXISTS address_line1,
DROP COLUMN IF EXISTS website,
DROP COLUMN IF EXISTS cover_image_url,
DROP COLUMN IF EXISTS logo_url;

-- Drop indexes
DROP INDEX IF EXISTS idx_restaurants_search;
DROP INDEX IF EXISTS idx_restaurants_location;
DROP INDEX IF EXISTS idx_restaurants_city_state;
DROP INDEX IF EXISTS idx_restaurants_is_active;
DROP INDEX IF EXISTS idx_restaurants_subscription_tier;
DROP INDEX IF EXISTS idx_restaurants_status;
DROP INDEX IF EXISTS idx_restaurants_slug;
DROP INDEX IF EXISTS idx_restaurants_owner_id;

-- Drop constraint
ALTER TABLE restaurants DROP CONSTRAINT IF EXISTS restaurants_slug_unique;

-- Drop enums
DROP TYPE IF EXISTS staff_role;
DROP TYPE IF EXISTS subscription_status;
DROP TYPE IF EXISTS subscription_tier;
