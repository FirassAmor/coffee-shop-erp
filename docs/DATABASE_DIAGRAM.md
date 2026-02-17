# Database Table Diagram

Full schema reference for the Coffee Shop ERP multi-tenant database. All tenant-scoped tables include a `restaurant_id` foreign key for row-level isolation.

---

## Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram

    %% ===== CORE TENANCY =====

    restaurants {
        uuid id PK
        uuid owner_id FK
        varchar name
        varchar slug UK
        text description
        text address
        varchar city
        varchar state
        varchar zip_code
        varchar country
        varchar phone
        varchar email
        text website
        text logo
        text cover_image
        varchar currency
        varchar timezone
        varchar status
        jsonb settings
        numeric tax_rate
        subscription_tier subscription_tier
        subscription_status subscription_status
        timestamp subscription_expires_at
        timestamp trial_ends_at
        boolean is_active
        boolean onboarding_completed
        integer onboarding_step
        jsonb features_enabled
        jsonb metadata
        timestamp suspended_at
        text suspended_reason
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar first_name
        varchar last_name
        varchar phone
        text avatar
        varchar role
        varchar status
        uuid restaurant_id FK
        boolean is_email_verified
        timestamp email_verified_at
        integer failed_login_attempts
        timestamp locked_until
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    restaurants ||--o{ users : "owner_id / restaurant_id"

    %% ===== MENU SYSTEM =====

    menu_categories {
        uuid id PK
        uuid restaurant_id FK
        varchar name
        text description
        text image
        integer sort_order
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    menu_items {
        uuid id PK
        uuid category_id FK
        varchar name
        text description
        bigint price
        text image
        integer sort_order
        boolean is_available
        boolean is_featured
        integer prep_time
        integer calories
        text_arr allergens
        text_arr tags
        varchar unavailability_reason
        timestamp last_availability_check
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    menu_item_variants {
        uuid id PK
        uuid item_id FK
        varchar name
        bigint price_diff
        boolean is_default
        integer sort_order
        timestamp created_at
        timestamp updated_at
    }

    menu_item_options {
        uuid id PK
        uuid item_id FK
        varchar name
        bigint price
        boolean is_multiple
        integer max_quantity
        boolean is_available
        integer sort_order
        timestamp created_at
        timestamp updated_at
    }

    restaurants ||--o{ menu_categories : "restaurant_id"
    menu_categories ||--o{ menu_items : "category_id"
    menu_items ||--o{ menu_item_variants : "item_id"
    menu_items ||--o{ menu_item_options : "item_id"

    %% ===== ORDERS =====

    orders {
        uuid id PK
        uuid restaurant_id FK
        uuid table_id FK
        uuid customer_id FK
        varchar order_number UK
        varchar type
        varchar status
        varchar payment_status
        varchar payment_method
        bigint subtotal
        bigint tax
        bigint discount
        bigint total
        text notes
        varchar customer_name
        varchar customer_phone
        varchar order_source
        varchar source
        timestamp created_at
        timestamp updated_at
        timestamp completed_at
        timestamp deleted_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid menu_item_id FK
        uuid variant_id FK
        varchar name
        integer quantity
        bigint unit_price
        bigint total_price
        text notes
        varchar status
        timestamp started_at
        timestamp completed_at
        timestamp created_at
        timestamp updated_at
    }

    order_item_options {
        uuid id PK
        uuid order_item_id FK
        uuid option_id FK
        varchar name
        integer quantity
        bigint price
        timestamp created_at
    }

    restaurants ||--o{ orders : "restaurant_id"
    orders ||--o{ order_items : "order_id"
    order_items ||--o{ order_item_options : "order_item_id"
    menu_items ||--o{ order_items : "menu_item_id"
    menu_item_variants ||--o{ order_items : "variant_id"
    menu_item_options ||--o{ order_item_options : "option_id"
    users ||--o{ orders : "customer_id"

    %% ===== TABLES & SESSIONS =====

    tables {
        uuid id PK
        uuid restaurant_id FK
        integer table_number
        varchar name
        varchar qr_code UK
        integer capacity
        varchar status
        varchar section
        text notes
        varchar qr_code_url
        text qr_code_data
        varchar location
        uuid current_order_id FK
        timestamp occupied_at
        varchar occupied_by
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    table_sessions {
        uuid id PK
        uuid table_id FK
        uuid restaurant_id FK
        uuid order_id FK
        varchar customer_name
        integer party_size
        integer customer_count
        integer duration_minutes
        bigint total_amount
        varchar status
        text notes
        timestamp started_at
        timestamp ended_at
        timestamp created_at
    }

    restaurants ||--o{ tables : "restaurant_id"
    tables ||--o{ table_sessions : "table_id"
    tables ||--o{ orders : "table_id"
    orders ||--o| tables : "current_order_id"
    orders ||--o{ table_sessions : "order_id"
    restaurants ||--o{ table_sessions : "restaurant_id"

    %% ===== WAITER REQUESTS =====

    waiter_requests {
        uuid id PK
        uuid table_id FK
        uuid restaurant_id FK
        uuid session_id FK
        varchar type
        varchar status
        text notes
        timestamp requested_at
        uuid acknowledged_by FK
        timestamp acknowledged_at
        timestamp completed_at
        timestamp created_at
    }

    tables ||--o{ waiter_requests : "table_id"
    restaurants ||--o{ waiter_requests : "restaurant_id"
    table_sessions ||--o{ waiter_requests : "session_id"
    users ||--o{ waiter_requests : "acknowledged_by"

    %% ===== INVENTORY & RECIPES =====

    ingredients {
        uuid id PK
        uuid restaurant_id FK
        varchar name
        varchar category
        varchar purchase_unit
        integer portions_per_unit
        integer current_portions
        integer minimum_alert_portions
        decimal cost_per_unit
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    supplies {
        uuid id PK
        uuid restaurant_id FK
        varchar name
        varchar category
        varchar unit
        integer items_per_unit
        integer current_boxes
        integer minimum_alert_boxes
        decimal cost_per_unit
        boolean is_active
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }

    stock_movements {
        uuid id PK
        uuid restaurant_id FK
        varchar item_type
        uuid item_id
        varchar movement_type
        integer quantity_units
        integer quantity_portions
        integer quantity_boxes
        varchar reason
        varchar reference_type
        uuid reference_id
        text notes
        decimal cost
        uuid performed_by FK
        timestamp created_at
    }

    menu_item_ingredients {
        uuid id PK
        uuid menu_item_id FK
        uuid ingredient_id FK
        integer portions_required
        boolean is_optional
        timestamp created_at
        timestamp updated_at
    }

    option_ingredients {
        uuid id PK
        uuid option_id FK
        uuid ingredient_id FK
        integer portions_adjustment
        timestamp created_at
        timestamp updated_at
    }

    restaurants ||--o{ ingredients : "restaurant_id"
    restaurants ||--o{ supplies : "restaurant_id"
    restaurants ||--o{ stock_movements : "restaurant_id"
    users ||--o{ stock_movements : "performed_by"
    menu_items ||--o{ menu_item_ingredients : "menu_item_id"
    ingredients ||--o{ menu_item_ingredients : "ingredient_id"
    menu_item_options ||--o{ option_ingredients : "option_id"
    ingredients ||--o{ option_ingredients : "ingredient_id"

    %% ===== KITCHEN DISPLAY =====

    kitchen_stations {
        uuid id PK
        uuid restaurant_id FK
        varchar name
        integer display_order
        varchar color
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    station_categories {
        uuid station_id PK_FK
        uuid category_id PK_FK
    }

    restaurants ||--o{ kitchen_stations : "restaurant_id"
    kitchen_stations ||--o{ station_categories : "station_id"
    menu_categories ||--o{ station_categories : "category_id"

    %% ===== AUTHENTICATION =====

    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp revoked_at
        timestamp created_at
        varchar ip_address
        text user_agent
        jsonb device_info
    }

    login_attempts {
        uuid id PK
        varchar email
        varchar ip_address
        boolean success
        timestamp attempted_at
        varchar failure_reason
        text user_agent
    }

    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp used_at
        timestamp created_at
        varchar ip_address
    }

    email_verification_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamp expires_at
        timestamp used_at
        timestamp created_at
    }

    user_sessions {
        uuid id PK
        uuid user_id FK
        uuid refresh_token_id FK
        varchar ip_address
        text user_agent
        varchar device_name
        timestamp last_active_at
        timestamp created_at
        timestamp ended_at
        boolean is_mobile
        varchar browser
        varchar os
    }

    users ||--o{ refresh_tokens : "user_id"
    users ||--o{ password_reset_tokens : "user_id"
    users ||--o{ email_verification_tokens : "user_id"
    users ||--o{ user_sessions : "user_id"
    refresh_tokens ||--o| user_sessions : "refresh_token_id"

    %% ===== RESTAURANT MANAGEMENT =====

    restaurant_settings {
        uuid id PK
        uuid restaurant_id FK_UK
        boolean allow_online_ordering
        boolean auto_accept_orders
        boolean enable_table_service
        boolean enable_takeout
        boolean enable_delivery
        decimal minimum_order_amount
        integer order_preparation_time
        boolean enable_tips
        jsonb suggested_tip_percentages
        boolean kitchen_display_enabled
        integer kitchen_display_columns
        boolean enable_loyalty_program
        boolean enable_inventory_tracking
        boolean auto_deduct_inventory
        boolean low_stock_email_alerts
        timestamp created_at
        timestamp updated_at
    }

    business_hours {
        uuid id PK
        uuid restaurant_id FK
        integer day_of_week
        boolean is_open
        time open_time
        time close_time
        time break_start
        time break_end
        varchar notes
        timestamp created_at
        timestamp updated_at
    }

    special_hours {
        uuid id PK
        uuid restaurant_id FK
        date date
        boolean is_closed
        time open_time
        time close_time
        varchar reason
        timestamp created_at
        timestamp updated_at
    }

    operating_hours {
        uuid id PK
        uuid restaurant_id FK
        smallint day_of_week
        time open_time
        time close_time
        boolean is_closed
    }

    restaurant_staff {
        uuid id PK
        uuid restaurant_id FK
        uuid user_id FK
        staff_role role
        jsonb permissions
        boolean is_primary
        boolean can_manage_orders
        boolean can_manage_menu
        boolean can_manage_tables
        boolean can_view_reports
        uuid assigned_by FK
        text notes
        timestamp created_at
        timestamp updated_at
    }

    staff_invitations {
        uuid id PK
        uuid restaurant_id FK
        varchar email
        staff_role role
        varchar token_hash UK
        timestamp expires_at
        timestamp accepted_at
        uuid invited_by FK
        timestamp created_at
    }

    subscription_limits {
        uuid id PK
        subscription_tier tier UK
        integer max_tables
        integer max_staff
        integer max_menu_items
        integer max_orders_per_month
        integer max_storage_mb
        jsonb features
        decimal price_monthly
        decimal price_yearly
        timestamp created_at
        timestamp updated_at
    }

    restaurant_activity_log {
        uuid id PK
        uuid restaurant_id FK
        uuid user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb old_values
        jsonb new_values
        varchar ip_address
        text user_agent
        timestamp created_at
    }

    restaurants ||--|| restaurant_settings : "restaurant_id"
    restaurants ||--o{ business_hours : "restaurant_id"
    restaurants ||--o{ special_hours : "restaurant_id"
    restaurants ||--o{ operating_hours : "restaurant_id"
    restaurants ||--o{ restaurant_staff : "restaurant_id"
    users ||--o{ restaurant_staff : "user_id"
    restaurants ||--o{ staff_invitations : "restaurant_id"
    users ||--o{ staff_invitations : "invited_by"
    restaurants ||--o{ restaurant_activity_log : "restaurant_id"
    users ||--o{ restaurant_activity_log : "user_id"

    %% ===== SUPER ADMIN SYSTEM =====

    admin_users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        boolean is_active
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
    }

    subscription_plans {
        uuid id PK
        varchar name UK
        varchar display_name
        integer max_tables
        integer max_staff
        integer max_menu_items
        boolean is_active
        timestamp created_at
    }

    subscriptions {
        uuid id PK
        uuid restaurant_id FK_UK
        uuid plan_id FK
        varchar status
        timestamp trial_ends_at
        timestamp current_period_start
        timestamp current_period_end
        text notes
        timestamp created_at
        timestamp updated_at
    }

    impersonation_tokens {
        uuid id PK
        uuid admin_id FK
        uuid restaurant_id FK
        uuid target_user_id FK
        varchar token UK
        timestamp expires_at
        timestamp used_at
        timestamp created_at
    }

    audit_logs {
        uuid id PK
        uuid admin_id FK
        varchar action
        varchar target_type
        uuid target_id
        jsonb before_state
        jsonb after_state
        inet ip_address
        text user_agent
        timestamp created_at
    }

    signup_attempts {
        uuid id PK
        inet ip_address
        varchar email
        timestamp attempted_at
        boolean success
    }

    restaurants ||--|| subscriptions : "restaurant_id"
    subscription_plans ||--o{ subscriptions : "plan_id"
    admin_users ||--o{ impersonation_tokens : "admin_id"
    restaurants ||--o{ impersonation_tokens : "restaurant_id"
    users ||--o{ impersonation_tokens : "target_user_id"
    admin_users ||--o{ audit_logs : "admin_id"
```

---

## Table Groups

### Core Tenancy (2 tables)

| Table | Description |
|-------|-------------|
| `restaurants` | Central tenant entity. Every tenant-scoped table references this. |
| `users` | User accounts shared across the platform. Linked to a restaurant via `restaurant_id`. |

### Menu System (4 tables)

| Table | Description |
|-------|-------------|
| `menu_categories` | Groups menu items (e.g., "Hot Drinks", "Pastries"). Scoped to restaurant. |
| `menu_items` | Individual products. Scoped to restaurant **through** `menu_categories`. |
| `menu_item_variants` | Size/type variants (e.g., Small, Medium, Large). Price stored as diff from base. |
| `menu_item_options` | Add-ons and modifiers (e.g., "Extra Shot", "Oat Milk"). |

### Orders (3 tables)

| Table | Description |
|-------|-------------|
| `orders` | Customer orders with status lifecycle: pending -> confirmed -> preparing -> ready -> served -> completed. |
| `order_items` | Line items within an order. Snapshots name/price at time of order. |
| `order_item_options` | Selected options for each order item. Snapshots name/price. |

### Table Management (3 tables)

| Table | Description |
|-------|-------------|
| `tables` | Physical tables with QR codes. Status machine: available -> occupied -> cleaning -> available. |
| `table_sessions` | Tracks occupancy periods with party size, duration, and total spend. |
| `waiter_requests` | Customer call-for-service requests from tables. |

### Inventory & Recipes (5 tables)

| Table | Description |
|-------|-------------|
| `ingredients` | Raw materials tracked by portions (e.g., coffee beans, milk). |
| `supplies` | Non-recipe consumables (e.g., cups, napkins). |
| `stock_movements` | Audit trail for all stock changes (purchases, waste, auto-deductions from orders). |
| `menu_item_ingredients` | Recipe definitions: which ingredients and how many portions per menu item. |
| `option_ingredients` | Ingredient adjustments when an option is selected (e.g., extra shot adds 1 portion). |

### Kitchen Display (2 tables)

| Table | Description |
|-------|-------------|
| `kitchen_stations` | Named display stations (e.g., "Bar", "Grill"). |
| `station_categories` | Maps which menu categories appear on which station. |

### Authentication & Security (5 tables)

| Table | Description |
|-------|-------------|
| `refresh_tokens` | JWT refresh tokens with device info. |
| `login_attempts` | Tracks all login attempts for rate limiting and audit. |
| `password_reset_tokens` | Single-use password reset tokens. |
| `email_verification_tokens` | Single-use email verification tokens. |
| `user_sessions` | Active device sessions linked to refresh tokens. |

### Restaurant Management (7 tables)

| Table | Description |
|-------|-------------|
| `restaurant_settings` | One-to-one config: ordering, payments, kitchen display, QR, loyalty settings. |
| `business_hours` | Weekly schedule with optional break times. |
| `special_hours` | Holiday/event overrides for specific dates. |
| `operating_hours` | Legacy weekly hours (superseded by `business_hours`). |
| `restaurant_staff` | Staff assignments with granular permissions. |
| `staff_invitations` | Pending email invitations with token-based acceptance. |
| `subscription_limits` | Feature limits per subscription tier (legacy, see `subscription_plans`). |
| `restaurant_activity_log` | Audit trail of restaurant-level changes. |

### Super Admin System (5 tables)

| Table | Description |
|-------|-------------|
| `admin_users` | Platform admin accounts (separate from `users`). |
| `subscription_plans` | Plan definitions with table/staff/menu limits (FREE, BASIC, PRO, ENTERPRISE). |
| `subscriptions` | Per-restaurant subscription with status and billing period. |
| `impersonation_tokens` | One-time tokens for admins to log in as restaurant owners. |
| `audit_logs` | Admin action audit trail with before/after state snapshots. |

### Rate Limiting (1 table)

| Table | Description |
|-------|-------------|
| `signup_attempts` | Tracks signup attempts by IP for throttling. |

---

## Key Relationships Summary

### Multi-Tenancy
- `restaurants` is the root tenant entity
- Most tables have a direct `restaurant_id` FK
- `menu_items` are scoped through `menu_categories.restaurant_id` (no direct `restaurant_id` column)

### Order -> Menu Snapshot
- `order_items` snapshot `name` and `unit_price` from `menu_items` at order time
- `order_item_options` snapshot `name` and `price` from `menu_item_options`
- This ensures historical orders are not affected by menu changes

### Table Lifecycle
```
available ──> occupied ──> cleaning ──> available
                │                         ^
                └── (cancelled) ──────────┘
```
- Creating a dine-in order sets `tables.current_order_id` and status to `occupied`
- Completing an order transitions table to `cleaning`
- Cancelling releases back to `available`

### Stock Deduction Flow
```
Order Created
  └─> menu_item_ingredients (portions_required)
  └─> option_ingredients (portions_adjustment)
  └─> stock_movements (AUTO_DEDUCT)
  └─> ingredients.current_portions decreased

Order Cancelled
  └─> stock_movements (RESTORE)
  └─> ingredients.current_portions increased
```

### Dual Subscription Systems
There are two subscription systems (legacy + new):
1. **Legacy** (migration 3): `subscription_limits` table + columns directly on `restaurants` (`subscription_tier`, `subscription_status`)
2. **Current** (migration 11): `subscription_plans` + `subscriptions` table with separate plan/status tracking

---

## Table Count

**Total: 38 tables** across 11 migrations.
