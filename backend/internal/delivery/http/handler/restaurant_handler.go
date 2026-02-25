// Package handler provides HTTP handlers for the API.
package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// RestaurantHandler handles restaurant-related HTTP requests.
type RestaurantHandler struct {
	restaurantUC *usecase.RestaurantUseCase
	orderUC      *usecase.OrderUseCase
	tableUC      *usecase.TableUseCase
	logger       *zap.Logger
	validate     *validator.Validate
}

// NewRestaurantHandler creates a new RestaurantHandler.
func NewRestaurantHandler(restaurantUC *usecase.RestaurantUseCase, orderUC *usecase.OrderUseCase, tableUC *usecase.TableUseCase, logger *zap.Logger) *RestaurantHandler {
	return &RestaurantHandler{
		restaurantUC: restaurantUC,
		orderUC:      orderUC,
		tableUC:      tableUC,
		logger:       logger,
		validate:     validator.New(),
	}
}

// ============================================================================
// Request/Response DTOs
// ============================================================================

// CreateRestaurantRequest represents the create restaurant request.
type CreateRestaurantRequest struct {
	OwnerID           string   `json:"ownerId" binding:"required,uuid"`
	Name              string   `json:"name" binding:"required,min=2,max=200"`
	Slug              string   `json:"slug" binding:"omitempty,max=50"`
	Description       string   `json:"description" binding:"max=2000"`
	Email             string   `json:"email" binding:"required,email"`
	Phone             string   `json:"phone" binding:"required,max=20"`
	Website           string   `json:"website" binding:"omitempty,url,max=255"`
	AddressLine1      string   `json:"addressLine1" binding:"required,max=255"`
	AddressLine2      string   `json:"addressLine2" binding:"max=255"`
	City              string   `json:"city" binding:"required,max=100"`
	State             string   `json:"state" binding:"required,max=100"`
	ZipCode           string   `json:"zipCode" binding:"required,max=20"`
	Country           string   `json:"country" binding:"required,len=2"`
	Latitude          *float64 `json:"latitude"`
	Longitude         *float64 `json:"longitude"`
	Timezone          string   `json:"timezone" binding:"required"`
	Currency          string   `json:"currency" binding:"required,len=3"`
	TaxRate           float64  `json:"taxRate" binding:"min=0,max=100"`
	ServiceChargeRate float64  `json:"serviceChargeRate" binding:"min=0,max=100"`
	SubscriptionTier  string   `json:"subscriptionTier" binding:"omitempty,oneof=FREE BASIC PREMIUM ENTERPRISE"`
}

// UpdateRestaurantRequest represents the update restaurant request.
type UpdateRestaurantRequest struct {
	Name              *string  `json:"name" binding:"omitempty,min=2,max=200"`
	Description       *string  `json:"description" binding:"omitempty,max=2000"`
	Email             *string  `json:"email" binding:"omitempty,email"`
	Phone             *string  `json:"phone" binding:"omitempty,max=20"`
	Website           *string  `json:"website" binding:"omitempty,url,max=255"`
	AddressLine1      *string  `json:"addressLine1" binding:"omitempty,max=255"`
	AddressLine2      *string  `json:"addressLine2" binding:"omitempty,max=255"`
	City              *string  `json:"city" binding:"omitempty,max=100"`
	State             *string  `json:"state" binding:"omitempty,max=100"`
	ZipCode           *string  `json:"zipCode" binding:"omitempty,max=20"`
	Country           *string  `json:"country" binding:"omitempty,len=2"`
	Latitude          *float64 `json:"latitude"`
	Longitude         *float64 `json:"longitude"`
	Timezone          *string  `json:"timezone"`
	Currency          *string  `json:"currency" binding:"omitempty,len=3"`
	TaxRate           *float64 `json:"taxRate" binding:"omitempty,min=0,max=100"`
	ServiceChargeRate *float64 `json:"serviceChargeRate" binding:"omitempty,min=0,max=100"`
	IsActive          *bool    `json:"isActive"`
}

// UpdateSettingsRequest represents the settings update request.
type UpdateSettingsRequest struct {
	AllowOnlineOrdering      *bool    `json:"allowOnlineOrdering"`
	RequireCustomerInfo      *bool    `json:"requireCustomerInfo"`
	AutoAcceptOrders         *bool    `json:"autoAcceptOrders"`
	EnableTableService       *bool    `json:"enableTableService"`
	EnableTakeout            *bool    `json:"enableTakeout"`
	EnableDelivery           *bool    `json:"enableDelivery"`
	MinimumOrderAmount       *float64 `json:"minimumOrderAmount"`
	MaxItemsPerOrder         *int     `json:"maxItemsPerOrder"`
	OrderPreparationTime     *int     `json:"orderPreparationTime"`
	EnableTips               *bool    `json:"enableTips"`
	SuggestedTipPercentages  []int    `json:"suggestedTipPercentages"`
	ReceiptHeaderText        *string  `json:"receiptHeaderText"`
	ReceiptFooterText        *string  `json:"receiptFooterText"`
	NotifyNewOrderEmail      *bool    `json:"notifyNewOrderEmail"`
	NotifyNewOrderSMS        *bool    `json:"notifyNewOrderSms"`
	NotifyOrderReadyCustomer *bool    `json:"notifyOrderReadyCustomer"`
	KitchenDisplayEnabled    *bool    `json:"kitchenDisplayEnabled"`
	KitchenDisplayColumns    *int     `json:"kitchenDisplayColumns"`
	EnableLoyaltyProgram     *bool    `json:"enableLoyaltyProgram"`
	LoyaltyPointsPerDollar   *int     `json:"loyaltyPointsPerDollar"`
	CustomDomain             *string  `json:"customDomain"`
	WebhookURL               *string  `json:"webhookUrl"`
}

// BusinessHourRequest represents a business hour entry.
type BusinessHourRequest struct {
	DayOfWeek  int    `json:"dayOfWeek" binding:"min=0,max=6"`
	IsOpen     bool   `json:"isOpen"`
	OpenTime   string `json:"openTime" binding:"required"`
	CloseTime  string `json:"closeTime" binding:"required"`
	BreakStart string `json:"breakStart"`
	BreakEnd   string `json:"breakEnd"`
	Notes      string `json:"notes"`
}

// AssignStaffRequest represents the staff assignment request.
type AssignStaffRequest struct {
	UserID          string `json:"userId" binding:"required,uuid"`
	Role            string `json:"role" binding:"required,oneof=MANAGER STAFF KITCHEN CASHIER"`
	CanManageOrders bool   `json:"canManageOrders"`
	CanManageMenu   bool   `json:"canManageMenu"`
	CanManageTables bool   `json:"canManageTables"`
	CanViewReports  bool   `json:"canViewReports"`
	Notes           string `json:"notes"`
}

// RestaurantResponse represents a restaurant in API responses.
type RestaurantResponse struct {
	ID                    string                    `json:"id"`
	OwnerID               string                    `json:"ownerId"`
	Name                  string                    `json:"name"`
	Slug                  string                    `json:"slug"`
	Description           string                    `json:"description,omitempty"`
	LogoURL               string                    `json:"logoUrl,omitempty"`
	CoverImageURL         string                    `json:"coverImageUrl,omitempty"`
	Email                 string                    `json:"email"`
	Phone                 string                    `json:"phone"`
	Website               string                    `json:"website,omitempty"`
	Address               AddressResponse           `json:"address"`
	Location              *LocationResponse         `json:"location,omitempty"`
	Timezone              string                    `json:"timezone"`
	Currency              string                    `json:"currency"`
	TaxRate               float64                   `json:"taxRate"`
	ServiceChargeRate     float64                   `json:"serviceChargeRate"`
	SubscriptionTier      string                    `json:"subscriptionTier"`
	SubscriptionStatus    string                    `json:"subscriptionStatus"`
	SubscriptionExpiresAt *string                   `json:"subscriptionExpiresAt,omitempty"`
	TrialEndsAt           *string                   `json:"trialEndsAt,omitempty"`
	TableCount            int                       `json:"tableCount"`
	MaxStaffCount         int                       `json:"maxStaffCount"`
	IsActive              bool                      `json:"isActive"`
	OnboardingCompleted   bool                      `json:"onboardingCompleted"`
	OnboardingStep        int                       `json:"onboardingStep"`
	FeaturesEnabled       map[string]bool           `json:"featuresEnabled,omitempty"`
	Settings              *SettingsResponse         `json:"settings,omitempty"`
	BusinessHours         []BusinessHourResponse    `json:"businessHours,omitempty"`
	CreatedAt             string                    `json:"createdAt"`
	UpdatedAt             string                    `json:"updatedAt"`
}

// AddressResponse represents an address in API responses.
type AddressResponse struct {
	Line1   string `json:"line1"`
	Line2   string `json:"line2,omitempty"`
	City    string `json:"city"`
	State   string `json:"state"`
	ZipCode string `json:"zipCode"`
	Country string `json:"country"`
}

// LocationResponse represents a location in API responses.
type LocationResponse struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// SettingsResponse represents settings in API responses.
type SettingsResponse struct {
	AllowOnlineOrdering      bool    `json:"allowOnlineOrdering"`
	RequireCustomerInfo      bool    `json:"requireCustomerInfo"`
	AutoAcceptOrders         bool    `json:"autoAcceptOrders"`
	EnableTableService       bool    `json:"enableTableService"`
	EnableTakeout            bool    `json:"enableTakeout"`
	EnableDelivery           bool    `json:"enableDelivery"`
	MinimumOrderAmount       float64 `json:"minimumOrderAmount"`
	MaxItemsPerOrder         int     `json:"maxItemsPerOrder"`
	OrderPreparationTime     int     `json:"orderPreparationTime"`
	EnableTips               bool    `json:"enableTips"`
	SuggestedTipPercentages  []int   `json:"suggestedTipPercentages"`
	ReceiptHeaderText        string  `json:"receiptHeaderText,omitempty"`
	ReceiptFooterText        string  `json:"receiptFooterText,omitempty"`
	NotifyNewOrderEmail      bool    `json:"notifyNewOrderEmail"`
	NotifyNewOrderSMS        bool    `json:"notifyNewOrderSms"`
	NotifyOrderReadyCustomer bool    `json:"notifyOrderReadyCustomer"`
	KitchenDisplayEnabled    bool    `json:"kitchenDisplayEnabled"`
	KitchenDisplayColumns    int     `json:"kitchenDisplayColumns"`
	EnableLoyaltyProgram     bool    `json:"enableLoyaltyProgram"`
	LoyaltyPointsPerDollar   int     `json:"loyaltyPointsPerDollar"`
	CustomDomain             string  `json:"customDomain,omitempty"`
	WebhookURL               string  `json:"webhookUrl,omitempty"`
}

// BusinessHourResponse represents business hours in API responses.
type BusinessHourResponse struct {
	ID         string  `json:"id"`
	DayOfWeek  int     `json:"dayOfWeek"`
	DayName    string  `json:"dayName"`
	IsOpen     bool    `json:"isOpen"`
	OpenTime   string  `json:"openTime"`
	CloseTime  string  `json:"closeTime"`
	BreakStart *string `json:"breakStart,omitempty"`
	BreakEnd   *string `json:"breakEnd,omitempty"`
	Notes      string  `json:"notes,omitempty"`
}

// StaffResponse represents staff in API responses.
type StaffResponse struct {
	ID              string `json:"id"`
	UserID          string `json:"userId"`
	Email           string `json:"email"`
	FirstName       string `json:"firstName"`
	LastName        string `json:"lastName"`
	Role            string `json:"role"`
	CanManageOrders bool   `json:"canManageOrders"`
	CanManageMenu   bool   `json:"canManageMenu"`
	CanManageTables bool   `json:"canManageTables"`
	CanViewReports  bool   `json:"canViewReports"`
	IsPrimary       bool   `json:"isPrimary"`
	AssignedAt      string `json:"assignedAt"`
}

// ============================================================================
// Handlers
// ============================================================================

// Create creates a new restaurant.
// POST /api/v1/restaurants
func (h *RestaurantHandler) Create(c *gin.Context) {
	var req CreateRestaurantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	ownerID, _ := uuid.Parse(req.OwnerID)

	input := &usecase.CreateRestaurantInput{
		OwnerID:           ownerID,
		Name:              req.Name,
		Slug:              req.Slug,
		Description:       req.Description,
		Email:             req.Email,
		Phone:             req.Phone,
		Website:           req.Website,
		AddressLine1:      req.AddressLine1,
		AddressLine2:      req.AddressLine2,
		City:              req.City,
		State:             req.State,
		ZipCode:           req.ZipCode,
		Country:           req.Country,
		Latitude:          req.Latitude,
		Longitude:         req.Longitude,
		Timezone:          req.Timezone,
		Currency:          req.Currency,
		TaxRate:           req.TaxRate,
		ServiceChargeRate: req.ServiceChargeRate,
		SubscriptionTier:  req.SubscriptionTier,
	}

	restaurant, err := h.restaurantUC.Create(c.Request.Context(), input)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"restaurant": h.toRestaurantResponse(restaurant),
	})
}

// List lists restaurants.
// GET /api/v1/restaurants
func (h *RestaurantHandler) List(c *gin.Context) {
	user, _ := middleware.GetUserFromContext(c)

	filter := &domain.RestaurantFilter{
		Page:     1,
		PageSize: 20,
	}

	// Parse query parameters
	if page := c.Query("page"); page != "" {
		if p, err := strconv.Atoi(page); err == nil && p > 0 {
			filter.Page = p
		}
	}
	if pageSize := c.Query("limit"); pageSize != "" {
		if ps, err := strconv.Atoi(pageSize); err == nil && ps > 0 && ps <= 100 {
			filter.PageSize = ps
		}
	}
	if search := c.Query("search"); search != "" {
		filter.Search = search
	}
	if tier := c.Query("tier"); tier != "" {
		t := domain.SubscriptionTier(tier)
		filter.SubscriptionTier = &t
	}
	if status := c.Query("status"); status != "" {
		s := domain.SubscriptionStatus(status)
		filter.SubscriptionStatus = &s
	}
	if isActive := c.Query("isActive"); isActive != "" {
		active := isActive == "true"
		filter.IsActive = &active
	}
	if city := c.Query("city"); city != "" {
		filter.City = city
	}
	if state := c.Query("state"); state != "" {
		filter.State = state
	}
	if sortBy := c.Query("sortBy"); sortBy != "" {
		filter.SortBy = sortBy
	}
	if sortOrder := c.Query("sortOrder"); sortOrder != "" {
		filter.SortOrder = sortOrder
	}

	// Non-admin users see restaurants they own OR are assigned to via restaurant_staff
	if user.Role != domain.RoleSuperAdmin {
		userRestaurants, err := h.restaurantUC.GetUserRestaurants(c.Request.Context(), user.ID)
		if err != nil {
			h.respondError(c, err)
			return
		}

		var response []RestaurantResponse
		for _, r := range userRestaurants {
			response = append(response, h.toRestaurantResponse(r))
		}

		c.JSON(http.StatusOK, gin.H{
			"restaurants": response,
			"pagination": gin.H{
				"page":       1,
				"pageSize":   len(response),
				"totalItems": len(response),
				"totalPages": 1,
			},
		})
		return
	}

	restaurants, total, err := h.restaurantUC.List(c.Request.Context(), filter)
	if err != nil {
		h.respondError(c, err)
		return
	}

	var response []RestaurantResponse
	for _, r := range restaurants {
		response = append(response, h.toRestaurantResponse(r))
	}

	c.JSON(http.StatusOK, gin.H{
		"restaurants": response,
		"pagination": gin.H{
			"page":       filter.Page,
			"pageSize":   filter.PageSize,
			"totalItems": total,
			"totalPages": (total + filter.PageSize - 1) / filter.PageSize,
		},
	})
}

// Get retrieves a restaurant by ID (alias for GetByID).
// GET /api/v1/restaurants/:id
func (h *RestaurantHandler) Get(c *gin.Context) {
	h.GetByID(c)
}

// GetStats retrieves restaurant statistics.
// GET /api/v1/restaurants/:id/stats
// Query params: from, to (optional, ISO8601 date or datetime) — when set, stats are for that range; otherwise today.
func (h *RestaurantHandler) GetStats(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	dateFrom, dateTo := h.parseStatsDateRange(c)

	// Order stats for the date range (completed revenue, counts)
	orderStats, err := h.orderUC.GetStats(c.Request.Context(), id, dateFrom, dateTo)
	if err != nil {
		h.logger.Error("failed to get order stats", zap.Error(err))
		orderStats = &domain.OrderStats{}
	}

	// Previous period stats for comparison (same duration, ending just before dateFrom)
	var prevStats *domain.OrderStats
	if c.Query("from") != "" && c.Query("to") != "" {
		dur := dateTo.Sub(dateFrom)
		prevEnd := dateFrom.Add(-time.Second)
		prevStart := prevEnd.Add(-dur)
		if prevStart.Before(prevEnd) {
			prevStats, _ = h.orderUC.GetStats(c.Request.Context(), id, prevStart, prevEnd)
		}
	}

	// Active orders count (real-time, not filtered by date)
	activeOrders, err := h.orderUC.GetActiveOrders(c.Request.Context(), id)
	if err != nil {
		h.logger.Error("failed to get active orders", zap.Error(err))
		activeOrders = nil
	}

	// Tables stats
	tableFilter := domain.TableFilter{
		RestaurantID: &id,
		Limit:        100,
	}
	tables, err := h.tableUC.List(c.Request.Context(), tableFilter)
	if err != nil {
		h.logger.Error("failed to get tables", zap.Error(err))
		tables = nil
	}
	tablesInUse := 0
	for _, table := range tables {
		if table.Status == domain.TableStatusOccupied {
			tablesInUse++
		}
	}

	resp := gin.H{
		"restaurantId": id,
		"from":         dateFrom.Format(time.RFC3339),
		"to":           dateTo.Format(time.RFC3339),
		"stats": gin.H{
			"totalOrders":     orderStats.TotalOrders,
			"completedOrders": orderStats.CompletedOrders,
			"ordersToday":     orderStats.TotalOrders,
			"revenueToday":    orderStats.TotalRevenue,
			"activeOrders":    len(activeOrders),
			"tablesInUse":     tablesInUse,
			"averageOrder":    orderStats.AverageOrder,
		},
	}
	if prevStats != nil {
		resp["previousPeriod"] = gin.H{
			"totalOrders":  prevStats.TotalOrders,
			"totalRevenue": prevStats.TotalRevenue,
		}
	}
	c.JSON(http.StatusOK, resp)
}

// parseStatsDateRange parses optional from/to query params; defaults to today (UTC).
func (h *RestaurantHandler) parseStatsDateRange(c *gin.Context) (dateFrom, dateTo time.Time) {
	now := time.Now()
	dateFrom = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	dateTo = time.Date(now.Year(), now.Month(), now.Day(), 23, 59, 59, 999999999, time.UTC)
	if fromStr := c.Query("from"); fromStr != "" {
		if t, err := time.Parse(time.RFC3339, fromStr); err == nil {
			dateFrom = t
		} else if t, err := time.Parse("2006-01-02", fromStr); err == nil {
			dateFrom = time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
		}
	}
	if toStr := c.Query("to"); toStr != "" {
		if t, err := time.Parse(time.RFC3339, toStr); err == nil {
			dateTo = t
		} else if t, err := time.Parse("2006-01-02", toStr); err == nil {
			dateTo = time.Date(t.Year(), t.Month(), t.Day(), 23, 59, 59, 999999999, time.UTC)
		}
	}
	if dateTo.Before(dateFrom) {
		dateTo = dateFrom
	}
	return dateFrom, dateTo
}

// GetPopularItems returns top-selling menu items for completed orders in a date range.
// GET /api/v1/restaurants/:id/sales/popular-items?from=...&to=...&limit=10
func (h *RestaurantHandler) GetPopularItems(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}
	dateFrom, dateTo := h.parseStatsDateRange(c)
	limit := 10
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n > 0 && n <= 100 {
			limit = n
		}
	}
	items, err := h.orderUC.GetPopularItems(c.Request.Context(), id, dateFrom, dateTo, limit)
	if err != nil {
		h.logger.Error("failed to get popular items", zap.Error(err))
		h.respondError(c, errors.Internal("failed to get popular items"))
		return
	}
	// Map to JSON-friendly shape (menu_item_id as string)
	response := make([]gin.H, 0, len(items))
	for _, it := range items {
		response = append(response, gin.H{
			"menu_item_id": it.MenuItemID.String(),
			"name":         it.Name,
			"quantity":     it.Quantity,
			"revenue":      it.Revenue,
		})
	}
	c.JSON(http.StatusOK, gin.H{"items": response})
}

// GetByID retrieves a restaurant by ID.
// GET /api/v1/restaurants/:id
func (h *RestaurantHandler) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	restaurant, err := h.restaurantUC.GetByID(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"restaurant": h.toRestaurantResponse(restaurant),
	})
}

// GetBySlug retrieves a restaurant by slug (public).
// GET /api/v1/public/restaurants/:slug
func (h *RestaurantHandler) GetBySlug(c *gin.Context) {
	slug := c.Param("slug")

	restaurant, err := h.restaurantUC.GetBySlug(c.Request.Context(), slug)
	if err != nil {
		h.respondError(c, err)
		return
	}

	// Return only public info
	c.JSON(http.StatusOK, gin.H{
		"restaurant":    h.toPublicRestaurantResponse(restaurant),
		"businessHours": h.toBusinessHoursResponse(restaurant.BusinessHours),
		"isOpen":        restaurant.IsSubscriptionActive() && restaurant.IsActive,
	})
}

// Update updates a restaurant.
// PUT /api/v1/restaurants/:id
func (h *RestaurantHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	var req UpdateRestaurantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	input := &usecase.UpdateRestaurantInput{
		Name:              req.Name,
		Description:       req.Description,
		Email:             req.Email,
		Phone:             req.Phone,
		Website:           req.Website,
		AddressLine1:      req.AddressLine1,
		AddressLine2:      req.AddressLine2,
		City:              req.City,
		State:             req.State,
		ZipCode:           req.ZipCode,
		Country:           req.Country,
		Latitude:          req.Latitude,
		Longitude:         req.Longitude,
		Timezone:          req.Timezone,
		Currency:          req.Currency,
		TaxRate:           req.TaxRate,
		ServiceChargeRate: req.ServiceChargeRate,
		IsActive:          req.IsActive,
	}

	restaurant, err := h.restaurantUC.Update(c.Request.Context(), id, input)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"restaurant": h.toRestaurantResponse(restaurant),
	})
}

// Delete deletes a restaurant.
// DELETE /api/v1/restaurants/:id
func (h *RestaurantHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	if err := h.restaurantUC.Delete(c.Request.Context(), id); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Restaurant deleted successfully",
	})
}

// GetSettings retrieves restaurant settings.
// GET /api/v1/restaurants/:id/settings
func (h *RestaurantHandler) GetSettings(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	settings, err := h.restaurantUC.GetSettings(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"settings": h.toSettingsResponse(settings),
	})
}

// UpdateSettings updates restaurant settings.
// PATCH /api/v1/restaurants/:id/settings
func (h *RestaurantHandler) UpdateSettings(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	var req UpdateSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	// Get current settings
	settings, err := h.restaurantUC.GetSettings(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	// Apply updates
	h.applySettingsUpdate(settings, &req)

	if err := h.restaurantUC.UpdateSettings(c.Request.Context(), id, settings); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"settings": h.toSettingsResponse(settings),
		"message":  "Settings updated successfully",
	})
}

// GetBusinessHours retrieves business hours.
// GET /api/v1/restaurants/:id/business-hours
func (h *RestaurantHandler) GetBusinessHours(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	hours, err := h.restaurantUC.GetBusinessHours(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"businessHours": h.toBusinessHoursResponse(hours),
	})
}

// UpdateBusinessHours updates business hours.
// PUT /api/v1/restaurants/:id/business-hours
func (h *RestaurantHandler) UpdateBusinessHours(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	var req struct {
		BusinessHours []BusinessHourRequest `json:"businessHours" binding:"required,len=7,dive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	hours := make([]domain.BusinessHour, len(req.BusinessHours))
	for i, h := range req.BusinessHours {
		hours[i] = domain.BusinessHour{
			DayOfWeek: h.DayOfWeek,
			IsOpen:    h.IsOpen,
			Notes:     h.Notes,
		}
		// Parse times - simplified for brevity
	}

	if err := h.restaurantUC.UpdateBusinessHours(c.Request.Context(), id, hours); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Business hours updated successfully",
	})
}

// GetStaff retrieves restaurant staff.
// GET /api/v1/restaurants/:id/staff
func (h *RestaurantHandler) GetStaff(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	staff, err := h.restaurantUC.GetStaff(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	var response []StaffResponse
	for _, s := range staff {
		response = append(response, h.toStaffResponse(s))
	}

	c.JSON(http.StatusOK, gin.H{
		"staff": response,
	})
}

// AssignStaff assigns a staff member.
// POST /api/v1/restaurants/:id/staff
func (h *RestaurantHandler) AssignStaff(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	var req AssignStaffRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	userID, _ := uuid.Parse(req.UserID)
	assignedBy, _ := middleware.GetUserIDFromContext(c)

	input := &usecase.AssignStaffInput{
		UserID:          userID,
		Role:            req.Role,
		CanManageOrders: req.CanManageOrders,
		CanManageMenu:   req.CanManageMenu,
		CanManageTables: req.CanManageTables,
		CanViewReports:  req.CanViewReports,
		Notes:           req.Notes,
	}

	if err := h.restaurantUC.AssignStaff(c.Request.Context(), id, input, assignedBy); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Staff assigned successfully",
	})
}

// RemoveStaff removes a staff member.
// DELETE /api/v1/restaurants/:id/staff/:userId
func (h *RestaurantHandler) RemoveStaff(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		h.respondError(c, errors.Validation("id", "invalid restaurant ID"))
		return
	}

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		h.respondError(c, errors.Validation("userId", "invalid user ID"))
		return
	}

	if err := h.restaurantUC.RemoveStaff(c.Request.Context(), restaurantID, userID); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Staff removed successfully",
	})
}

// GetMyRestaurants retrieves restaurants for the current user.
// GET /api/v1/me/restaurants
func (h *RestaurantHandler) GetMyRestaurants(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	restaurants, err := h.restaurantUC.GetUserRestaurants(c.Request.Context(), userID)
	if err != nil {
		h.respondError(c, err)
		return
	}

	var response []RestaurantResponse
	for _, r := range restaurants {
		response = append(response, h.toRestaurantResponse(r))
	}

	c.JSON(http.StatusOK, gin.H{
		"restaurants": response,
	})
}

// ============================================================================
// Response converters
// ============================================================================

func (h *RestaurantHandler) toRestaurantResponse(r *domain.Restaurant) RestaurantResponse {
	resp := RestaurantResponse{
		ID:                 r.ID.String(),
		OwnerID:            uuidPtrToString(r.OwnerID),
		Name:               r.Name,
		Slug:               r.Slug,
		Description:        r.Description,
		LogoURL:            r.LogoURL,
		CoverImageURL:      r.CoverImageURL,
		Email:              r.Email,
		Phone:              r.Phone,
		Website:            r.Website,
		Address: AddressResponse{
			Line1:   r.Address.Line1,
			Line2:   r.Address.Line2,
			City:    r.Address.City,
			State:   r.Address.State,
			ZipCode: r.Address.ZipCode,
			Country: r.Address.Country,
		},
		Timezone:            r.Timezone,
		Currency:            r.Currency,
		TaxRate:             r.TaxRate,
		ServiceChargeRate:   r.ServiceChargeRate,
		SubscriptionTier:    string(r.SubscriptionTier),
		SubscriptionStatus:  string(r.SubscriptionStatus),
		TableCount:          r.TableCount,
		MaxStaffCount:       r.MaxStaffCount,
		IsActive:            r.IsActive,
		OnboardingCompleted: r.OnboardingCompleted,
		OnboardingStep:      r.OnboardingStep,
		FeaturesEnabled:     r.FeaturesEnabled,
		CreatedAt:           r.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
		UpdatedAt:           r.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"),
	}

	if r.Location != nil && r.Location.IsSet() {
		resp.Location = &LocationResponse{
			Latitude:  r.Location.Latitude,
			Longitude: r.Location.Longitude,
		}
	}

	if r.SubscriptionExpiresAt != nil {
		exp := r.SubscriptionExpiresAt.Format("2006-01-02T15:04:05Z07:00")
		resp.SubscriptionExpiresAt = &exp
	}

	if r.TrialEndsAt != nil {
		trial := r.TrialEndsAt.Format("2006-01-02T15:04:05Z07:00")
		resp.TrialEndsAt = &trial
	}

	if r.Settings != nil {
		resp.Settings = h.toSettingsResponse(r.Settings)
	}

	if r.BusinessHours != nil {
		resp.BusinessHours = h.toBusinessHoursResponse(r.BusinessHours)
	}

	return resp
}

func (h *RestaurantHandler) toPublicRestaurantResponse(r *domain.Restaurant) gin.H {
	resp := gin.H{
		"id":          r.ID.String(),
		"name":        r.Name,
		"slug":        r.Slug,
		"description": r.Description,
		"logoUrl":     r.LogoURL,
		"phone":       r.Phone,
		"address": gin.H{
			"city":    r.Address.City,
			"state":   r.Address.State,
			"country": r.Address.Country,
		},
		"timezone": r.Timezone,
		"currency": r.Currency,
	}

	if r.Location != nil && r.Location.IsSet() {
		resp["location"] = gin.H{
			"latitude":  r.Location.Latitude,
			"longitude": r.Location.Longitude,
		}
	}

	return resp
}

func (h *RestaurantHandler) toSettingsResponse(s *domain.RestaurantSettings) *SettingsResponse {
	if s == nil {
		return nil
	}
	return &SettingsResponse{
		AllowOnlineOrdering:      s.AllowOnlineOrdering,
		RequireCustomerInfo:      s.RequireCustomerInfo,
		AutoAcceptOrders:         s.AutoAcceptOrders,
		EnableTableService:       s.EnableTableService,
		EnableTakeout:            s.EnableTakeout,
		EnableDelivery:           s.EnableDelivery,
		MinimumOrderAmount:       s.MinimumOrderAmount,
		MaxItemsPerOrder:         s.MaxItemsPerOrder,
		OrderPreparationTime:     s.OrderPreparationTime,
		EnableTips:               s.EnableTips,
		SuggestedTipPercentages:  s.SuggestedTipPercentages,
		ReceiptHeaderText:        s.ReceiptHeaderText,
		ReceiptFooterText:        s.ReceiptFooterText,
		NotifyNewOrderEmail:      s.NotifyNewOrderEmail,
		NotifyNewOrderSMS:        s.NotifyNewOrderSMS,
		NotifyOrderReadyCustomer: s.NotifyOrderReadyCustomer,
		KitchenDisplayEnabled:    s.KitchenDisplayEnabled,
		KitchenDisplayColumns:    s.KitchenDisplayColumns,
		EnableLoyaltyProgram:     s.EnableLoyaltyProgram,
		LoyaltyPointsPerDollar:   s.LoyaltyPointsPerDollar,
		CustomDomain:             s.CustomDomain,
		WebhookURL:               s.WebhookURL,
	}
}

func (h *RestaurantHandler) toBusinessHoursResponse(hours []domain.BusinessHour) []BusinessHourResponse {
	var response []BusinessHourResponse
	for _, bh := range hours {
		resp := BusinessHourResponse{
			ID:        bh.ID.String(),
			DayOfWeek: bh.DayOfWeek,
			DayName:   bh.DayName(),
			IsOpen:    bh.IsOpen,
			OpenTime:  bh.OpenTime.Format("15:04"),
			CloseTime: bh.CloseTime.Format("15:04"),
			Notes:     bh.Notes,
		}
		if bh.BreakStart != nil {
			bs := bh.BreakStart.Format("15:04")
			resp.BreakStart = &bs
		}
		if bh.BreakEnd != nil {
			be := bh.BreakEnd.Format("15:04")
			resp.BreakEnd = &be
		}
		response = append(response, resp)
	}
	return response
}

func (h *RestaurantHandler) toStaffResponse(s *domain.RestaurantStaff) StaffResponse {
	resp := StaffResponse{
		ID:              s.ID.String(),
		UserID:          s.UserID.String(),
		Role:            string(s.Role),
		CanManageOrders: s.CanManageOrders,
		CanManageMenu:   s.CanManageMenu,
		CanManageTables: s.CanManageTables,
		CanViewReports:  s.CanViewReports,
		IsPrimary:       s.IsPrimary,
		AssignedAt:      s.AssignedAt.Format("2006-01-02T15:04:05Z07:00"),
	}

	if s.User != nil {
		resp.Email = s.User.Email
		resp.FirstName = s.User.FirstName
		resp.LastName = s.User.LastName
	}

	return resp
}

func (h *RestaurantHandler) applySettingsUpdate(s *domain.RestaurantSettings, req *UpdateSettingsRequest) {
	if req.AllowOnlineOrdering != nil {
		s.AllowOnlineOrdering = *req.AllowOnlineOrdering
	}
	if req.RequireCustomerInfo != nil {
		s.RequireCustomerInfo = *req.RequireCustomerInfo
	}
	if req.AutoAcceptOrders != nil {
		s.AutoAcceptOrders = *req.AutoAcceptOrders
	}
	if req.EnableTableService != nil {
		s.EnableTableService = *req.EnableTableService
	}
	if req.EnableTakeout != nil {
		s.EnableTakeout = *req.EnableTakeout
	}
	if req.EnableDelivery != nil {
		s.EnableDelivery = *req.EnableDelivery
	}
	if req.MinimumOrderAmount != nil {
		s.MinimumOrderAmount = *req.MinimumOrderAmount
	}
	if req.MaxItemsPerOrder != nil {
		s.MaxItemsPerOrder = *req.MaxItemsPerOrder
	}
	if req.OrderPreparationTime != nil {
		s.OrderPreparationTime = *req.OrderPreparationTime
	}
	if req.EnableTips != nil {
		s.EnableTips = *req.EnableTips
	}
	if req.SuggestedTipPercentages != nil {
		s.SuggestedTipPercentages = req.SuggestedTipPercentages
	}
	if req.ReceiptHeaderText != nil {
		s.ReceiptHeaderText = *req.ReceiptHeaderText
	}
	if req.ReceiptFooterText != nil {
		s.ReceiptFooterText = *req.ReceiptFooterText
	}
	if req.NotifyNewOrderEmail != nil {
		s.NotifyNewOrderEmail = *req.NotifyNewOrderEmail
	}
	if req.NotifyNewOrderSMS != nil {
		s.NotifyNewOrderSMS = *req.NotifyNewOrderSMS
	}
	if req.NotifyOrderReadyCustomer != nil {
		s.NotifyOrderReadyCustomer = *req.NotifyOrderReadyCustomer
	}
	if req.KitchenDisplayEnabled != nil {
		s.KitchenDisplayEnabled = *req.KitchenDisplayEnabled
	}
	if req.KitchenDisplayColumns != nil {
		s.KitchenDisplayColumns = *req.KitchenDisplayColumns
	}
	if req.EnableLoyaltyProgram != nil {
		s.EnableLoyaltyProgram = *req.EnableLoyaltyProgram
	}
	if req.LoyaltyPointsPerDollar != nil {
		s.LoyaltyPointsPerDollar = *req.LoyaltyPointsPerDollar
	}
	if req.CustomDomain != nil {
		s.CustomDomain = *req.CustomDomain
	}
	if req.WebhookURL != nil {
		s.WebhookURL = *req.WebhookURL
	}
}

func (h *RestaurantHandler) respondError(c *gin.Context, err error) {
	appErr, ok := errors.ToAppError(err)
	if !ok {
		h.logger.Error("unexpected error", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": gin.H{
				"code":    "INTERNAL_ERROR",
				"message": "An unexpected error occurred",
			},
		})
		return
	}

	c.JSON(appErr.HTTPStatus, gin.H{
		"error": gin.H{
			"code":    appErr.Code,
			"message": appErr.Message,
			"details": appErr.Details,
		},
	})
}

func (h *RestaurantHandler) respondValidationError(c *gin.Context, err error) {
	c.JSON(http.StatusBadRequest, gin.H{
		"error": gin.H{
			"code":    "VALIDATION_ERROR",
			"message": err.Error(),
		},
	})
}

func uuidPtrToString(id *uuid.UUID) string {
	if id == nil {
		return ""
	}
	return id.String()
}
