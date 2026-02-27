package dto

import "encoding/json"

// NotificationResponse represents a notification in API responses.
type NotificationResponse struct {
	ID            string          `json:"id"`
	RestaurantID  string          `json:"restaurantId"`
	UserID        *string         `json:"userId,omitempty"`
	Type          string          `json:"type"`
	Title         string          `json:"title"`
	Message       string          `json:"message"`
	Severity      string          `json:"severity"`
	TargetRoles   []string        `json:"targetRoles,omitempty"`
	ReferenceType *string         `json:"referenceType,omitempty"`
	ReferenceID   *string         `json:"referenceId,omitempty"`
	Metadata      json.RawMessage `json:"metadata,omitempty"`
	IsRead        bool            `json:"isRead"`
	ReadAt        *string         `json:"readAt,omitempty"`
	CreatedAt     string          `json:"createdAt"`
	ExpiresAt     *string         `json:"expiresAt,omitempty"`
}

// NotificationListResponse represents the paginated notification list.
type NotificationListResponse struct {
	Notifications []NotificationResponse `json:"notifications"`
	Total         int                    `json:"total"`
}

// UnreadCountResponse represents the unread count.
type UnreadCountResponse struct {
	Count int `json:"count"`
}
