package domain

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Notification type constants.
const (
	NotificationTypeOrderNew         = "order.new"
	NotificationTypeOrderStatus      = "order.status"
	NotificationTypeBillRequested    = "bill.requested"
	NotificationTypeTableCleaning    = "table.cleaning"
	NotificationTypeBillAcknowledged = "bill.acknowledged"
	NotificationTypeStockLow         = "stock.low"
	NotificationTypeStockCritical    = "stock.critical"
	NotificationTypeWaiterRequested  = "waiter.requested"
)

// Notification severity constants.
const (
	NotificationSeverityInfo     = "info"
	NotificationSeverityWarning  = "warning"
	NotificationSeverityCritical = "critical"
)

// Notification represents a persistent notification.
type Notification struct {
	ID            uuid.UUID       `json:"id" db:"id"`
	RestaurantID  uuid.UUID       `json:"restaurantId" db:"restaurant_id"`
	UserID        *uuid.UUID      `json:"userId,omitempty" db:"user_id"`
	Type          string          `json:"type" db:"type"`
	Title         string          `json:"title" db:"title"`
	Message       string          `json:"message" db:"message"`
	Severity      string          `json:"severity" db:"severity"`
	TargetRoles   []string        `json:"targetRoles,omitempty" db:"target_roles"`
	ReferenceType *string         `json:"referenceType,omitempty" db:"reference_type"`
	ReferenceID   *uuid.UUID      `json:"referenceId,omitempty" db:"reference_id"`
	Metadata      json.RawMessage `json:"metadata,omitempty" db:"metadata"`
	IsRead        bool            `json:"isRead" db:"is_read"`
	ReadAt        *time.Time      `json:"readAt,omitempty" db:"read_at"`
	CreatedAt     time.Time       `json:"createdAt" db:"created_at"`
	ExpiresAt     *time.Time      `json:"expiresAt,omitempty" db:"expires_at"`
}

// NotificationFilter defines filtering options for listing notifications.
type NotificationFilter struct {
	RestaurantID uuid.UUID
	UserID       *uuid.UUID
	UserRole     string
	Type         *string
	IsRead       *bool
	Limit        int
	Offset       int
}

// NotificationRepository defines the data access interface for notifications.
type NotificationRepository interface {
	Create(ctx context.Context, n *Notification) error
	GetByID(ctx context.Context, id uuid.UUID) (*Notification, error)
	List(ctx context.Context, filter NotificationFilter) ([]*Notification, int, error)
	MarkRead(ctx context.Context, id uuid.UUID) error
	MarkAllRead(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) error
	Delete(ctx context.Context, id uuid.UUID) error
	GetUnreadCount(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) (int, error)
	DeleteExpired(ctx context.Context) (int, error)
	HasRecentUnread(ctx context.Context, restaurantID uuid.UUID, notifType string, referenceID uuid.UUID) (bool, error)
}
