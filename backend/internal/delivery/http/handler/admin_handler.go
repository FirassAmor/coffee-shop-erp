package handler

import (
	stderrors "errors"
	"net/http"
	"strconv"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// AdminHandler handles admin API endpoints.
type AdminHandler struct {
	baseHandler
	adminUC *usecase.AdminUseCase
}

// NewAdminHandler creates a new AdminHandler.
func NewAdminHandler(adminUC *usecase.AdminUseCase, log *zap.Logger) *AdminHandler {
	return &AdminHandler{
		baseHandler: newBaseHandler(log),
		adminUC:     adminUC,
	}
}

// --- DTOs ---

// AdminLoginRequest represents the admin login request body.
type AdminLoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

// SuspendRestaurantRequest represents the suspend restaurant request body.
type SuspendRestaurantRequest struct {
	Reason string `json:"reason" binding:"required,min=1,max=500"`
}

// UpdateSubscriptionRequest represents the update subscription request body.
type UpdateSubscriptionRequest struct {
	PlanID string `json:"planId" binding:"required,uuid"`
	Status string `json:"status,omitempty"`
}

// AddStaffRequest represents the add staff request body.
type AddStaffRequest struct {
	Email string `json:"email" binding:"required,email"`
	Role  string `json:"role" binding:"required,oneof=OWNER MANAGER STAFF KITCHEN CASHIER"`
}

// ChangeStaffRoleRequest represents the change staff role request body.
type ChangeStaffRoleRequest struct {
	Role string `json:"role" binding:"required,oneof=OWNER MANAGER STAFF KITCHEN CASHIER"`
}

// PaginatedResponse wraps a list response with pagination metadata.
type PaginatedResponse struct {
	Data       interface{} `json:"data"`
	Total      int         `json:"total"`
	Page       int         `json:"page"`
	PageSize   int         `json:"pageSize"`
	TotalPages int         `json:"totalPages"`
}

// --- Handlers ---

// Login handles admin login.
func (h *AdminHandler) Login(c *gin.Context) {
	var req AdminLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	result, err := h.adminUC.AdminLogin(c.Request.Context(), req.Email, req.Password, c.ClientIP(), c.Request.UserAgent())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token":     result.Token,
		"expiresAt": result.ExpiresAt,
		"admin":     result.Admin,
	})
}

// ListRestaurants handles listing restaurants for admin.
func (h *AdminHandler) ListRestaurants(c *gin.Context) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil {
		page = 1
	}
	pageSize, err := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
	if err != nil {
		pageSize = 20
	}
	search := c.Query("search")
	status := c.Query("status")

	filter := &domain.RestaurantFilter{
		Page:     page,
		PageSize: pageSize,
		Search:   search,
	}
	if status != "" {
		filter.Status = &status
	}

	items, total, err := h.adminUC.ListRestaurants(c.Request.Context(), filter)
	if err != nil {
		h.respondError(c, err)
		return
	}

	totalPages := total / pageSize
	if total%pageSize > 0 {
		totalPages++
	}

	c.JSON(http.StatusOK, PaginatedResponse{
		Data:       items,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	})
}

// GetRestaurant handles getting a restaurant's details.
func (h *AdminHandler) GetRestaurant(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	detail, err := h.adminUC.GetRestaurant(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, detail)
}

// SuspendRestaurant handles suspending a restaurant.
func (h *AdminHandler) SuspendRestaurant(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	var req SuspendRestaurantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.SuspendRestaurant(c.Request.Context(), adminID, id, req.Reason, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "restaurant suspended successfully"})
}

// ActivateRestaurant handles activating a restaurant.
func (h *AdminHandler) ActivateRestaurant(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.ActivateRestaurant(c.Request.Context(), adminID, id, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "restaurant activated successfully"})
}

// DeleteRestaurant handles deleting a restaurant.
func (h *AdminHandler) DeleteRestaurant(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.DeleteRestaurant(c.Request.Context(), adminID, id, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "restaurant deleted successfully"})
}

// UpdateSubscription handles updating a restaurant's subscription.
func (h *AdminHandler) UpdateSubscription(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	var req UpdateSubscriptionRequest
	if bindErr := c.ShouldBindJSON(&req); bindErr != nil {
		h.respondValidationError(c, bindErr)
		return
	}

	planID, err := uuid.Parse(req.PlanID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid plan ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err = h.adminUC.UpdateSubscription(c.Request.Context(), adminID, id, planID, req.Status, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "subscription updated successfully"})
}

// GetSubscriptionPlans handles listing subscription plans.
func (h *AdminHandler) GetSubscriptionPlans(c *gin.Context) {
	plans, err := h.adminUC.GetSubscriptionPlans(c.Request.Context())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"plans": plans})
}

// ListStaff handles listing staff for a restaurant.
func (h *AdminHandler) ListStaff(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	members, err := h.adminUC.ListStaff(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"staff": members})
}

// AddStaff handles adding a staff member to a restaurant.
func (h *AdminHandler) AddStaff(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	var req AddStaffRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.AddStaff(c.Request.Context(), adminID, id, req.Email, domain.StaffRole(req.Role), c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"message": "staff added successfully"})
}

// RemoveStaff handles removing a staff member from a restaurant.
func (h *AdminHandler) RemoveStaff(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.RemoveStaff(c.Request.Context(), adminID, restaurantID, userID, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "staff removed successfully"})
}

// ChangeStaffRole handles changing a staff member's role.
func (h *AdminHandler) ChangeStaffRole(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	userID, err := uuid.Parse(c.Param("userId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	var req ChangeStaffRoleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.ChangeStaffRole(c.Request.Context(), adminID, restaurantID, userID, domain.StaffRole(req.Role), c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "staff role updated successfully"})
}

// CreateImpersonationToken handles creating an impersonation token.
func (h *AdminHandler) CreateImpersonationToken(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	result, err := h.adminUC.CreateImpersonationToken(c.Request.Context(), adminID, id, c.ClientIP(), c.Request.UserAgent())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, result)
}

// UseImpersonationToken handles using an impersonation token.
func (h *AdminHandler) UseImpersonationToken(c *gin.Context) {
	token := c.Param("token")
	if token == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("token is required")})
		return
	}

	accessToken, expiresAt, err := h.adminUC.UseImpersonationToken(c.Request.Context(), token)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"accessToken": accessToken,
		"expiresAt":   expiresAt,
	})
}

// GetAuditLogs handles listing audit logs.
func (h *AdminHandler) GetAuditLogs(c *gin.Context) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil {
		page = 1
	}
	pageSize, err := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
	if err != nil {
		pageSize = 20
	}
	action := c.Query("action")
	targetType := c.Query("targetType")

	filter := &domain.AuditFilter{
		Action:     action,
		TargetType: targetType,
		Page:       page,
		PageSize:   pageSize,
	}

	if adminIDStr := c.Query("adminId"); adminIDStr != "" {
		if adminID, err := uuid.Parse(adminIDStr); err == nil {
			filter.AdminID = &adminID
		}
	}

	if targetIDStr := c.Query("targetId"); targetIDStr != "" {
		if targetID, err := uuid.Parse(targetIDStr); err == nil {
			filter.TargetID = &targetID
		}
	}

	logs, total, err := h.adminUC.GetAuditLogs(c.Request.Context(), filter)
	if err != nil {
		h.respondError(c, err)
		return
	}

	totalPages := total / pageSize
	if total%pageSize > 0 {
		totalPages++
	}

	c.JSON(http.StatusOK, PaginatedResponse{
		Data:       logs,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	})
}

// SetAccessScheduleRequest represents the set access schedule request body.
type SetAccessScheduleRequest struct {
	ActiveFrom  *string `json:"activeFrom"`
	ActiveUntil *string `json:"activeUntil"`
	Notes       string  `json:"notes"`
}

// SetAccessSchedule handles setting a restaurant's access schedule.
func (h *AdminHandler) SetAccessSchedule(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	var req SetAccessScheduleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	input := &usecase.SetAccessScheduleInput{
		RestaurantID: id,
		Notes:        req.Notes,
	}

	if req.ActiveFrom != nil && *req.ActiveFrom != "" {
		t, err := time.Parse(time.RFC3339, *req.ActiveFrom)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid activeFrom date format, use RFC3339")})
			return
		}
		input.ActiveFrom = &t
	}

	if req.ActiveUntil != nil && *req.ActiveUntil != "" {
		t, err := time.Parse(time.RFC3339, *req.ActiveUntil)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid activeUntil date format, use RFC3339")})
			return
		}
		input.ActiveUntil = &t
	}

	// Validate that activeUntil > activeFrom if both set
	if input.ActiveFrom != nil && input.ActiveUntil != nil && !input.ActiveUntil.After(*input.ActiveFrom) { //nolint:gocritic // timeCmpSimplify: intent is clear
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("activeUntil must be after activeFrom")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.SetAccessSchedule(c.Request.Context(), adminID, input, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "access schedule updated successfully"})
}

// GetAccessStatus handles getting a restaurant's access status.
func (h *AdminHandler) GetAccessStatus(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	result, err := h.adminUC.GetAccessStatus(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, result)
}

// GetDashboardStats handles getting admin dashboard stats.
func (h *AdminHandler) GetDashboardStats(c *gin.Context) {
	stats, err := h.adminUC.GetDashboardStats(c.Request.Context())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, stats)
}

// --- Restaurant Create/Update DTOs ---

// AdminCreateRestaurantRequest represents the admin create restaurant request body.
type AdminCreateRestaurantRequest struct {
	Name         string `json:"name" binding:"required,min=1,max=200"`
	Type         string `json:"type" binding:"omitempty,oneof=coffee_shop restaurant"`
	Phone        string `json:"phone" binding:"omitempty"`
	Email        string `json:"email" binding:"omitempty,email"`
	AddressLine1 string `json:"addressLine1" binding:"omitempty"`
	AddressLine2 string `json:"addressLine2" binding:"omitempty"`
	City         string `json:"city" binding:"omitempty"`
	State        string `json:"state" binding:"omitempty"`
	ZipCode      string `json:"zipCode" binding:"omitempty"`
	Country      string `json:"country" binding:"omitempty"`
	Timezone     string `json:"timezone" binding:"omitempty"`
	Currency     string `json:"currency" binding:"omitempty"`
	Description  string `json:"description" binding:"omitempty"`
	Website      string `json:"website" binding:"omitempty"`
	LogoURL      string `json:"logoUrl" binding:"omitempty"`
}

// AdminUpdateRestaurantRequest represents the admin update restaurant request body.
type AdminUpdateRestaurantRequest struct {
	Name         *string `json:"name" binding:"omitempty,min=1,max=200"`
	Type         *string `json:"type" binding:"omitempty,oneof=coffee_shop restaurant"`
	Phone        *string `json:"phone" binding:"omitempty"`
	Email        *string `json:"email" binding:"omitempty,email"`
	AddressLine1 *string `json:"addressLine1" binding:"omitempty"`
	AddressLine2 *string `json:"addressLine2" binding:"omitempty"`
	City         *string `json:"city" binding:"omitempty"`
	State        *string `json:"state" binding:"omitempty"`
	ZipCode      *string `json:"zipCode" binding:"omitempty"`
	Country      *string `json:"country" binding:"omitempty"`
	Description  *string `json:"description" binding:"omitempty"`
	Website      *string `json:"website" binding:"omitempty"`
	LogoURL      *string `json:"logoUrl" binding:"omitempty"`
}

// --- User CRUD DTOs ---

// AdminCreateUserRequest represents the admin create user request body.
type AdminCreateUserRequest struct {
	Email     string `json:"email" binding:"required,email"`
	Password  string `json:"password" binding:"required,min=8"`
	FirstName string `json:"firstName" binding:"required,min=1"`
	LastName  string `json:"lastName" binding:"required,min=1"`
	Phone     string `json:"phone" binding:"omitempty"`
	Role      string `json:"role" binding:"required,oneof=super_admin owner manager staff kitchen cashier"`
}

// AdminUpdateUserRequest represents the admin update user request body.
type AdminUpdateUserRequest struct {
	FirstName *string `json:"firstName" binding:"omitempty,min=1"`
	LastName  *string `json:"lastName" binding:"omitempty,min=1"`
	Phone     *string `json:"phone" binding:"omitempty"`
	Email     *string `json:"email" binding:"omitempty,email"`
	Status    *string `json:"status" binding:"omitempty,oneof=active inactive suspended"`
	Password  *string `json:"password" binding:"omitempty,min=8"`
}

// AdminAssignRestaurantsRequest represents the assign restaurants request body.
type AdminAssignRestaurantsRequest struct {
	Assignments []AdminAssignmentEntry `json:"assignments" binding:"required,dive"`
}

// AdminAssignmentEntry represents a single restaurant-role assignment.
type AdminAssignmentEntry struct {
	RestaurantID string `json:"restaurantId" binding:"required,uuid"`
	Role         string `json:"role" binding:"required,oneof=OWNER MANAGER STAFF KITCHEN CASHIER"`
}

// --- Restaurant Create/Update Handlers ---

// CreateRestaurant handles creating a restaurant from the admin panel.
func (h *AdminHandler) CreateRestaurant(c *gin.Context) {
	var req AdminCreateRestaurantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	input := &usecase.AdminCreateRestaurantInput{
		Name:         req.Name,
		Type:         req.Type,
		Phone:        req.Phone,
		Email:        req.Email,
		AddressLine1: req.AddressLine1,
		AddressLine2: req.AddressLine2,
		City:         req.City,
		State:        req.State,
		ZipCode:      req.ZipCode,
		Country:      req.Country,
		Timezone:     req.Timezone,
		Currency:     req.Currency,
		Description:  req.Description,
		Website:      req.Website,
		LogoURL:      req.LogoURL,
	}

	restaurant, err := h.adminUC.CreateRestaurant(c.Request.Context(), adminID, input, c.ClientIP(), c.Request.UserAgent())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"restaurant": restaurant})
}

// UpdateRestaurant handles updating a restaurant from the admin panel.
func (h *AdminHandler) UpdateRestaurant(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID")})
		return
	}

	var req AdminUpdateRestaurantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	input := &usecase.AdminUpdateRestaurantInput{
		Name:         req.Name,
		Type:         req.Type,
		Phone:        req.Phone,
		Email:        req.Email,
		AddressLine1: req.AddressLine1,
		AddressLine2: req.AddressLine2,
		City:         req.City,
		State:        req.State,
		ZipCode:      req.ZipCode,
		Country:      req.Country,
		Description:  req.Description,
		Website:      req.Website,
		LogoURL:      req.LogoURL,
	}

	if err := h.adminUC.UpdateRestaurant(c.Request.Context(), adminID, id, input, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "restaurant updated successfully"})
}

// --- User CRUD Handlers ---

// ListUsers handles listing users for admin.
func (h *AdminHandler) ListUsers(c *gin.Context) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil {
		page = 1
	}
	pageSize, err := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
	if err != nil {
		pageSize = 20
	}
	search := c.Query("search")
	role := c.Query("role")

	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	filter := domain.UserFilter{
		Limit:  pageSize,
		Offset: (page - 1) * pageSize,
	}
	if search != "" {
		filter.Search = &search
	}
	if role != "" {
		r := domain.UserRole(role)
		filter.Role = &r
	}

	items, total, err := h.adminUC.ListUsers(c.Request.Context(), filter)
	if err != nil {
		h.respondError(c, err)
		return
	}

	totalPages := total / pageSize
	if total%pageSize > 0 {
		totalPages++
	}

	c.JSON(http.StatusOK, PaginatedResponse{
		Data:       items,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	})
}

// GetUser handles getting a user's details.
func (h *AdminHandler) GetUser(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	detail, err := h.adminUC.GetUser(c.Request.Context(), id)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, detail)
}

// CreateUser handles creating a user from the admin panel.
func (h *AdminHandler) CreateUser(c *gin.Context) {
	var req AdminCreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	input := &usecase.CreateUserInput{
		Email:     req.Email,
		Password:  req.Password,
		FirstName: req.FirstName,
		LastName:  req.LastName,
		Phone:     req.Phone,
		Role:      req.Role,
	}

	user, err := h.adminUC.CreateUser(c.Request.Context(), adminID, input, c.ClientIP(), c.Request.UserAgent())
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"user": user})
}

// UpdateUser handles updating a user from the admin panel.
func (h *AdminHandler) UpdateUser(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	var req AdminUpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	input := &usecase.UpdateUserInput{
		FirstName: req.FirstName,
		LastName:  req.LastName,
		Phone:     req.Phone,
		Email:     req.Email,
		Status:    req.Status,
		Password:  req.Password,
	}

	if err := h.adminUC.UpdateUser(c.Request.Context(), adminID, id, input, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "user updated successfully"})
}

// DeleteUser handles deleting a user from the admin panel.
func (h *AdminHandler) DeleteUser(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.DeleteUser(c.Request.Context(), adminID, id, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "user deleted successfully"})
}

// AssignUserRestaurants handles assigning restaurants to a user.
func (h *AdminHandler) AssignUserRestaurants(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid user ID")})
		return
	}

	var req AdminAssignRestaurantsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	assignments := make([]usecase.RestaurantRoleAssignment, 0, len(req.Assignments))
	for _, a := range req.Assignments {
		restaurantID, err := uuid.Parse(a.RestaurantID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid restaurant ID: " + a.RestaurantID)})
			return
		}
		assignments = append(assignments, usecase.RestaurantRoleAssignment{
			RestaurantID: restaurantID,
			Role:         a.Role,
		})
	}

	input := &usecase.AssignRestaurantsInput{
		Assignments: assignments,
	}

	if err := h.adminUC.AssignUserRestaurants(c.Request.Context(), adminID, id, input, c.ClientIP(), c.Request.UserAgent()); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "restaurant assignments updated successfully"})
}

// respondError writes an error response.
func (h *AdminHandler) respondError(c *gin.Context, err error) {
	if appErr := errors.GetAppError(err); appErr != nil {
		c.JSON(appErr.HTTPStatus, gin.H{"error": appErr})
		return
	}
	c.JSON(http.StatusInternalServerError, gin.H{
		"error": gin.H{"code": "INTERNAL_ERROR", "message": "an internal error occurred"},
	})
}

// respondValidationError handles validation error responses.
func (h *AdminHandler) respondValidationError(c *gin.Context, err error) {
	var details []gin.H

	var validationErrors validator.ValidationErrors
	if ok := stderrors.As(err, &validationErrors); ok {
		for _, e := range validationErrors {
			details = append(details, gin.H{
				"field":   e.Field(),
				"message": e.Error(),
			})
		}
	}

	c.JSON(http.StatusBadRequest, gin.H{
		"error": gin.H{
			"code":    "VALIDATION_ERROR",
			"message": "Validation failed",
			"details": details,
		},
	})
}
