package handler

import (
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
	Role  string `json:"role" binding:"required,oneof=MANAGER STAFF KITCHEN CASHIER"`
}

// ChangeStaffRoleRequest represents the change staff role request body.
type ChangeStaffRoleRequest struct {
	Role string `json:"role" binding:"required,oneof=MANAGER STAFF KITCHEN CASHIER"`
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
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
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
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	planID, err := uuid.Parse(req.PlanID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errors.BadRequest("invalid plan ID")})
		return
	}

	adminID := c.MustGet("admin_id").(uuid.UUID)

	if err := h.adminUC.UpdateSubscription(c.Request.Context(), adminID, id, planID, req.Status, c.ClientIP(), c.Request.UserAgent()); err != nil {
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
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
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
	if input.ActiveFrom != nil && input.ActiveUntil != nil && !input.ActiveUntil.After(*input.ActiveFrom) {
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

	if validationErrors, ok := err.(validator.ValidationErrors); ok {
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
