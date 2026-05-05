// Package domain contains the core business entities and interfaces.
// This file defines the StockMovement entity and related types for inventory audit logging.
package domain

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// ItemType represents the type of inventory item (ingredient or supply).
type ItemType string

const (
	// ItemTypeIngredient represents a recipe ingredient.
	ItemTypeIngredient ItemType = "INGREDIENT"
	// ItemTypeSupply represents a non-recipe supply item.
	ItemTypeSupply ItemType = "SUPPLY"
)

// IsValid checks if the item type is a valid ItemType.
func (t ItemType) IsValid() bool {
	switch t {
	case ItemTypeIngredient, ItemTypeSupply:
		return true
	}
	return false
}

// String returns the string representation of the item type.
func (t ItemType) String() string {
	return string(t)
}

// MovementType represents the type of stock movement.
type MovementType string

const (
	// MovementTypeAdd represents adding stock (e.g., purchase, receiving).
	MovementTypeAdd MovementType = "ADD"
	// MovementTypeReduce represents manually reducing stock (e.g., waste, theft).
	MovementTypeReduce MovementType = "REDUCE"
	// MovementTypeAutoDeduct represents automatic deduction from orders.
	MovementTypeAutoDeduct MovementType = "AUTO_DEDUCT"
	// MovementTypeRestore represents restoring stock (e.g., order canceled).
	MovementTypeRestore MovementType = "RESTORE"
)

// IsValid checks if the movement type is a valid MovementType.
func (t MovementType) IsValid() bool {
	switch t {
	case MovementTypeAdd, MovementTypeReduce, MovementTypeAutoDeduct, MovementTypeRestore:
		return true
	}
	return false
}

// String returns the string representation of the movement type.
func (t MovementType) String() string {
	return string(t)
}

// MovementReason represents the reason for a stock movement.
type MovementReason string

const (
	// ReasonPurchase represents stock added from a purchase.
	ReasonPurchase MovementReason = "PURCHASE"
	// ReasonDonation represents stock received as donation.
	ReasonDonation MovementReason = "DONATION"
	// ReasonWaste represents stock lost to waste/spoilage.
	ReasonWaste MovementReason = "WASTE"
	// ReasonDamaged represents stock lost due to damage.
	ReasonDamaged MovementReason = "DAMAGED"
	// ReasonTheft represents stock lost to theft.
	ReasonTheft MovementReason = "THEFT"
	// ReasonCorrection represents manual stock level correction.
	ReasonCorrection MovementReason = "CORRECTION"
	// ReasonOrder represents stock deducted for an order.
	ReasonOrder MovementReason = "ORDER"
	// ReasonOrderCancelled represents stock restored from canceled order.
	ReasonOrderCancelled MovementReason = "ORDER_CANCELLED" //nolint:misspell // DB value
	// ReasonStocktake represents adjustment from physical inventory count.
	ReasonStocktake MovementReason = "STOCKTAKE"
	// ReasonInitial represents initial stock setup.
	ReasonInitial MovementReason = "INITIAL"
)

// IsValid checks if the movement reason is a valid MovementReason.
func (r MovementReason) IsValid() bool {
	switch r {
	case ReasonPurchase, ReasonDonation, ReasonWaste, ReasonDamaged,
		ReasonTheft, ReasonCorrection, ReasonOrder, ReasonOrderCancelled,
		ReasonStocktake, ReasonInitial:
		return true
	}
	return false
}

// String returns the string representation of the movement reason.
func (r MovementReason) String() string {
	return string(r)
}

// StockMovement represents a single stock change event (audit log).
// Every stock change is recorded as a movement for full traceability.
type StockMovement struct {
	// ID is the unique identifier for the movement.
	ID uuid.UUID `json:"id" db:"id"`
	// RestaurantID is the tenant identifier for multi-tenant isolation.
	RestaurantID uuid.UUID `json:"restaurantId" db:"restaurant_id"`
	// ItemType indicates whether this is an ingredient or supply movement.
	ItemType ItemType `json:"itemType" db:"item_type"`
	// ItemID is the ID of the ingredient or supply that was affected.
	ItemID uuid.UUID `json:"itemId" db:"item_id"`
	// MovementType indicates the type of stock change (ADD, REDUCE, etc.).
	MovementType MovementType `json:"movementType" db:"movement_type"`
	// QuantityUnits is the change in purchase units (for ingredients).
	QuantityUnits *int `json:"quantityUnits,omitempty" db:"quantity_units"`
	// QuantityPortions is the change in portions (for ingredients).
	QuantityPortions *int `json:"quantityPortions,omitempty" db:"quantity_portions"`
	// QuantityBoxes is the change in boxes (for supplies).
	QuantityBoxes *int `json:"quantityBoxes,omitempty" db:"quantity_boxes"`
	// Reason explains why the stock change occurred.
	Reason MovementReason `json:"reason" db:"reason"`
	// ReferenceType indicates what triggered this movement (e.g., "order", "purchase_order").
	ReferenceType *string `json:"referenceType,omitempty" db:"reference_type"`
	// ReferenceID is the ID of the related entity (e.g., order ID).
	ReferenceID *uuid.UUID `json:"referenceId,omitempty" db:"reference_id"`
	// Notes contains additional context about the movement.
	Notes string `json:"notes" db:"notes"`
	// Cost is the cost associated with this movement (for purchases).
	Cost *float64 `json:"cost,omitempty" db:"cost"`
	// PerformedBy is the user who performed this stock change.
	PerformedBy *uuid.UUID `json:"performedBy,omitempty" db:"performed_by"`
	// CreatedAt is when the movement was recorded.
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
	// ItemName is populated via JOIN in repository queries; not a stored column.
	ItemName string `json:"itemName,omitempty" db:"item_name"`
}

// Validate checks if movement data is valid.
// Returns an error describing the validation failure, or nil if valid.
func (m *StockMovement) Validate() error {
	if m.RestaurantID == uuid.Nil {
		return ErrRestaurantIDRequired
	}
	if m.ItemID == uuid.Nil {
		return errors.New("item_id is required")
	}
	if !m.ItemType.IsValid() {
		return errors.New("item_type must be INGREDIENT or SUPPLY")
	}
	if !m.MovementType.IsValid() {
		return errors.New("invalid movement_type")
	}
	if !m.Reason.IsValid() {
		return errors.New("invalid reason")
	}
	return nil
}

// IsAddition returns true if this movement adds stock.
func (m *StockMovement) IsAddition() bool {
	return m.MovementType == MovementTypeAdd || m.MovementType == MovementTypeRestore
}

// IsReduction returns true if this movement reduces stock.
func (m *StockMovement) IsReduction() bool {
	return m.MovementType == MovementTypeReduce || m.MovementType == MovementTypeAutoDeduct
}

// GetTotalPortions returns the total portions changed (positive for additions, negative for reductions).
func (m *StockMovement) GetTotalPortions() int {
	if m.QuantityPortions == nil {
		return 0
	}
	portions := *m.QuantityPortions
	if m.IsReduction() {
		return -portions
	}
	return portions
}

// MovementFilters defines the filtering options for querying stock movements.
type MovementFilters struct {
	// RestaurantID is required for tenant isolation.
	RestaurantID uuid.UUID
	// ItemType filters by ingredient or supply.
	ItemType *ItemType
	// ItemID filters movements for a specific item.
	ItemID *uuid.UUID
	// MovementType filters by movement type.
	MovementType *MovementType
	// Reason filters by movement reason.
	Reason *MovementReason
	// StartDate filters movements on or after this date.
	StartDate *time.Time
	// EndDate filters movements on or before this date.
	EndDate *time.Time
	// Page is the page number for pagination (1-indexed).
	Page int
	// Limit is the maximum number of results per page.
	Limit int
}

// Pagination contains pagination metadata for list responses.
type Pagination struct {
	// Page is the current page number.
	Page int `json:"page"`
	// Limit is the maximum results per page.
	Limit int `json:"limit"`
	// Total is the total number of results across all pages.
	Total int `json:"total"`
	// TotalPages is the total number of pages.
	TotalPages int `json:"totalPages"`
}
