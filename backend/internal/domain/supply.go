// Package domain contains the core business entities and interfaces.
// This file defines the Supply entity and related types for inventory management.
package domain

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// SupplyCategory represents the category of a supply item.
// Supplies are non-recipe items like cups, lids, and napkins.
type SupplyCategory string

const (
	// SupplyCategoryCups represents disposable cups.
	SupplyCategoryCups SupplyCategory = "CUPS"
	// SupplyCategoryLids represents cup lids.
	SupplyCategoryLids SupplyCategory = "LIDS"
	// SupplyCategoryNapkins represents napkins.
	SupplyCategoryNapkins SupplyCategory = "NAPKINS"
	// SupplyCategoryStraws represents straws.
	SupplyCategoryStraws SupplyCategory = "STRAWS"
	// SupplyCategoryBags represents bags (paper/plastic).
	SupplyCategoryBags SupplyCategory = "BAGS"
	// SupplyCategoryUtensils represents utensils (forks, spoons, etc.).
	SupplyCategoryUtensils SupplyCategory = "UTENSILS"
	// SupplyCategoryCleaning represents cleaning supplies.
	SupplyCategoryCleaning SupplyCategory = "CLEANING"
	// SupplyCategoryOther represents miscellaneous supplies.
	SupplyCategoryOther SupplyCategory = "OTHER"
)

// IsValid checks if the supply category is a valid SupplyCategory.
func (c SupplyCategory) IsValid() bool {
	switch c {
	case SupplyCategoryCups, SupplyCategoryLids, SupplyCategoryNapkins,
		SupplyCategoryStraws, SupplyCategoryBags, SupplyCategoryUtensils,
		SupplyCategoryCleaning, SupplyCategoryOther:
		return true
	}
	return false
}

// String returns the string representation of the category.
func (c SupplyCategory) String() string {
	return string(c)
}

// Supply represents non-recipe items that are tracked manually (cups, lids, napkins, etc.).
// Unlike ingredients, supplies are not auto-deducted when orders are placed.
type Supply struct {
	// ID is the unique identifier for the supply.
	ID uuid.UUID `json:"id" db:"id"`
	// RestaurantID is the tenant identifier for multi-tenant isolation.
	RestaurantID uuid.UUID `json:"restaurantId" db:"restaurant_id"`
	// Name is the display name of the supply.
	Name string `json:"name" db:"name"`
	// Category groups supplies for filtering and reporting.
	Category SupplyCategory `json:"category" db:"category"`
	// Unit is the purchase unit description (e.g., "Case", "Box").
	Unit string `json:"unit" db:"unit"`
	// ItemsPerUnit is how many individual items are in one unit (optional).
	ItemsPerUnit *int `json:"itemsPerUnit,omitempty" db:"items_per_unit"`
	// CurrentBoxes is the current stock level in boxes/units.
	CurrentBoxes int `json:"currentBoxes" db:"current_boxes"`
	// MinimumAlertBoxes triggers low stock alerts when reached.
	MinimumAlertBoxes int `json:"minimumAlertBoxes" db:"minimum_alert_boxes"`
	// CostPerUnit is the purchase cost per unit for cost tracking.
	CostPerUnit float64 `json:"costPerUnit" db:"cost_per_unit"`
	// IsActive indicates whether the supply is currently in use.
	IsActive bool `json:"isActive" db:"is_active"`
	// CreatedAt is when the supply was created.
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
	// UpdatedAt is when the supply was last modified.
	UpdatedAt time.Time `json:"updatedAt" db:"updated_at"`
	// DeletedAt is set when the supply is soft-deleted.
	DeletedAt *time.Time `json:"deletedAt,omitempty" db:"deleted_at"`
}

// Validate checks if supply data is valid.
// Returns an error describing the validation failure, or nil if valid.
func (s *Supply) Validate() error {
	if s.RestaurantID == uuid.Nil {
		return ErrRestaurantIDRequired
	}
	if s.Name == "" {
		return ErrNameRequired
	}
	if len(s.Name) > 200 {
		return ErrNameTooLong
	}
	if !s.Category.IsValid() {
		return errors.New("invalid category")
	}
	if s.Unit == "" {
		return errors.New("unit is required")
	}
	if s.CurrentBoxes < 0 {
		return errors.New("current_boxes cannot be negative")
	}
	if s.MinimumAlertBoxes < 0 {
		return errors.New("minimum_alert_boxes cannot be negative")
	}
	return nil
}

// IsLowStock checks if the supply is below the minimum alert threshold but not out of stock.
// Low stock triggers alerts to prompt reordering.
func (s *Supply) IsLowStock() bool {
	return s.CurrentBoxes <= s.MinimumAlertBoxes && s.CurrentBoxes > 0
}

// IsOutOfStock checks if the supply has zero stock.
func (s *Supply) IsOutOfStock() bool {
	return s.CurrentBoxes == 0
}

// CanDeduct checks if there is enough stock to deduct the specified number of boxes.
func (s *Supply) CanDeduct(boxes int) bool {
	return s.CurrentBoxes >= boxes
}

// Deduct reduces stock by the specified number of boxes.
// Returns an error if boxes is not positive or if there is insufficient stock.
func (s *Supply) Deduct(boxes int) error {
	if boxes <= 0 {
		return errors.New("boxes must be positive")
	}
	if !s.CanDeduct(boxes) {
		return errors.New("insufficient stock")
	}
	s.CurrentBoxes -= boxes
	return nil
}

// Add increases stock by the specified number of boxes.
// Returns an error if boxes is not positive.
func (s *Supply) Add(boxes int) error {
	if boxes <= 0 {
		return errors.New("boxes must be positive")
	}
	s.CurrentBoxes += boxes
	return nil
}

// UseBox decrements the box count by one.
// This is a convenience method for using a single box.
func (s *Supply) UseBox() error {
	return s.Deduct(1)
}

// AddBoxes adds the specified quantity of boxes to stock.
// This is an alias for Add() for semantic clarity.
func (s *Supply) AddBoxes(quantity int) error {
	return s.Add(quantity)
}

// SupplyFilters defines the filtering options for querying supplies.
type SupplyFilters struct {
	// Search filters by supply name (case-insensitive partial match).
	Search string
	// Category filters by supply category.
	Category *SupplyCategory
	// IsActive filters by active status.
	IsActive *bool
	// LowStock if true, returns only supplies below minimum alert threshold.
	LowStock bool
}
