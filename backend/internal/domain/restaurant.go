// Package domain contains the core business entities and interfaces.
package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// SubscriptionTier represents the subscription level of a restaurant.
type SubscriptionTier string

const (
	TierFree       SubscriptionTier = "FREE"
	TierBasic      SubscriptionTier = "BASIC"
	TierPremium    SubscriptionTier = "PREMIUM"
	TierEnterprise SubscriptionTier = "ENTERPRISE"
)

// IsValid checks if the subscription tier is valid.
func (t SubscriptionTier) IsValid() bool {
	switch t {
	case TierFree, TierBasic, TierPremium, TierEnterprise:
		return true
	}
	return false
}

// SubscriptionStatus represents the status of a subscription.
type SubscriptionStatus string

const (
	SubscriptionActive    SubscriptionStatus = "ACTIVE"
	SubscriptionTrial     SubscriptionStatus = "TRIAL"
	SubscriptionSuspended SubscriptionStatus = "SUSPENDED"
	SubscriptionCancelled SubscriptionStatus = "CANCELLED"
)

// StaffRole represents a staff member's role within a restaurant.
type StaffRole string

const (
	StaffRoleOwner   StaffRole = "OWNER"
	StaffRoleManager StaffRole = "MANAGER"
	StaffRoleStaff   StaffRole = "STAFF"
	StaffRoleKitchen StaffRole = "KITCHEN"
	StaffRoleCashier StaffRole = "CASHIER"
)

// Address represents a physical address.
type Address struct {
	Line1   string `json:"line1" db:"address_line1"`
	Line2   string `json:"line2,omitempty" db:"address_line2"`
	City    string `json:"city" db:"city"`
	State   string `json:"state" db:"state"`
	ZipCode string `json:"zipCode" db:"zip_code"`
	Country string `json:"country" db:"country"`
}

// FullAddress returns the complete address as a single string.
func (a *Address) FullAddress() string {
	addr := a.Line1
	if a.Line2 != "" {
		addr += ", " + a.Line2
	}
	addr += ", " + a.City + ", " + a.State + " " + a.ZipCode + ", " + a.Country
	return addr
}

// Location represents geographic coordinates.
type Location struct {
	Latitude  float64 `json:"latitude" db:"latitude"`
	Longitude float64 `json:"longitude" db:"longitude"`
}

// IsSet checks if location coordinates are set.
func (l *Location) IsSet() bool {
	return l.Latitude != 0 || l.Longitude != 0
}

// Restaurant represents a restaurant/shop in the system.
type Restaurant struct {
	ID                    uuid.UUID           `json:"id" db:"id"`
	OwnerID               *uuid.UUID          `json:"ownerId" db:"owner_id"`
	Name                  string              `json:"name" db:"name"`
	Type                  string              `json:"type" db:"type"`
	Slug                  string              `json:"slug" db:"slug"`
	Description           string              `json:"description,omitempty" db:"description"`
	LogoURL               string              `json:"logoUrl,omitempty" db:"logo_url"`
	CoverImageURL         string              `json:"coverImageUrl,omitempty" db:"cover_image_url"`
	Email                 string              `json:"email" db:"email"`
	Phone                 string              `json:"phone" db:"phone"`
	Website               string              `json:"website,omitempty" db:"website"`
	Address               Address             `json:"address"`
	Location              *Location           `json:"location,omitempty"`
	Timezone              string              `json:"timezone" db:"timezone"`
	Currency              string              `json:"currency" db:"currency"`
	TaxRate               float64             `json:"taxRate" db:"tax_rate"`
	ServiceChargeRate     float64             `json:"serviceChargeRate" db:"service_charge_rate"`
	SubscriptionTier      SubscriptionTier    `json:"subscriptionTier" db:"subscription_tier"`
	SubscriptionStatus    SubscriptionStatus  `json:"subscriptionStatus" db:"subscription_status"`
	SubscriptionExpiresAt *time.Time          `json:"subscriptionExpiresAt,omitempty" db:"subscription_expires_at"`
	TrialEndsAt           *time.Time          `json:"trialEndsAt,omitempty" db:"trial_ends_at"`
	TableCount            int                 `json:"tableCount" db:"table_count"`
	MaxStaffCount         int                 `json:"maxStaffCount" db:"max_staff_count"`
	Status                string              `json:"status" db:"status"`
	IsActive              bool                `json:"isActive" db:"is_active"`
	OnboardingCompleted   bool                `json:"onboardingCompleted" db:"onboarding_completed"`
	OnboardingStep        int                 `json:"onboardingStep" db:"onboarding_step"`
	FeaturesEnabled       map[string]bool     `json:"featuresEnabled" db:"features_enabled"`
	Settings              *RestaurantSettings `json:"settings,omitempty"`
	BusinessHours         []BusinessHour      `json:"businessHours,omitempty"`
	ActiveFrom            *time.Time          `json:"activeFrom,omitempty" db:"active_from"`
	ActiveUntil           *time.Time          `json:"activeUntil,omitempty" db:"active_until"`
	LastAccessCheck       *time.Time          `json:"lastAccessCheck,omitempty" db:"last_access_check"`
	CreatedAt             time.Time           `json:"createdAt" db:"created_at"`
	UpdatedAt             time.Time           `json:"updatedAt" db:"updated_at"`
	DeletedAt             *time.Time          `json:"-" db:"deleted_at"`
}

// IsSubscriptionActive checks if the restaurant has an active subscription.
func (r *Restaurant) IsSubscriptionActive() bool {
	if r.SubscriptionStatus != SubscriptionActive && r.SubscriptionStatus != SubscriptionTrial {
		return false
	}

	// Check expiration
	if r.SubscriptionStatus == SubscriptionActive && r.SubscriptionExpiresAt != nil {
		return r.SubscriptionExpiresAt.After(time.Now())
	}

	// Check trial expiration
	if r.SubscriptionStatus == SubscriptionTrial && r.TrialEndsAt != nil {
		return r.TrialEndsAt.After(time.Now())
	}

	return true
}

// CanAddTable checks if the restaurant can add more tables.
func (r *Restaurant) CanAddTable(currentCount int) bool {
	limits := GetTierLimits(r.SubscriptionTier)
	if limits.MaxTables == -1 {
		return true // Unlimited
	}
	return currentCount < limits.MaxTables
}

// CanAddStaff checks if the restaurant can add more staff.
func (r *Restaurant) CanAddStaff(currentCount int) bool {
	limits := GetTierLimits(r.SubscriptionTier)
	if limits.MaxStaff == -1 {
		return true // Unlimited
	}
	return currentCount < limits.MaxStaff
}

// HasFeature checks if a feature is enabled for this restaurant's tier.
func (r *Restaurant) HasFeature(feature string) bool {
	limits := GetTierLimits(r.SubscriptionTier)
	return limits.Features[feature]
}

// RestaurantSettings represents configurable settings for a restaurant.
type RestaurantSettings struct {
	ID                       uuid.UUID `json:"id" db:"id"`
	RestaurantID             uuid.UUID `json:"restaurantId" db:"restaurant_id"`
	AllowOnlineOrdering      bool      `json:"allowOnlineOrdering" db:"allow_online_ordering"`
	RequireCustomerInfo      bool      `json:"requireCustomerInfo" db:"require_customer_info"`
	AutoAcceptOrders         bool      `json:"autoAcceptOrders" db:"auto_accept_orders"`
	EnableTableService       bool      `json:"enableTableService" db:"enable_table_service"`
	EnableTakeout            bool      `json:"enableTakeout" db:"enable_takeout"`
	EnableDelivery           bool      `json:"enableDelivery" db:"enable_delivery"`
	MinimumOrderAmount       float64   `json:"minimumOrderAmount" db:"minimum_order_amount"`
	MaxItemsPerOrder         int       `json:"maxItemsPerOrder" db:"max_items_per_order"`
	OrderPreparationTime     int       `json:"orderPreparationTime" db:"order_preparation_time"`
	MaxOrdersPerHour         int       `json:"maxOrdersPerHour" db:"max_orders_per_hour"`
	EnableTips               bool      `json:"enableTips" db:"enable_tips"`
	SuggestedTipPercentages  []int     `json:"suggestedTipPercentages" db:"suggested_tip_percentages"`
	EnableSplitPayment       bool      `json:"enableSplitPayment" db:"enable_split_payment"`
	EnableCashPayment        bool      `json:"enableCashPayment" db:"enable_cash_payment"`
	EnableCardPayment        bool      `json:"enableCardPayment" db:"enable_card_payment"`
	ReceiptHeaderText        string    `json:"receiptHeaderText,omitempty" db:"receipt_header_text"`
	ReceiptFooterText        string    `json:"receiptFooterText,omitempty" db:"receipt_footer_text"`
	ReceiptShowLogo          bool      `json:"receiptShowLogo" db:"receipt_show_logo"`
	ReceiptShowAddress       bool      `json:"receiptShowAddress" db:"receipt_show_address"`
	NotifyNewOrderEmail      bool      `json:"notifyNewOrderEmail" db:"notify_new_order_email"`
	NotifyNewOrderSMS        bool      `json:"notifyNewOrderSms" db:"notify_new_order_sms"`
	NotifyOrderReadyCustomer bool      `json:"notifyOrderReadyCustomer" db:"notify_order_ready_customer"`
	NotificationSound        bool      `json:"notificationSound" db:"notification_sound"`
	KitchenDisplayEnabled    bool      `json:"kitchenDisplayEnabled" db:"kitchen_display_enabled"`
	KitchenDisplayColumns    int       `json:"kitchenDisplayColumns" db:"kitchen_display_columns"`
	KitchenDisplayAutoPrint  bool      `json:"kitchenDisplayAutoPrint" db:"kitchen_display_auto_print"`
	EnableLoyaltyProgram     bool      `json:"enableLoyaltyProgram" db:"enable_loyalty_program"`
	LoyaltyPointsPerDollar   int       `json:"loyaltyPointsPerDollar" db:"loyalty_points_per_dollar"`
	LoyaltyRedemptionRate    float64   `json:"loyaltyRedemptionRate" db:"loyalty_points_redemption_rate"`
	QRCodeStyle              string    `json:"qrCodeStyle" db:"qr_code_style"`
	QRCodeLogoEnabled        bool      `json:"qrCodeLogoEnabled" db:"qr_code_logo_enabled"`
	QRCodeColor              string    `json:"qrCodeColor" db:"qr_code_color"`
	CustomCSS                string    `json:"customCss,omitempty" db:"custom_css"`
	CustomDomain             string    `json:"customDomain,omitempty" db:"custom_domain"`
	APIKeyEnabled            bool      `json:"apiKeyEnabled" db:"api_key_enabled"`
	WebhookURL               string    `json:"webhookUrl,omitempty" db:"webhook_url"`
	CreatedAt                time.Time `json:"createdAt" db:"created_at"`
	UpdatedAt                time.Time `json:"updatedAt" db:"updated_at"`
}

// BusinessHour represents the opening hours for a specific day.
type BusinessHour struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	RestaurantID uuid.UUID  `json:"restaurantId" db:"restaurant_id"`
	DayOfWeek    int        `json:"dayOfWeek" db:"day_of_week"` // 0 = Sunday
	IsOpen       bool       `json:"isOpen" db:"is_open"`
	OpenTime     time.Time  `json:"openTime" db:"open_time"`
	CloseTime    time.Time  `json:"closeTime" db:"close_time"`
	BreakStart   *time.Time `json:"breakStart,omitempty" db:"break_start"`
	BreakEnd     *time.Time `json:"breakEnd,omitempty" db:"break_end"`
	Notes        string     `json:"notes,omitempty" db:"notes"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
	UpdatedAt    time.Time  `json:"updatedAt" db:"updated_at"`
}

// DayName returns the name of the day.
func (bh *BusinessHour) DayName() string {
	days := []string{"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"}
	if bh.DayOfWeek >= 0 && bh.DayOfWeek < 7 {
		return days[bh.DayOfWeek]
	}
	return ""
}

// SpecialHour represents special operating hours for specific dates.
type SpecialHour struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	RestaurantID uuid.UUID  `json:"restaurantId" db:"restaurant_id"`
	Date         time.Time  `json:"date" db:"date"`
	IsClosed     bool       `json:"isClosed" db:"is_closed"`
	OpenTime     *time.Time `json:"openTime,omitempty" db:"open_time"`
	CloseTime    *time.Time `json:"closeTime,omitempty" db:"close_time"`
	Reason       string     `json:"reason,omitempty" db:"reason"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
	UpdatedAt    time.Time  `json:"updatedAt" db:"updated_at"`
}

// RestaurantStaff represents a staff member assigned to a restaurant.
type RestaurantStaff struct {
	ID              uuid.UUID         `json:"id" db:"id"`
	RestaurantID    uuid.UUID         `json:"restaurantId" db:"restaurant_id"`
	UserID          uuid.UUID         `json:"userId" db:"user_id"`
	Role            StaffRole         `json:"role" db:"role"`
	Permissions     map[string]bool   `json:"permissions" db:"permissions"`
	IsPrimary       bool              `json:"isPrimary" db:"is_primary"`
	CanManageOrders bool              `json:"canManageOrders" db:"can_manage_orders"`
	CanManageMenu   bool              `json:"canManageMenu" db:"can_manage_menu"`
	CanManageTables bool              `json:"canManageTables" db:"can_manage_tables"`
	CanViewReports  bool              `json:"canViewReports" db:"can_view_reports"`
	AssignedAt      time.Time         `json:"assignedAt" db:"assigned_at"`
	AssignedBy      *uuid.UUID        `json:"assignedBy,omitempty" db:"assigned_by"`
	Notes           string            `json:"notes,omitempty" db:"notes"`
	User            *User             `json:"user,omitempty"` // Populated on queries
	CreatedAt       time.Time         `json:"createdAt" db:"created_at"`
	UpdatedAt       time.Time         `json:"updatedAt" db:"updated_at"`
}

// StaffInvitation represents a pending staff invitation.
type StaffInvitation struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	RestaurantID uuid.UUID  `json:"restaurantId" db:"restaurant_id"`
	Email        string     `json:"email" db:"email"`
	Role         StaffRole  `json:"role" db:"role"`
	TokenHash    string     `json:"-" db:"token_hash"`
	ExpiresAt    time.Time  `json:"expiresAt" db:"expires_at"`
	AcceptedAt   *time.Time `json:"acceptedAt,omitempty" db:"accepted_at"`
	InvitedBy    uuid.UUID  `json:"invitedBy" db:"invited_by"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
}

// IsExpired checks if the invitation has expired.
func (i *StaffInvitation) IsExpired() bool {
	return i.ExpiresAt.Before(time.Now())
}

// IsAccepted checks if the invitation has been accepted.
func (i *StaffInvitation) IsAccepted() bool {
	return i.AcceptedAt != nil
}

// SubscriptionLimits represents the limits for a subscription tier.
type SubscriptionLimits struct {
	Tier               SubscriptionTier `json:"tier" db:"tier"`
	MaxTables          int              `json:"maxTables" db:"max_tables"`
	MaxStaff           int              `json:"maxStaff" db:"max_staff"`
	MaxMenuItems       int              `json:"maxMenuItems" db:"max_menu_items"`
	MaxOrdersPerMonth  *int             `json:"maxOrdersPerMonth,omitempty" db:"max_orders_per_month"`
	MaxStorageMB       int              `json:"maxStorageMb" db:"max_storage_mb"`
	Features           map[string]bool  `json:"features" db:"features"`
	PriceMonthly       float64          `json:"priceMonthly" db:"price_monthly"`
	PriceYearly        float64          `json:"priceYearly" db:"price_yearly"`
}

// GetTierLimits returns the limits for a subscription tier.
func GetTierLimits(tier SubscriptionTier) *SubscriptionLimits {
	// Default limits - in production, these would come from the database
	limits := map[SubscriptionTier]*SubscriptionLimits{
		TierFree: {
			Tier:          TierFree,
			MaxTables:     5,
			MaxStaff:      2,
			MaxMenuItems:  25,
			MaxStorageMB:  50,
			Features: map[string]bool{
				"online_ordering":  false,
				"delivery":         false,
				"loyalty_program":  false,
				"api_access":       false,
				"custom_domain":    false,
				"white_label":      false,
				"priority_support": false,
			},
			PriceMonthly: 0,
			PriceYearly:  0,
		},
		TierBasic: {
			Tier:          TierBasic,
			MaxTables:     20,
			MaxStaff:      10,
			MaxMenuItems:  100,
			MaxStorageMB:  500,
			Features: map[string]bool{
				"online_ordering":  true,
				"delivery":         false,
				"loyalty_program":  false,
				"api_access":       false,
				"custom_domain":    false,
				"white_label":      false,
				"priority_support": false,
			},
			PriceMonthly: 29.99,
			PriceYearly:  299.99,
		},
		TierPremium: {
			Tier:          TierPremium,
			MaxTables:     100,
			MaxStaff:      50,
			MaxMenuItems:  500,
			MaxStorageMB:  2000,
			Features: map[string]bool{
				"online_ordering":  true,
				"delivery":         true,
				"loyalty_program":  true,
				"api_access":       true,
				"custom_domain":    false,
				"white_label":      false,
				"priority_support": true,
			},
			PriceMonthly: 79.99,
			PriceYearly:  799.99,
		},
		TierEnterprise: {
			Tier:          TierEnterprise,
			MaxTables:     -1, // Unlimited
			MaxStaff:      -1,
			MaxMenuItems:  -1,
			MaxStorageMB:  -1,
			Features: map[string]bool{
				"online_ordering":  true,
				"delivery":         true,
				"loyalty_program":  true,
				"api_access":       true,
				"custom_domain":    true,
				"white_label":      true,
				"priority_support": true,
			},
			PriceMonthly: 199.99,
			PriceYearly:  1999.99,
		},
	}

	if l, ok := limits[tier]; ok {
		return l
	}
	return limits[TierFree]
}

// RestaurantFilter represents filters for listing restaurants.
type RestaurantFilter struct {
	OwnerID            *uuid.UUID
	Status             *string
	SubscriptionTier   *SubscriptionTier
	SubscriptionStatus *SubscriptionStatus
	IsActive           *bool
	Search             string
	City               string
	State              string
	Country            string
	Page               int
	PageSize           int
	SortBy             string
	SortOrder          string
}

// RestaurantRepository defines the interface for restaurant data access.
type RestaurantRepository interface {
	// Create creates a new restaurant.
	Create(ctx context.Context, restaurant *Restaurant) error

	// GetByID retrieves a restaurant by ID.
	GetByID(ctx context.Context, id uuid.UUID) (*Restaurant, error)

	// GetBySlug retrieves a restaurant by slug.
	GetBySlug(ctx context.Context, slug string) (*Restaurant, error)

	// GetByOwnerID retrieves all restaurants owned by a user.
	GetByOwnerID(ctx context.Context, ownerID uuid.UUID) ([]*Restaurant, error)

	// List retrieves restaurants with filters and pagination.
	List(ctx context.Context, filter *RestaurantFilter) ([]*Restaurant, int, error)

	// Update updates a restaurant.
	Update(ctx context.Context, restaurant *Restaurant) error

	// Delete soft-deletes a restaurant.
	Delete(ctx context.Context, id uuid.UUID) error

	// SlugExists checks if a slug already exists.
	SlugExists(ctx context.Context, slug string, excludeID *uuid.UUID) (bool, error)

	// GenerateSlug generates a unique slug from a name.
	GenerateSlug(ctx context.Context, name string) (string, error)

	// GetSettings retrieves restaurant settings.
	GetSettings(ctx context.Context, restaurantID uuid.UUID) (*RestaurantSettings, error)

	// UpdateSettings updates restaurant settings.
	UpdateSettings(ctx context.Context, settings *RestaurantSettings) error

	// GetBusinessHours retrieves business hours for a restaurant.
	GetBusinessHours(ctx context.Context, restaurantID uuid.UUID) ([]BusinessHour, error)

	// SetBusinessHours sets business hours for a restaurant.
	SetBusinessHours(ctx context.Context, restaurantID uuid.UUID, hours []BusinessHour) error

	// GetSpecialHours retrieves special hours for a restaurant.
	GetSpecialHours(ctx context.Context, restaurantID uuid.UUID, from, to time.Time) ([]SpecialHour, error)

	// SetSpecialHour sets a special hour entry.
	SetSpecialHour(ctx context.Context, hour *SpecialHour) error

	// DeleteSpecialHour removes a special hour entry.
	DeleteSpecialHour(ctx context.Context, id uuid.UUID) error

	// IsOpen checks if a restaurant is currently open.
	IsOpen(ctx context.Context, restaurantID uuid.UUID, checkTime time.Time) (bool, error)

	// GetStaff retrieves all staff for a restaurant.
	GetStaff(ctx context.Context, restaurantID uuid.UUID) ([]*RestaurantStaff, error)

	// GetStaffByUserID retrieves staff assignment by user ID.
	GetStaffByUserID(ctx context.Context, restaurantID, userID uuid.UUID) (*RestaurantStaff, error)

	// AssignStaff assigns a user as staff to a restaurant.
	AssignStaff(ctx context.Context, staff *RestaurantStaff) error

	// UpdateStaff updates a staff assignment.
	UpdateStaff(ctx context.Context, staff *RestaurantStaff) error

	// RemoveStaff removes a staff assignment.
	RemoveStaff(ctx context.Context, restaurantID, userID uuid.UUID) error

	// CountStaff counts staff members for a restaurant.
	CountStaff(ctx context.Context, restaurantID uuid.UUID) (int, error)

	// GetUserRestaurants retrieves restaurants a user has access to.
	GetUserRestaurants(ctx context.Context, userID uuid.UUID) ([]*Restaurant, error)

	// CanUserAccessRestaurant checks if a user can access a restaurant.
	CanUserAccessRestaurant(ctx context.Context, userID, restaurantID uuid.UUID) (bool, error)

	// NameExists checks if a restaurant with the given name already exists.
	NameExists(ctx context.Context, name string) (bool, error)

	// CreateWithTx creates a new restaurant within a transaction.
	CreateWithTx(ctx context.Context, tx *sqlx.Tx, restaurant *Restaurant) error

	// UpdateStatusWithTx updates a restaurant's status within a transaction.
	UpdateStatusWithTx(ctx context.Context, tx *sqlx.Tx, restaurantID uuid.UUID, status string) error

	// UpdateLastAccessCheck updates the last access check timestamp.
	UpdateLastAccessCheck(ctx context.Context, id uuid.UUID) error
}
