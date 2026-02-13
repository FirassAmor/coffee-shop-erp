package domain

import (
	"time"

	"github.com/google/uuid"
)

// KitchenStation represents a station in the kitchen (e.g., "Grill", "Bar", "Desserts").
type KitchenStation struct {
	ID           uuid.UUID  `db:"id" json:"id"`
	RestaurantID uuid.UUID  `db:"restaurant_id" json:"restaurant_id"`
	Name         string     `db:"name" json:"name"`
	DisplayOrder int        `db:"display_order" json:"display_order"`
	Color        string     `db:"color" json:"color"`
	IsActive     bool       `db:"is_active" json:"is_active"`
	CreatedAt    time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt    time.Time  `db:"updated_at" json:"updated_at"`

	// Loaded via joins
	CategoryIDs []uuid.UUID `db:"-" json:"category_ids,omitempty"`
}

// KitchenRepository defines the interface for kitchen station data access.
type KitchenRepository interface {
	// Station CRUD
	CreateStation(station *KitchenStation) error
	GetStation(id uuid.UUID) (*KitchenStation, error)
	ListStations(restaurantID uuid.UUID) ([]*KitchenStation, error)
	UpdateStation(station *KitchenStation) error
	DeleteStation(id uuid.UUID) error

	// Station-category assignments
	SetStationCategories(stationID uuid.UUID, categoryIDs []uuid.UUID) error
	GetStationCategories(stationID uuid.UUID) ([]uuid.UUID, error)

	// Kitchen order queries
	GetKitchenOrders(restaurantID uuid.UUID, stationID *uuid.UUID) ([]*Order, error)

	// Item timing
	SetItemStartedAt(itemID uuid.UUID, startedAt time.Time) error
	SetItemCompletedAt(itemID uuid.UUID, completedAt time.Time) error
}
