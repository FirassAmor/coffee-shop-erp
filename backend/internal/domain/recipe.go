// Package domain contains the core business entities and interfaces.
// This file defines entities for linking menu items to ingredients (recipes),
// enabling "can make" calculations and automatic stock deduction.
package domain

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// Recipe-related errors
var (
	ErrInvalidMenuItemID         = errors.New("invalid menu item ID")
	ErrInvalidIngredientID       = errors.New("invalid ingredient ID")
	ErrInvalidOptionID           = errors.New("invalid option ID")
	ErrInvalidPortionsRequired   = errors.New("portions required must be greater than 0")
	ErrInvalidPortionsAdjustment = errors.New("portions adjustment cannot be 0")
	ErrRecipeNotFound            = errors.New("recipe not found")
	ErrMenuItemIngredientExists  = errors.New("menu item already has this ingredient")
	ErrOptionIngredientExists    = errors.New("option already has this ingredient")
	// Note: ErrInsufficientStock is defined in inventory_repository.go
)

// UnavailabilityReason represents why a menu item is unavailable.
type UnavailabilityReason string

const (
	// UnavailableOutOfStock indicates the item is unavailable due to insufficient ingredients.
	UnavailableOutOfStock UnavailabilityReason = "OUT_OF_STOCK"
	// UnavailableManual indicates the item was manually marked as unavailable.
	UnavailableManual UnavailabilityReason = "MANUAL"
	// UnavailableScheduled indicates the item is unavailable due to scheduling.
	UnavailableScheduled UnavailabilityReason = "SCHEDULED"
)

// IsValid checks if the unavailability reason is valid.
func (r UnavailabilityReason) IsValid() bool {
	switch r {
	case UnavailableOutOfStock, UnavailableManual, UnavailableScheduled:
		return true
	}
	return false
}

// String returns the string representation of the unavailability reason.
func (r UnavailabilityReason) String() string {
	return string(r)
}

// MenuItemIngredient represents an ingredient required for a menu item (recipe component).
type MenuItemIngredient struct {
	// ID is the unique identifier for this recipe entry.
	ID uuid.UUID `json:"id" db:"id"`
	// MenuItemID is the menu item this ingredient belongs to.
	MenuItemID uuid.UUID `json:"menuItemId" db:"menu_item_id"`
	// IngredientID is the ingredient required.
	IngredientID uuid.UUID `json:"ingredientId" db:"ingredient_id"`
	// PortionsRequired is the number of ingredient portions needed to make one serving.
	PortionsRequired int `json:"portionsRequired" db:"portions_required"`
	// IsOptional indicates if the item can still be made without this ingredient.
	IsOptional bool `json:"isOptional" db:"is_optional"`
	// CreatedAt is when this recipe entry was created.
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
	// UpdatedAt is when this recipe entry was last updated.
	UpdatedAt time.Time `json:"updatedAt" db:"updated_at"`
}

// Validate validates the menu item ingredient.
func (m *MenuItemIngredient) Validate() error {
	if m.MenuItemID == uuid.Nil {
		return ErrInvalidMenuItemID
	}
	if m.IngredientID == uuid.Nil {
		return ErrInvalidIngredientID
	}
	if m.PortionsRequired <= 0 {
		return ErrInvalidPortionsRequired
	}
	return nil
}

// OptionIngredient represents how a menu option adjusts ingredient requirements.
type OptionIngredient struct {
	// ID is the unique identifier for this entry.
	ID uuid.UUID `json:"id" db:"id"`
	// OptionID is the menu item option this adjustment belongs to.
	OptionID uuid.UUID `json:"optionId" db:"option_id"`
	// IngredientID is the ingredient being adjusted.
	IngredientID uuid.UUID `json:"ingredientId" db:"ingredient_id"`
	// PortionsAdjustment is the change in portions (positive to add, negative to reduce).
	PortionsAdjustment int `json:"portionsAdjustment" db:"portions_adjustment"`
	// CreatedAt is when this entry was created.
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
	// UpdatedAt is when this entry was last updated.
	UpdatedAt time.Time `json:"updatedAt" db:"updated_at"`
}

// Validate validates the option ingredient.
func (o *OptionIngredient) Validate() error {
	if o.OptionID == uuid.Nil {
		return ErrInvalidOptionID
	}
	if o.IngredientID == uuid.Nil {
		return ErrInvalidIngredientID
	}
	if o.PortionsAdjustment == 0 {
		return ErrInvalidPortionsAdjustment
	}
	return nil
}

// Recipe represents the complete recipe for a menu item.
type Recipe struct {
	// MenuItemID is the menu item this recipe belongs to.
	MenuItemID uuid.UUID `json:"menuItemId"`
	// MenuItemName is the display name of the menu item.
	MenuItemName string `json:"menuItemName,omitempty"`
	// Ingredients is the list of required ingredients with quantities.
	Ingredients []*RecipeIngredient `json:"ingredients"`
}

// RecipeIngredient combines ingredient details with recipe requirements.
type RecipeIngredient struct {
	// Ingredient contains the ingredient details.
	Ingredient *Ingredient `json:"ingredient"`
	// PortionsRequired is the number of portions needed for one serving.
	PortionsRequired int `json:"portionsRequired"`
	// IsOptional indicates if this ingredient is optional.
	IsOptional bool `json:"isOptional"`
}

// CanMakeResult represents how many servings can be made of a menu item.
type CanMakeResult struct {
	// MenuItemID is the menu item this calculation is for.
	MenuItemID uuid.UUID `json:"menuItemId"`
	// MenuItemName is the display name of the menu item.
	MenuItemName string `json:"menuItemName,omitempty"`
	// CanMake is the maximum number of servings that can be made.
	CanMake int `json:"canMake"`
	// LimitingFactor identifies what's limiting production (if any).
	LimitingFactor *LimitingFactor `json:"limitingFactor,omitempty"`
	// RequiredPortions maps ingredient IDs to portions needed for one serving.
	RequiredPortions map[uuid.UUID]int `json:"requiredPortions,omitempty"`
	// IsUnlimited indicates if no recipe is defined (can make unlimited).
	IsUnlimited bool `json:"isUnlimited,omitempty"`
}

// LimitingFactor identifies what ingredient is limiting production.
type LimitingFactor struct {
	// IngredientID is the ID of the limiting ingredient.
	IngredientID uuid.UUID `json:"ingredientId"`
	// IngredientName is the name of the limiting ingredient.
	IngredientName string `json:"ingredientName"`
	// Available is the current portions available.
	Available int `json:"available"`
	// RequiredPer is the portions required per serving.
	RequiredPer int `json:"requiredPer"`
}

// StockCheckResult represents whether an order can be fulfilled.
type StockCheckResult struct {
	// CanFulfill indicates if all items can be made with current stock.
	CanFulfill bool `json:"canFulfill"`
	// InsufficientIngredients lists ingredients that don't have enough stock.
	InsufficientIngredients []*InsufficientIngredient `json:"insufficientIngredients,omitempty"`
	// TotalPortionsNeeded maps ingredient IDs to total portions needed.
	TotalPortionsNeeded map[uuid.UUID]int `json:"totalPortionsNeeded,omitempty"`
}

// InsufficientIngredient details an ingredient shortage.
type InsufficientIngredient struct {
	// IngredientID is the ID of the insufficient ingredient.
	IngredientID uuid.UUID `json:"ingredientId"`
	// IngredientName is the name of the ingredient.
	IngredientName string `json:"ingredientName"`
	// Required is the total portions needed.
	Required int `json:"required"`
	// Available is the current portions available.
	Available int `json:"available"`
	// Shortage is the number of portions short.
	Shortage int `json:"shortage"`
}

// OrderItemCheck represents an order item to check for stock availability.
type OrderItemCheck struct {
	// MenuItemID is the ID of the menu item.
	MenuItemID uuid.UUID `json:"menuItemId"`
	// Quantity is how many of this item are ordered.
	Quantity int `json:"quantity"`
	// OptionIDs are the selected options that may adjust ingredient requirements.
	OptionIDs []uuid.UUID `json:"optionIds,omitempty"`
}

// BulkCanMakeResult contains can-make results for multiple menu items.
type BulkCanMakeResult struct {
	// Results maps menu item IDs to their can-make calculations.
	Results map[uuid.UUID]*CanMakeResult `json:"results"`
	// OutOfStockCount is the number of items that can't be made.
	OutOfStockCount int `json:"outOfStockCount"`
	// LowStockCount is the number of items with limited availability.
	LowStockCount int `json:"lowStockCount"`
}
