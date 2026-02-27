package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/coffee-shop-erp/backend/internal/delivery/http/dto"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// NotificationHandler handles notification HTTP endpoints.
type NotificationHandler struct {
	baseHandler
	useCase *usecase.NotificationUseCase
}

// NewNotificationHandler creates a new NotificationHandler.
func NewNotificationHandler(useCase *usecase.NotificationUseCase, log *zap.Logger) *NotificationHandler {
	return &NotificationHandler{
		baseHandler: newBaseHandler(log),
		useCase:     useCase,
	}
}

// List lists notifications for the authenticated user.
// GET /api/v1/notifications
func (h *NotificationHandler) List(c *gin.Context) {
	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "user not found in context"})
		return
	}

	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}
	if restaurantIDStr == "" && user.RestaurantID != nil {
		restaurantIDStr = user.RestaurantID.String()
	}
	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	filter := domain.NotificationFilter{
		RestaurantID: restaurantID,
		UserID:       &user.ID,
		UserRole:     string(user.Role),
		Limit:        50,
		Offset:       0,
	}

	if t := c.Query("type"); t != "" {
		filter.Type = &t
	}
	if r := c.Query("is_read"); r != "" {
		if b, err := strconv.ParseBool(r); err == nil {
			filter.IsRead = &b
		}
	}
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n >= 1 && n <= 100 {
			filter.Limit = n
		}
	}
	if o := c.Query("offset"); o != "" {
		if n, err := strconv.Atoi(o); err == nil && n >= 0 {
			filter.Offset = n
		}
	}

	notifications, total, err := h.useCase.List(c.Request.Context(), filter)
	if err != nil {
		h.log.Error("failed to list notifications", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list notifications"})
		return
	}

	response := make([]dto.NotificationResponse, 0, len(notifications))
	for _, n := range notifications {
		response = append(response, toNotificationResponse(n))
	}

	c.JSON(http.StatusOK, dto.NotificationListResponse{
		Notifications: response,
		Total:         total,
	})
}

// GetUnreadCount returns the unread notification count.
// GET /api/v1/notifications/unread-count
func (h *NotificationHandler) GetUnreadCount(c *gin.Context) {
	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "user not found in context"})
		return
	}

	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}
	if restaurantIDStr == "" && user.RestaurantID != nil {
		restaurantIDStr = user.RestaurantID.String()
	}
	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	count, err := h.useCase.GetUnreadCount(c.Request.Context(), restaurantID, &user.ID, string(user.Role))
	if err != nil {
		h.log.Error("failed to get unread count", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get unread count"})
		return
	}

	c.JSON(http.StatusOK, dto.UnreadCountResponse{Count: count})
}

// MarkRead marks a single notification as read.
// PATCH /api/v1/notifications/:id/read
func (h *NotificationHandler) MarkRead(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid notification id"})
		return
	}

	if err := h.useCase.MarkRead(c.Request.Context(), id); err != nil {
		h.log.Error("failed to mark notification as read", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark notification as read"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "notification marked as read"})
}

// MarkAllRead marks all notifications as read.
// POST /api/v1/notifications/mark-all-read
func (h *NotificationHandler) MarkAllRead(c *gin.Context) {
	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "user not found in context"})
		return
	}

	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}
	if restaurantIDStr == "" && user.RestaurantID != nil {
		restaurantIDStr = user.RestaurantID.String()
	}
	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	if err := h.useCase.MarkAllRead(c.Request.Context(), restaurantID, &user.ID, string(user.Role)); err != nil {
		h.log.Error("failed to mark all notifications as read", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark all as read"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "all notifications marked as read"})
}

// Delete deletes a notification.
// DELETE /api/v1/notifications/:id
func (h *NotificationHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid notification id"})
		return
	}

	if err := h.useCase.Delete(c.Request.Context(), id); err != nil {
		h.log.Error("failed to delete notification", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete notification"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "notification deleted"})
}

// toNotificationResponse converts a domain Notification to a DTO response.
func toNotificationResponse(n *domain.Notification) dto.NotificationResponse {
	resp := dto.NotificationResponse{
		ID:           n.ID.String(),
		RestaurantID: n.RestaurantID.String(),
		Type:         n.Type,
		Title:        n.Title,
		Message:      n.Message,
		Severity:     n.Severity,
		TargetRoles:  n.TargetRoles,
		Metadata:     n.Metadata,
		IsRead:       n.IsRead,
		CreatedAt:    n.CreatedAt.Format(time.RFC3339),
	}

	if n.UserID != nil {
		s := n.UserID.String()
		resp.UserID = &s
	}
	if n.ReferenceType != nil {
		resp.ReferenceType = n.ReferenceType
	}
	if n.ReferenceID != nil {
		s := n.ReferenceID.String()
		resp.ReferenceID = &s
	}
	if n.ReadAt != nil {
		s := n.ReadAt.Format(time.RFC3339)
		resp.ReadAt = &s
	}
	if n.ExpiresAt != nil {
		s := n.ExpiresAt.Format(time.RFC3339)
		resp.ExpiresAt = &s
	}

	return resp
}
