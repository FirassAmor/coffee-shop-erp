package usecase

import (
	"context"
	"encoding/json"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// NotificationUseCase handles notification business logic.
type NotificationUseCase struct {
	notifRepo domain.NotificationRepository
	wsHub     *websocket.Hub
	log       *zap.Logger
}

// NewNotificationUseCase creates a new NotificationUseCase.
func NewNotificationUseCase(
	notifRepo domain.NotificationRepository,
	wsHub *websocket.Hub,
	log *zap.Logger,
) *NotificationUseCase {
	return &NotificationUseCase{
		notifRepo: notifRepo,
		wsHub:     wsHub,
		log:       log,
	}
}

// CreateNotificationInput defines input for creating a notification.
type CreateNotificationInput struct {
	RestaurantID  uuid.UUID
	UserID        *uuid.UUID
	Type          string
	Title         string
	Message       string
	Severity      string
	TargetRoles   []string
	ReferenceType *string
	ReferenceID   *uuid.UUID
	Metadata      map[string]interface{}
}

// Create persists a notification and pushes it via WebSocket.
func (uc *NotificationUseCase) Create(ctx context.Context, input *CreateNotificationInput) (*domain.Notification, error) {
	var metadataJSON json.RawMessage
	if input.Metadata != nil {
		b, err := json.Marshal(input.Metadata)
		if err != nil {
			return nil, err
		}
		metadataJSON = b
	} else {
		metadataJSON = json.RawMessage("{}")
	}

	n := &domain.Notification{
		RestaurantID:  input.RestaurantID,
		UserID:        input.UserID,
		Type:          input.Type,
		Title:         input.Title,
		Message:       input.Message,
		Severity:      input.Severity,
		TargetRoles:   input.TargetRoles,
		ReferenceType: input.ReferenceType,
		ReferenceID:   input.ReferenceID,
		Metadata:      metadataJSON,
	}

	if err := uc.notifRepo.Create(ctx, n); err != nil {
		uc.log.Error("failed to create notification", zap.Error(err))
		return nil, err
	}

	// Push via WebSocket
	uc.pushNotification(n)

	return n, nil
}

// List returns paginated notifications visible to a user.
func (uc *NotificationUseCase) List(ctx context.Context, filter domain.NotificationFilter) ([]*domain.Notification, int, error) {
	return uc.notifRepo.List(ctx, filter)
}

// MarkRead marks a single notification as read.
func (uc *NotificationUseCase) MarkRead(ctx context.Context, id uuid.UUID) error {
	return uc.notifRepo.MarkRead(ctx, id)
}

// MarkAllRead marks all visible notifications as read for a user/role.
func (uc *NotificationUseCase) MarkAllRead(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) error {
	return uc.notifRepo.MarkAllRead(ctx, restaurantID, userID, role)
}

// GetUnreadCount returns the unread notification count for a user/role.
func (uc *NotificationUseCase) GetUnreadCount(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) (int, error) {
	return uc.notifRepo.GetUnreadCount(ctx, restaurantID, userID, role)
}

// Delete removes a notification.
func (uc *NotificationUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	return uc.notifRepo.Delete(ctx, id)
}

// CleanupExpired deletes notifications that have passed their expiration time.
func (uc *NotificationUseCase) CleanupExpired(ctx context.Context) {
	count, err := uc.notifRepo.DeleteExpired(ctx)
	if err != nil {
		uc.log.Error("failed to cleanup expired notifications", zap.Error(err))
		return
	}
	if count > 0 {
		uc.log.Info("cleaned up expired notifications", zap.Int("count", count))
	}
}

// pushNotification sends the notification via WebSocket to the appropriate recipients.
func (uc *NotificationUseCase) pushNotification(n *domain.Notification) {
	if uc.wsHub == nil {
		return
	}

	restaurantID := n.RestaurantID.String()

	// If targeted to a specific user, send to that user
	if n.UserID != nil {
		uc.wsHub.SendToUser(restaurantID, *n.UserID, websocket.MessageTypeNotificationCreated, n)
		return
	}

	// If targeted to roles, broadcast to those roles
	if len(n.TargetRoles) > 0 {
		uc.wsHub.BroadcastToRoles(restaurantID, n.TargetRoles, websocket.MessageTypeNotificationCreated, n)
		return
	}

	// Fallback: broadcast to all in restaurant
	uc.wsHub.Broadcast(restaurantID, websocket.MessageTypeNotificationCreated, n)
}
