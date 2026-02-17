// Package postgres provides PostgreSQL implementations of domain repositories.
package postgres

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

// RestaurantRepository implements domain.RestaurantRepository.
type RestaurantRepository struct {
	db *DB
}

// NewRestaurantRepository creates a new RestaurantRepository.
func NewRestaurantRepository(db *DB) *RestaurantRepository {
	return &RestaurantRepository{db: db}
}

// Create creates a new restaurant.
func (r *RestaurantRepository) Create(ctx context.Context, restaurant *domain.Restaurant) error {
	query := `
		INSERT INTO restaurants (
			id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
			$18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35
		)
	`

	if restaurant.ID == uuid.Nil {
		restaurant.ID = uuid.New()
	}
	if restaurant.CreatedAt.IsZero() {
		restaurant.CreatedAt = time.Now()
	}
	restaurant.UpdatedAt = time.Now()

	// Set default trial period
	if restaurant.SubscriptionStatus == domain.SubscriptionTrial && restaurant.TrialEndsAt == nil {
		trialEnd := time.Now().Add(14 * 24 * time.Hour) // 14 day trial
		restaurant.TrialEndsAt = &trialEnd
	}

	var latitude, longitude *float64
	if restaurant.Location != nil && restaurant.Location.IsSet() {
		latitude = &restaurant.Location.Latitude
		longitude = &restaurant.Location.Longitude
	}

	featuresJSON, _ := json.Marshal(restaurant.FeaturesEnabled)

	// Build full address string for the legacy 'address' column
	fullAddress := restaurant.Address.Line1
	if restaurant.Address.Line2 != "" {
		fullAddress += ", " + restaurant.Address.Line2
	}
	if restaurant.Address.City != "" {
		fullAddress += ", " + restaurant.Address.City
	}
	if restaurant.Address.State != "" {
		fullAddress += ", " + restaurant.Address.State
	}
	if restaurant.Address.ZipCode != "" {
		fullAddress += " " + restaurant.Address.ZipCode
	}

	_, err := r.db.ExecContext(ctx, query,
		restaurant.ID,
		restaurant.OwnerID,
		restaurant.Name,
		restaurant.Slug,
		NullStringVal(restaurant.Description),
		NullStringVal(restaurant.LogoURL),
		NullStringVal(restaurant.CoverImageURL),
		restaurant.Email,
		restaurant.Phone,
		NullStringVal(restaurant.Website),
		fullAddress, // address column (required)
		restaurant.Address.Line1,
		NullStringVal(restaurant.Address.Line2),
		restaurant.Address.City,
		restaurant.Address.State,
		restaurant.Address.ZipCode,
		restaurant.Address.Country,
		latitude,
		longitude,
		restaurant.Timezone,
		restaurant.Currency,
		restaurant.TaxRate,
		restaurant.ServiceChargeRate,
		restaurant.SubscriptionTier,
		restaurant.SubscriptionStatus,
		restaurant.SubscriptionExpiresAt,
		restaurant.TrialEndsAt,
		restaurant.TableCount,
		restaurant.MaxStaffCount,
		restaurant.IsActive,
		restaurant.OnboardingCompleted,
		restaurant.OnboardingStep,
		featuresJSON,
		restaurant.CreatedAt,
		restaurant.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return errors.Conflict("restaurant", "slug", restaurant.Slug)
		}
		return errors.Wrap(err, "failed to create restaurant")
	}

	return nil
}

// GetByID retrieves a restaurant by ID.
func (r *RestaurantRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Restaurant, error) {
	query := `
		SELECT id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, active_from, active_until, last_access_check,
			created_at, updated_at
		FROM restaurants
		WHERE id = $1 AND deleted_at IS NULL
	`

	restaurant, err := r.scanRestaurant(ctx, query, id)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, errors.NotFound("restaurant", "id", id.String())
		}
		return nil, errors.Wrap(err, "failed to get restaurant")
	}

	return restaurant, nil
}

// GetBySlug retrieves a restaurant by slug.
func (r *RestaurantRepository) GetBySlug(ctx context.Context, slug string) (*domain.Restaurant, error) {
	query := `
		SELECT id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, active_from, active_until, last_access_check,
			created_at, updated_at
		FROM restaurants
		WHERE slug = $1 AND deleted_at IS NULL
	`

	restaurant, err := r.scanRestaurant(ctx, query, slug)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, errors.NotFound("restaurant", "slug", slug)
		}
		return nil, errors.Wrap(err, "failed to get restaurant by slug")
	}

	return restaurant, nil
}

// GetByOwnerID retrieves all restaurants owned by a user.
func (r *RestaurantRepository) GetByOwnerID(ctx context.Context, ownerID uuid.UUID) ([]*domain.Restaurant, error) {
	query := `
		SELECT id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, active_from, active_until, last_access_check,
			created_at, updated_at
		FROM restaurants
		WHERE owner_id = $1 AND deleted_at IS NULL
		ORDER BY created_at DESC
	`

	rows, err := r.db.QueryxContext(ctx, query, ownerID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to query restaurants by owner")
	}
	defer rows.Close()

	var restaurants []*domain.Restaurant
	for rows.Next() {
		restaurant, err := r.scanRestaurantFromSqlxRows(rows)
		if err != nil {
			return nil, err
		}
		restaurants = append(restaurants, restaurant)
	}

	return restaurants, nil
}

// List retrieves restaurants with filters and pagination.
func (r *RestaurantRepository) List(ctx context.Context, filter *domain.RestaurantFilter) ([]*domain.Restaurant, int, error) {
	baseQuery := `
		FROM restaurants
		WHERE deleted_at IS NULL
	`
	args := []interface{}{}
	argIndex := 1

	// Apply filters
	if filter.OwnerID != nil {
		baseQuery += fmt.Sprintf(" AND owner_id = $%d", argIndex)
		args = append(args, *filter.OwnerID)
		argIndex++
	}

	if filter.SubscriptionTier != nil {
		baseQuery += fmt.Sprintf(" AND subscription_tier = $%d", argIndex)
		args = append(args, *filter.SubscriptionTier)
		argIndex++
	}

	if filter.SubscriptionStatus != nil {
		baseQuery += fmt.Sprintf(" AND subscription_status = $%d", argIndex)
		args = append(args, *filter.SubscriptionStatus)
		argIndex++
	}

	if filter.IsActive != nil {
		baseQuery += fmt.Sprintf(" AND is_active = $%d", argIndex)
		args = append(args, *filter.IsActive)
		argIndex++
	}

	if filter.City != "" {
		baseQuery += fmt.Sprintf(" AND city ILIKE $%d", argIndex)
		args = append(args, "%"+filter.City+"%")
		argIndex++
	}

	if filter.State != "" {
		baseQuery += fmt.Sprintf(" AND state ILIKE $%d", argIndex)
		args = append(args, "%"+filter.State+"%")
		argIndex++
	}

	if filter.Search != "" {
		baseQuery += fmt.Sprintf(" AND (name ILIKE $%d OR email ILIKE $%d OR slug ILIKE $%d)", argIndex, argIndex, argIndex)
		args = append(args, "%"+filter.Search+"%")
		argIndex++
	}

	// Count total
	countQuery := "SELECT COUNT(*) " + baseQuery
	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to count restaurants")
	}

	// Build select query with ordering and pagination
	selectQuery := `
		SELECT id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, active_from, active_until, last_access_check,
			created_at, updated_at
	` + baseQuery

	// Sorting
	sortBy := "created_at"
	sortOrder := "DESC"
	if filter.SortBy != "" {
		sortBy = filter.SortBy
	}
	if filter.SortOrder != "" && (filter.SortOrder == "ASC" || filter.SortOrder == "DESC") {
		sortOrder = filter.SortOrder
	}
	selectQuery += fmt.Sprintf(" ORDER BY %s %s", sortBy, sortOrder)

	// Pagination
	if filter.PageSize > 0 {
		selectQuery += fmt.Sprintf(" LIMIT %d", filter.PageSize)
		if filter.Page > 0 {
			selectQuery += fmt.Sprintf(" OFFSET %d", (filter.Page-1)*filter.PageSize)
		}
	}

	rows, err := r.db.QueryxContext(ctx, selectQuery, args...)
	if err != nil {
		return nil, 0, errors.Wrap(err, "failed to query restaurants")
	}
	defer rows.Close()

	var restaurants []*domain.Restaurant
	for rows.Next() {
		restaurant, err := r.scanRestaurantFromSqlxRows(rows)
		if err != nil {
			return nil, 0, err
		}
		restaurants = append(restaurants, restaurant)
	}

	return restaurants, total, nil
}

// Update updates a restaurant.
func (r *RestaurantRepository) Update(ctx context.Context, restaurant *domain.Restaurant) error {
	query := `
		UPDATE restaurants SET
			name = $2, description = $3, logo_url = $4, cover_image_url = $5,
			email = $6, phone = $7, website = $8,
			address_line1 = $9, address_line2 = $10, city = $11, state = $12, zip_code = $13, country = $14,
			latitude = $15, longitude = $16, timezone = $17, currency = $18, tax_rate = $19,
			service_charge_rate = $20, subscription_tier = $21, subscription_status = $22,
			subscription_expires_at = $23, table_count = $24, max_staff_count = $25,
			is_active = $26, onboarding_completed = $27, onboarding_step = $28,
			features_enabled = $29, active_from = $30, active_until = $31,
			updated_at = $32
		WHERE id = $1 AND deleted_at IS NULL
	`

	restaurant.UpdatedAt = time.Now()

	var latitude, longitude *float64
	if restaurant.Location != nil && restaurant.Location.IsSet() {
		latitude = &restaurant.Location.Latitude
		longitude = &restaurant.Location.Longitude
	}

	featuresJSON, _ := json.Marshal(restaurant.FeaturesEnabled)

	result, err := r.db.ExecContext(ctx, query,
		restaurant.ID,
		restaurant.Name,
		NullStringVal(restaurant.Description),
		NullStringVal(restaurant.LogoURL),
		NullStringVal(restaurant.CoverImageURL),
		restaurant.Email,
		restaurant.Phone,
		NullStringVal(restaurant.Website),
		restaurant.Address.Line1,
		NullStringVal(restaurant.Address.Line2),
		restaurant.Address.City,
		restaurant.Address.State,
		restaurant.Address.ZipCode,
		restaurant.Address.Country,
		latitude,
		longitude,
		restaurant.Timezone,
		restaurant.Currency,
		restaurant.TaxRate,
		restaurant.ServiceChargeRate,
		restaurant.SubscriptionTier,
		restaurant.SubscriptionStatus,
		restaurant.SubscriptionExpiresAt,
		restaurant.TableCount,
		restaurant.MaxStaffCount,
		restaurant.IsActive,
		restaurant.OnboardingCompleted,
		restaurant.OnboardingStep,
		featuresJSON,
		restaurant.ActiveFrom,
		restaurant.ActiveUntil,
		restaurant.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update restaurant")
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return errors.NotFound("restaurant", "id", restaurant.ID.String())
	}

	return nil
}

// Delete soft-deletes a restaurant.
func (r *RestaurantRepository) Delete(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE restaurants SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to delete restaurant")
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return errors.NotFound("restaurant", "id", id.String())
	}

	return nil
}

// SlugExists checks if a slug already exists.
func (r *RestaurantRepository) SlugExists(ctx context.Context, slug string, excludeID *uuid.UUID) (bool, error) {
	query := `SELECT EXISTS(SELECT 1 FROM restaurants WHERE slug = $1 AND deleted_at IS NULL`
	args := []interface{}{slug}

	if excludeID != nil {
		query += ` AND id != $2`
		args = append(args, *excludeID)
	}
	query += `)`

	var exists bool
	err := r.db.GetContext(ctx, &exists, query, args...)
	if err != nil {
		return false, errors.Wrap(err, "failed to check slug existence")
	}

	return exists, nil
}

// GenerateSlug generates a unique slug from a name.
func (r *RestaurantRepository) GenerateSlug(ctx context.Context, name string) (string, error) {
	// Generate base slug
	slug := strings.ToLower(strings.TrimSpace(name))
	reg := regexp.MustCompile(`[^a-z0-9]+`)
	slug = reg.ReplaceAllString(slug, "-")
	slug = strings.Trim(slug, "-")
	if len(slug) > 50 {
		slug = slug[:50]
	}

	// Find unique slug
	baseSlug := slug
	counter := 0
	for {
		exists, err := r.SlugExists(ctx, slug, nil)
		if err != nil {
			return "", err
		}
		if !exists {
			break
		}
		counter++
		slug = fmt.Sprintf("%s-%d", baseSlug, counter)
	}

	return slug, nil
}

// GetSettings retrieves restaurant settings.
func (r *RestaurantRepository) GetSettings(ctx context.Context, restaurantID uuid.UUID) (*domain.RestaurantSettings, error) {
	query := `SELECT * FROM restaurant_settings WHERE restaurant_id = $1`

	var settings domain.RestaurantSettings
	var tipPercentagesJSON []byte

	err := r.db.QueryRowContext(ctx, query, restaurantID).Scan(
		&settings.ID, &settings.RestaurantID,
		&settings.AllowOnlineOrdering, &settings.RequireCustomerInfo,
		&settings.AutoAcceptOrders, &settings.EnableTableService,
		&settings.EnableTakeout, &settings.EnableDelivery,
		&settings.MinimumOrderAmount, &settings.MaxItemsPerOrder,
		&settings.OrderPreparationTime, &settings.MaxOrdersPerHour,
		&settings.EnableTips, &tipPercentagesJSON,
		&settings.EnableSplitPayment, &settings.EnableCashPayment, &settings.EnableCardPayment,
		&settings.ReceiptHeaderText, &settings.ReceiptFooterText,
		&settings.ReceiptShowLogo, &settings.ReceiptShowAddress,
		&settings.NotifyNewOrderEmail, &settings.NotifyNewOrderSMS,
		&settings.NotifyOrderReadyCustomer, &settings.NotificationSound,
		&settings.KitchenDisplayEnabled, &settings.KitchenDisplayColumns,
		&settings.KitchenDisplayAutoPrint,
		&settings.EnableLoyaltyProgram, &settings.LoyaltyPointsPerDollar,
		&settings.LoyaltyRedemptionRate,
		&settings.QRCodeStyle, &settings.QRCodeLogoEnabled, &settings.QRCodeColor,
		&settings.CustomCSS, &settings.CustomDomain,
		&settings.APIKeyEnabled, &settings.WebhookURL,
		&settings.CreatedAt, &settings.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, errors.NotFound("restaurant settings", "restaurant_id", restaurantID.String())
		}
		return nil, errors.Wrap(err, "failed to get restaurant settings")
	}

	if tipPercentagesJSON != nil {
		json.Unmarshal(tipPercentagesJSON, &settings.SuggestedTipPercentages)
	}

	return &settings, nil
}

// UpdateSettings updates restaurant settings.
func (r *RestaurantRepository) UpdateSettings(ctx context.Context, settings *domain.RestaurantSettings) error {
	tipPercentagesJSON, _ := json.Marshal(settings.SuggestedTipPercentages)

	query := `
		UPDATE restaurant_settings SET
			allow_online_ordering = $2, require_customer_info = $3,
			auto_accept_orders = $4, enable_table_service = $5,
			enable_takeout = $6, enable_delivery = $7,
			minimum_order_amount = $8, max_items_per_order = $9,
			order_preparation_time = $10, max_orders_per_hour = $11,
			enable_tips = $12, suggested_tip_percentages = $13,
			enable_split_payment = $14, enable_cash_payment = $15, enable_card_payment = $16,
			receipt_header_text = $17, receipt_footer_text = $18,
			receipt_show_logo = $19, receipt_show_address = $20,
			notify_new_order_email = $21, notify_new_order_sms = $22,
			notify_order_ready_customer = $23, notification_sound = $24,
			kitchen_display_enabled = $25, kitchen_display_columns = $26,
			kitchen_display_auto_print = $27,
			enable_loyalty_program = $28, loyalty_points_per_dollar = $29,
			loyalty_points_redemption_rate = $30,
			qr_code_style = $31, qr_code_logo_enabled = $32, qr_code_color = $33,
			custom_css = $34, custom_domain = $35,
			api_key_enabled = $36, webhook_url = $37,
			updated_at = NOW()
		WHERE restaurant_id = $1
	`

	_, err := r.db.ExecContext(ctx, query,
		settings.RestaurantID,
		settings.AllowOnlineOrdering, settings.RequireCustomerInfo,
		settings.AutoAcceptOrders, settings.EnableTableService,
		settings.EnableTakeout, settings.EnableDelivery,
		settings.MinimumOrderAmount, settings.MaxItemsPerOrder,
		settings.OrderPreparationTime, settings.MaxOrdersPerHour,
		settings.EnableTips, tipPercentagesJSON,
		settings.EnableSplitPayment, settings.EnableCashPayment, settings.EnableCardPayment,
		settings.ReceiptHeaderText, settings.ReceiptFooterText,
		settings.ReceiptShowLogo, settings.ReceiptShowAddress,
		settings.NotifyNewOrderEmail, settings.NotifyNewOrderSMS,
		settings.NotifyOrderReadyCustomer, settings.NotificationSound,
		settings.KitchenDisplayEnabled, settings.KitchenDisplayColumns,
		settings.KitchenDisplayAutoPrint,
		settings.EnableLoyaltyProgram, settings.LoyaltyPointsPerDollar,
		settings.LoyaltyRedemptionRate,
		settings.QRCodeStyle, settings.QRCodeLogoEnabled, settings.QRCodeColor,
		settings.CustomCSS, settings.CustomDomain,
		settings.APIKeyEnabled, settings.WebhookURL,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update restaurant settings")
	}

	return nil
}

// GetBusinessHours retrieves business hours for a restaurant.
func (r *RestaurantRepository) GetBusinessHours(ctx context.Context, restaurantID uuid.UUID) ([]domain.BusinessHour, error) {
	query := `
		SELECT id, restaurant_id, day_of_week, is_open, open_time, close_time, break_start, break_end, notes, created_at, updated_at
		FROM business_hours
		WHERE restaurant_id = $1
		ORDER BY day_of_week
	`

	var hours []domain.BusinessHour
	err := r.db.SelectContext(ctx, &hours, query, restaurantID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get business hours")
	}

	return hours, nil
}

// SetBusinessHours sets business hours for a restaurant.
func (r *RestaurantRepository) SetBusinessHours(ctx context.Context, restaurantID uuid.UUID, hours []domain.BusinessHour) error {
	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		// Delete existing hours
		_, err := tx.ExecContext(ctx, `DELETE FROM business_hours WHERE restaurant_id = $1`, restaurantID)
		if err != nil {
			return errors.Wrap(err, "failed to delete existing business hours")
		}

		// Insert new hours
		for _, h := range hours {
			if h.ID == uuid.Nil {
				h.ID = uuid.New()
			}
			h.RestaurantID = restaurantID

			_, err := tx.ExecContext(ctx, `
				INSERT INTO business_hours (id, restaurant_id, day_of_week, is_open, open_time, close_time, break_start, break_end, notes)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
			`, h.ID, h.RestaurantID, h.DayOfWeek, h.IsOpen, h.OpenTime, h.CloseTime, h.BreakStart, h.BreakEnd, h.Notes)
			if err != nil {
				return errors.Wrap(err, "failed to insert business hour")
			}
		}

		return nil
	})
}

// GetSpecialHours retrieves special hours for a restaurant.
func (r *RestaurantRepository) GetSpecialHours(ctx context.Context, restaurantID uuid.UUID, from, to time.Time) ([]domain.SpecialHour, error) {
	query := `
		SELECT id, restaurant_id, date, is_closed, open_time, close_time, reason, created_at, updated_at
		FROM special_hours
		WHERE restaurant_id = $1 AND date >= $2 AND date <= $3
		ORDER BY date
	`

	var hours []domain.SpecialHour
	err := r.db.SelectContext(ctx, &hours, query, restaurantID, from, to)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get special hours")
	}

	return hours, nil
}

// SetSpecialHour sets a special hour entry.
func (r *RestaurantRepository) SetSpecialHour(ctx context.Context, hour *domain.SpecialHour) error {
	if hour.ID == uuid.Nil {
		hour.ID = uuid.New()
	}

	query := `
		INSERT INTO special_hours (id, restaurant_id, date, is_closed, open_time, close_time, reason)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (restaurant_id, date) DO UPDATE SET
			is_closed = EXCLUDED.is_closed,
			open_time = EXCLUDED.open_time,
			close_time = EXCLUDED.close_time,
			reason = EXCLUDED.reason,
			updated_at = NOW()
	`

	_, err := r.db.ExecContext(ctx, query,
		hour.ID, hour.RestaurantID, hour.Date, hour.IsClosed, hour.OpenTime, hour.CloseTime, hour.Reason,
	)
	if err != nil {
		return errors.Wrap(err, "failed to set special hour")
	}

	return nil
}

// DeleteSpecialHour removes a special hour entry.
func (r *RestaurantRepository) DeleteSpecialHour(ctx context.Context, id uuid.UUID) error {
	_, err := r.db.ExecContext(ctx, `DELETE FROM special_hours WHERE id = $1`, id)
	if err != nil {
		return errors.Wrap(err, "failed to delete special hour")
	}
	return nil
}

// IsOpen checks if a restaurant is currently open.
func (r *RestaurantRepository) IsOpen(ctx context.Context, restaurantID uuid.UUID, checkTime time.Time) (bool, error) {
	query := `SELECT is_restaurant_open($1, $2)`

	var isOpen bool
	err := r.db.GetContext(ctx, &isOpen, query, restaurantID, checkTime)
	if err != nil {
		return false, errors.Wrap(err, "failed to check if restaurant is open")
	}

	return isOpen, nil
}

// GetStaff retrieves all staff for a restaurant.
func (r *RestaurantRepository) GetStaff(ctx context.Context, restaurantID uuid.UUID) ([]*domain.RestaurantStaff, error) {
	query := `
		SELECT rs.id, rs.restaurant_id, rs.user_id, rs.role, rs.permissions,
			rs.is_primary, rs.can_manage_orders, rs.can_manage_menu, rs.can_manage_tables,
			rs.can_view_reports, rs.assigned_at, rs.assigned_by, rs.notes, rs.created_at, rs.updated_at,
			u.id, u.email, u.first_name, u.last_name, u.role, u.phone, u.is_active
		FROM restaurant_staff rs
		JOIN users u ON u.id = rs.user_id
		WHERE rs.restaurant_id = $1 AND u.deleted_at IS NULL
		ORDER BY rs.role, u.first_name
	`

	rows, err := r.db.QueryxContext(ctx, query, restaurantID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get staff")
	}
	defer rows.Close()

	var staff []*domain.RestaurantStaff
	for rows.Next() {
		var s domain.RestaurantStaff
		var u domain.User
		var permissionsJSON []byte

		err := rows.Scan(
			&s.ID, &s.RestaurantID, &s.UserID, &s.Role, &permissionsJSON,
			&s.IsPrimary, &s.CanManageOrders, &s.CanManageMenu, &s.CanManageTables,
			&s.CanViewReports, &s.AssignedAt, &s.AssignedBy, &s.Notes, &s.CreatedAt, &s.UpdatedAt,
			&u.ID, &u.Email, &u.FirstName, &u.LastName, &u.Role, &u.Phone, &u.IsActive,
		)
		if err != nil {
			return nil, errors.Wrap(err, "failed to scan staff")
		}

		if permissionsJSON != nil {
			json.Unmarshal(permissionsJSON, &s.Permissions)
		}

		s.User = &u
		staff = append(staff, &s)
	}

	return staff, nil
}

// GetStaffByUserID retrieves staff assignment by user ID.
func (r *RestaurantRepository) GetStaffByUserID(ctx context.Context, restaurantID, userID uuid.UUID) (*domain.RestaurantStaff, error) {
	query := `
		SELECT id, restaurant_id, user_id, role, permissions,
			is_primary, can_manage_orders, can_manage_menu, can_manage_tables,
			can_view_reports, assigned_at, assigned_by, notes, created_at, updated_at
		FROM restaurant_staff
		WHERE restaurant_id = $1 AND user_id = $2
	`

	var s domain.RestaurantStaff
	var permissionsJSON []byte

	err := r.db.QueryRowContext(ctx, query, restaurantID, userID).Scan(
		&s.ID, &s.RestaurantID, &s.UserID, &s.Role, &permissionsJSON,
		&s.IsPrimary, &s.CanManageOrders, &s.CanManageMenu, &s.CanManageTables,
		&s.CanViewReports, &s.AssignedAt, &s.AssignedBy, &s.Notes, &s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil // Not assigned
		}
		return nil, errors.Wrap(err, "failed to get staff by user ID")
	}

	if permissionsJSON != nil {
		json.Unmarshal(permissionsJSON, &s.Permissions)
	}

	return &s, nil
}

// AssignStaff assigns a user as staff to a restaurant.
func (r *RestaurantRepository) AssignStaff(ctx context.Context, staff *domain.RestaurantStaff) error {
	if staff.ID == uuid.Nil {
		staff.ID = uuid.New()
	}
	staff.AssignedAt = time.Now()
	staff.CreatedAt = time.Now()
	staff.UpdatedAt = time.Now()

	permissionsJSON, _ := json.Marshal(staff.Permissions)

	query := `
		INSERT INTO restaurant_staff (id, restaurant_id, user_id, role, permissions,
			is_primary, can_manage_orders, can_manage_menu, can_manage_tables,
			can_view_reports, assigned_at, assigned_by, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
	`

	_, err := r.db.ExecContext(ctx, query,
		staff.ID, staff.RestaurantID, staff.UserID, staff.Role, permissionsJSON,
		staff.IsPrimary, staff.CanManageOrders, staff.CanManageMenu, staff.CanManageTables,
		staff.CanViewReports, staff.AssignedAt, staff.AssignedBy, staff.Notes, staff.CreatedAt, staff.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return errors.Conflict("staff", "user_id", staff.UserID.String())
		}
		return errors.Wrap(err, "failed to assign staff")
	}

	return nil
}

// UpdateStaff updates a staff assignment.
func (r *RestaurantRepository) UpdateStaff(ctx context.Context, staff *domain.RestaurantStaff) error {
	staff.UpdatedAt = time.Now()
	permissionsJSON, _ := json.Marshal(staff.Permissions)

	query := `
		UPDATE restaurant_staff SET
			role = $3, permissions = $4, is_primary = $5,
			can_manage_orders = $6, can_manage_menu = $7, can_manage_tables = $8,
			can_view_reports = $9, notes = $10, updated_at = $11
		WHERE restaurant_id = $1 AND user_id = $2
	`

	result, err := r.db.ExecContext(ctx, query,
		staff.RestaurantID, staff.UserID, staff.Role, permissionsJSON,
		staff.IsPrimary, staff.CanManageOrders, staff.CanManageMenu, staff.CanManageTables,
		staff.CanViewReports, staff.Notes, staff.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update staff")
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return errors.NotFound("staff", "user_id", staff.UserID.String())
	}

	return nil
}

// RemoveStaff removes a staff assignment.
func (r *RestaurantRepository) RemoveStaff(ctx context.Context, restaurantID, userID uuid.UUID) error {
	query := `DELETE FROM restaurant_staff WHERE restaurant_id = $1 AND user_id = $2`

	result, err := r.db.ExecContext(ctx, query, restaurantID, userID)
	if err != nil {
		return errors.Wrap(err, "failed to remove staff")
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return errors.NotFound("staff", "user_id", userID.String())
	}

	return nil
}

// CountStaff counts staff members for a restaurant.
func (r *RestaurantRepository) CountStaff(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	query := `SELECT COUNT(*) FROM restaurant_staff WHERE restaurant_id = $1`

	var count int
	err := r.db.GetContext(ctx, &count, query, restaurantID)
	if err != nil {
		return 0, errors.Wrap(err, "failed to count staff")
	}

	return count, nil
}

// GetUserRestaurants retrieves restaurants a user has access to.
func (r *RestaurantRepository) GetUserRestaurants(ctx context.Context, userID uuid.UUID) ([]*domain.Restaurant, error) {
	query := `
		SELECT DISTINCT r.id, r.owner_id, r.name, r.slug, r.description, r.logo_url, r.cover_image_url,
			r.email, r.phone, r.website, r.address_line1, r.address_line2, r.city, r.state, r.zip_code, r.country,
			r.latitude, r.longitude, r.timezone, r.currency, r.tax_rate, r.service_charge_rate,
			r.subscription_tier, r.subscription_status, r.subscription_expires_at, r.trial_ends_at,
			r.table_count, r.max_staff_count, r.is_active, r.onboarding_completed, r.onboarding_step,
			r.features_enabled, r.active_from, r.active_until, r.last_access_check,
			r.created_at, r.updated_at
		FROM restaurants r
		LEFT JOIN restaurant_staff rs ON rs.restaurant_id = r.id
		WHERE r.deleted_at IS NULL AND (r.owner_id = $1 OR rs.user_id = $1)
		ORDER BY r.name
	`

	rows, err := r.db.QueryxContext(ctx, query, userID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get user restaurants")
	}
	defer rows.Close()

	var restaurants []*domain.Restaurant
	for rows.Next() {
		restaurant, err := r.scanRestaurantFromSqlxRows(rows)
		if err != nil {
			return nil, err
		}
		restaurants = append(restaurants, restaurant)
	}

	return restaurants, nil
}

// CanUserAccessRestaurant checks if a user can access a restaurant.
func (r *RestaurantRepository) CanUserAccessRestaurant(ctx context.Context, userID, restaurantID uuid.UUID) (bool, error) {
	query := `
		SELECT EXISTS(
			SELECT 1 FROM restaurants r
			LEFT JOIN restaurant_staff rs ON rs.restaurant_id = r.id AND rs.user_id = $1
			WHERE r.id = $2 AND r.deleted_at IS NULL AND (r.owner_id = $1 OR rs.user_id IS NOT NULL)
		)
	`

	var canAccess bool
	err := r.db.GetContext(ctx, &canAccess, query, userID, restaurantID)
	if err != nil {
		return false, errors.Wrap(err, "failed to check user restaurant access")
	}

	return canAccess, nil
}

// Helper methods

func (r *RestaurantRepository) scanRestaurant(ctx context.Context, query string, args ...interface{}) (*domain.Restaurant, error) {
	row := r.db.QueryRowContext(ctx, query, args...)
	return r.scanRestaurantFromRow(row)
}

func (r *RestaurantRepository) scanRestaurantFromRow(row *sql.Row) (*domain.Restaurant, error) {
	var restaurant domain.Restaurant
	var latitude, longitude sql.NullFloat64
	var featuresJSON []byte
	var description, logoURL, coverImageURL, email, website, addressLine1, addressLine2, city, state, zipCode sql.NullString
	var activeFrom, activeUntil, lastAccessCheck sql.NullTime

	err := row.Scan(
		&restaurant.ID, &restaurant.OwnerID, &restaurant.Name, &restaurant.Slug,
		&description, &logoURL, &coverImageURL, &email, &restaurant.Phone,
		&website, &addressLine1, &addressLine2, &city,
		&state, &zipCode, &restaurant.Address.Country,
		&latitude, &longitude, &restaurant.Timezone, &restaurant.Currency,
		&restaurant.TaxRate, &restaurant.ServiceChargeRate, &restaurant.SubscriptionTier,
		&restaurant.SubscriptionStatus, &restaurant.SubscriptionExpiresAt, &restaurant.TrialEndsAt,
		&restaurant.TableCount, &restaurant.MaxStaffCount, &restaurant.IsActive,
		&restaurant.OnboardingCompleted, &restaurant.OnboardingStep,
		&featuresJSON, &activeFrom, &activeUntil, &lastAccessCheck,
		&restaurant.CreatedAt, &restaurant.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	restaurant.Description = description.String
	restaurant.LogoURL = logoURL.String
	restaurant.CoverImageURL = coverImageURL.String
	restaurant.Email = email.String
	restaurant.Website = website.String
	restaurant.Address.Line1 = addressLine1.String
	restaurant.Address.Line2 = addressLine2.String
	restaurant.Address.City = city.String
	restaurant.Address.State = state.String
	restaurant.Address.ZipCode = zipCode.String

	if latitude.Valid && longitude.Valid {
		restaurant.Location = &domain.Location{
			Latitude:  latitude.Float64,
			Longitude: longitude.Float64,
		}
	}

	if activeFrom.Valid {
		restaurant.ActiveFrom = &activeFrom.Time
	}
	if activeUntil.Valid {
		restaurant.ActiveUntil = &activeUntil.Time
	}
	if lastAccessCheck.Valid {
		restaurant.LastAccessCheck = &lastAccessCheck.Time
	}

	if featuresJSON != nil {
		json.Unmarshal(featuresJSON, &restaurant.FeaturesEnabled)
	}

	return &restaurant, nil
}

func (r *RestaurantRepository) scanRestaurantFromRows(rows *sql.Rows) (*domain.Restaurant, error) {
	var restaurant domain.Restaurant
	var latitude, longitude sql.NullFloat64
	var featuresJSON []byte
	var description, logoURL, coverImageURL, email, website, addressLine1, addressLine2, city, state, zipCode sql.NullString
	var activeFrom, activeUntil, lastAccessCheck sql.NullTime

	err := rows.Scan(
		&restaurant.ID, &restaurant.OwnerID, &restaurant.Name, &restaurant.Slug,
		&description, &logoURL, &coverImageURL, &email, &restaurant.Phone,
		&website, &addressLine1, &addressLine2, &city,
		&state, &zipCode, &restaurant.Address.Country,
		&latitude, &longitude, &restaurant.Timezone, &restaurant.Currency,
		&restaurant.TaxRate, &restaurant.ServiceChargeRate, &restaurant.SubscriptionTier,
		&restaurant.SubscriptionStatus, &restaurant.SubscriptionExpiresAt, &restaurant.TrialEndsAt,
		&restaurant.TableCount, &restaurant.MaxStaffCount, &restaurant.IsActive,
		&restaurant.OnboardingCompleted, &restaurant.OnboardingStep,
		&featuresJSON, &activeFrom, &activeUntil, &lastAccessCheck,
		&restaurant.CreatedAt, &restaurant.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	restaurant.Description = description.String
	restaurant.LogoURL = logoURL.String
	restaurant.CoverImageURL = coverImageURL.String
	restaurant.Email = email.String
	restaurant.Website = website.String
	restaurant.Address.Line1 = addressLine1.String
	restaurant.Address.Line2 = addressLine2.String
	restaurant.Address.City = city.String
	restaurant.Address.State = state.String
	restaurant.Address.ZipCode = zipCode.String

	if latitude.Valid && longitude.Valid {
		restaurant.Location = &domain.Location{
			Latitude:  latitude.Float64,
			Longitude: longitude.Float64,
		}
	}

	if activeFrom.Valid {
		restaurant.ActiveFrom = &activeFrom.Time
	}
	if activeUntil.Valid {
		restaurant.ActiveUntil = &activeUntil.Time
	}
	if lastAccessCheck.Valid {
		restaurant.LastAccessCheck = &lastAccessCheck.Time
	}

	if featuresJSON != nil {
		json.Unmarshal(featuresJSON, &restaurant.FeaturesEnabled)
	}

	return &restaurant, nil
}

// scanRestaurantFromSqlxRows is the same as scanRestaurantFromRows but for sqlx.Rows
func (r *RestaurantRepository) scanRestaurantFromSqlxRows(rows *sqlx.Rows) (*domain.Restaurant, error) {
	var restaurant domain.Restaurant
	var latitude, longitude sql.NullFloat64
	var featuresJSON []byte
	var description, logoURL, coverImageURL, email, website, addressLine1, addressLine2, city, state, zipCode sql.NullString
	var activeFrom, activeUntil, lastAccessCheck sql.NullTime

	err := rows.Scan(
		&restaurant.ID, &restaurant.OwnerID, &restaurant.Name, &restaurant.Slug,
		&description, &logoURL, &coverImageURL, &email, &restaurant.Phone,
		&website, &addressLine1, &addressLine2, &city,
		&state, &zipCode, &restaurant.Address.Country,
		&latitude, &longitude, &restaurant.Timezone, &restaurant.Currency,
		&restaurant.TaxRate, &restaurant.ServiceChargeRate, &restaurant.SubscriptionTier,
		&restaurant.SubscriptionStatus, &restaurant.SubscriptionExpiresAt, &restaurant.TrialEndsAt,
		&restaurant.TableCount, &restaurant.MaxStaffCount, &restaurant.IsActive,
		&restaurant.OnboardingCompleted, &restaurant.OnboardingStep,
		&featuresJSON, &activeFrom, &activeUntil, &lastAccessCheck,
		&restaurant.CreatedAt, &restaurant.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	restaurant.Description = description.String
	restaurant.LogoURL = logoURL.String
	restaurant.CoverImageURL = coverImageURL.String
	restaurant.Email = email.String
	restaurant.Website = website.String
	restaurant.Address.Line1 = addressLine1.String
	restaurant.Address.Line2 = addressLine2.String
	restaurant.Address.City = city.String
	restaurant.Address.State = state.String
	restaurant.Address.ZipCode = zipCode.String

	if latitude.Valid && longitude.Valid {
		restaurant.Location = &domain.Location{
			Latitude:  latitude.Float64,
			Longitude: longitude.Float64,
		}
	}

	if activeFrom.Valid {
		restaurant.ActiveFrom = &activeFrom.Time
	}
	if activeUntil.Valid {
		restaurant.ActiveUntil = &activeUntil.Time
	}
	if lastAccessCheck.Valid {
		restaurant.LastAccessCheck = &lastAccessCheck.Time
	}

	if featuresJSON != nil {
		json.Unmarshal(featuresJSON, &restaurant.FeaturesEnabled)
	}

	return &restaurant, nil
}

// NameExists checks if a restaurant with the given name already exists.
func (r *RestaurantRepository) NameExists(ctx context.Context, name string) (bool, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var exists bool
	query := `SELECT EXISTS(SELECT 1 FROM restaurants WHERE LOWER(name) = LOWER($1) AND deleted_at IS NULL)`
	if err := r.db.GetContext(ctx, &exists, query, name); err != nil {
		return false, errors.Wrap(err, "failed to check restaurant name", errors.CodeDBQuery)
	}

	return exists, nil
}

// CreateWithTx creates a new restaurant within a transaction.
func (r *RestaurantRepository) CreateWithTx(ctx context.Context, tx *sqlx.Tx, restaurant *domain.Restaurant) error {
	query := `
		INSERT INTO restaurants (
			id, owner_id, name, slug, description, logo_url, cover_image_url,
			email, phone, website, address, address_line1, address_line2, city, state, zip_code, country,
			latitude, longitude, timezone, currency, tax_rate, service_charge_rate,
			subscription_tier, subscription_status, subscription_expires_at, trial_ends_at,
			table_count, max_staff_count, is_active, onboarding_completed, onboarding_step,
			features_enabled, status, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
			$18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36
		)
	`

	if restaurant.ID == uuid.Nil {
		restaurant.ID = uuid.New()
	}
	if restaurant.CreatedAt.IsZero() {
		restaurant.CreatedAt = time.Now()
	}
	restaurant.UpdatedAt = time.Now()

	if restaurant.SubscriptionStatus == domain.SubscriptionTrial && restaurant.TrialEndsAt == nil {
		trialEnd := time.Now().Add(14 * 24 * time.Hour)
		restaurant.TrialEndsAt = &trialEnd
	}

	var latitude, longitude *float64
	if restaurant.Location != nil && restaurant.Location.IsSet() {
		latitude = &restaurant.Location.Latitude
		longitude = &restaurant.Location.Longitude
	}

	featuresJSON, _ := json.Marshal(restaurant.FeaturesEnabled)

	fullAddress := restaurant.Address.Line1
	if restaurant.Address.Line2 != "" {
		fullAddress += ", " + restaurant.Address.Line2
	}
	if restaurant.Address.City != "" {
		fullAddress += ", " + restaurant.Address.City
	}

	// Default status to "active" if not set
	status := "active"
	if restaurant.Status != "" {
		status = restaurant.Status
	}

	_, err := tx.ExecContext(ctx, query,
		restaurant.ID,
		restaurant.OwnerID,
		restaurant.Name,
		restaurant.Slug,
		NullStringVal(restaurant.Description),
		NullStringVal(restaurant.LogoURL),
		NullStringVal(restaurant.CoverImageURL),
		restaurant.Email,
		restaurant.Phone,
		NullStringVal(restaurant.Website),
		fullAddress,
		restaurant.Address.Line1,
		NullStringVal(restaurant.Address.Line2),
		restaurant.Address.City,
		restaurant.Address.State,
		restaurant.Address.ZipCode,
		restaurant.Address.Country,
		latitude,
		longitude,
		restaurant.Timezone,
		restaurant.Currency,
		restaurant.TaxRate,
		restaurant.ServiceChargeRate,
		restaurant.SubscriptionTier,
		restaurant.SubscriptionStatus,
		restaurant.SubscriptionExpiresAt,
		restaurant.TrialEndsAt,
		restaurant.TableCount,
		restaurant.MaxStaffCount,
		restaurant.IsActive,
		restaurant.OnboardingCompleted,
		restaurant.OnboardingStep,
		featuresJSON,
		status,
		restaurant.CreatedAt,
		restaurant.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return errors.Conflict("restaurant", "slug", restaurant.Slug)
		}
		return errors.Wrap(err, "failed to create restaurant")
	}

	return nil
}

// UpdateStatusWithTx updates a restaurant's status within a transaction.
func (r *RestaurantRepository) UpdateStatusWithTx(ctx context.Context, tx *sqlx.Tx, restaurantID uuid.UUID, status string) error {
	query := `UPDATE restaurants SET status = $1, updated_at = NOW() WHERE id = $2`
	result, err := tx.ExecContext(ctx, query, status, restaurantID)
	if err != nil {
		return errors.Wrap(err, "failed to update restaurant status", errors.CodeDBQuery)
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.NotFound("restaurant", "id", restaurantID.String())
	}

	return nil
}

// UpdateLastAccessCheck updates the last access check timestamp for a restaurant.
func (r *RestaurantRepository) UpdateLastAccessCheck(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE restaurants SET last_access_check = NOW() WHERE id = $1 AND deleted_at IS NULL`
	_, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to update last access check")
	}
	return nil
}

func isUniqueViolation(err error) bool {
	if pqErr, ok := err.(*pq.Error); ok {
		return pqErr.Code == "23505" // unique_violation
	}
	return false
}

// Ensure interface is implemented
var _ domain.RestaurantRepository = (*RestaurantRepository)(nil)
