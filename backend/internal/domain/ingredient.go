// Package domain contains the core business entities and interfaces.
// This file defines the Ingredient entity and related types for inventory management.
package domain

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

// IngredientCategory represents the category of an ingredient.
// Ingredients are categorized for filtering and reporting purposes.
type IngredientCategory string

const (
	// CategoryCoffee represents coffee-related ingredients (beans, grounds).
	CategoryCoffee IngredientCategory = "COFFEE"
	// CategoryMilk represents dairy and alternative milk products.
	CategoryMilk IngredientCategory = "MILK"
	// CategorySyrup represents flavoring syrups.
	CategorySyrup IngredientCategory = "SYRUP"
	// CategoryPastry represents baked goods and pastries.
	CategoryPastry IngredientCategory = "PASTRY"
	// CategoryProduce represents fresh produce items.
	CategoryProduce IngredientCategory = "PRODUCE"
	// CategoryCondiment represents condiments and toppings.
	CategoryCondiment IngredientCategory = "CONDIMENT"
	// CategoryOther represents miscellaneous ingredients.
	CategoryOther IngredientCategory = "OTHER"
)

// IsValid checks if the category is a valid IngredientCategory.
func (c IngredientCategory) IsValid() bool {
	switch c {
	case CategoryCoffee, CategoryMilk, CategorySyrup, CategoryPastry,
		CategoryProduce, CategoryCondiment, CategoryOther:
		return true
	}
	return false
}

// String returns the string representation of the category.
func (c IngredientCategory) String() string {
	return string(c)
}

// PurchaseUnit represents the unit of measure for purchasing ingredients.
type PurchaseUnit string

const (
	// UnitBag represents a bag (e.g., coffee beans bag).
	UnitBag PurchaseUnit = "Bag"
	// UnitBottle represents a bottle (e.g., syrup bottle).
	UnitBottle PurchaseUnit = "Bottle"
	// UnitBox represents a box.
	UnitBox PurchaseUnit = "Box"
	// UnitGallon represents a gallon (liquid measure).
	UnitGallon PurchaseUnit = "Gallon"
	// UnitKilogram represents a kilogram (weight measure).
	UnitKilogram PurchaseUnit = "Kilogram"
	// UnitLiter represents a liter (liquid measure).
	UnitLiter PurchaseUnit = "Liter"
	// UnitCase represents a case containing multiple items.
	UnitCase PurchaseUnit = "Case"
	// UnitPiece represents individual pieces.
	UnitPiece PurchaseUnit = "Piece"
)

// IsValid checks if the purchase unit is a valid PurchaseUnit.
func (u PurchaseUnit) IsValid() bool {
	switch u {
	case UnitBag, UnitBottle, UnitBox, UnitGallon, UnitKilogram, UnitLiter, UnitCase, UnitPiece:
		return true
	}
	return false
}

// String returns the string representation of the purchase unit.
func (u PurchaseUnit) String() string {
	return string(u)
}

// Ingredient represents a recipe ingredient that auto-deducts from stock when orders are placed.
// Stock is tracked in both units (purchase units like bags/bottles) and portions (individual servings).
type Ingredient struct {
	// ID is the unique identifier for the ingredient.
	ID uuid.UUID `json:"id" db:"id"`
	// RestaurantID is the tenant identifier for multi-tenant isolation.
	RestaurantID uuid.UUID `json:"restaurantId" db:"restaurant_id"`
	// Name is the display name of the ingredient.
	Name string `json:"name" db:"name"`
	// Category groups ingredients for filtering and reporting.
	Category IngredientCategory `json:"category" db:"category"`
	// PurchaseUnit is the unit used when purchasing (Bag, Bottle, etc.).
	PurchaseUnit PurchaseUnit `json:"purchaseUnit" db:"purchase_unit"`
	// PortionsPerUnit is how many portions are in one purchase unit.
	PortionsPerUnit int `json:"portionsPerUnit" db:"portions_per_unit"`
	// CurrentPortions is the current stock level in portions.
	CurrentPortions int `json:"currentPortions" db:"current_portions"`
	// MinimumAlertPortions triggers low stock alerts when reached.
	MinimumAlertPortions int `json:"minimumAlertPortions" db:"minimum_alert_portions"`
	// MaxPortions is the highest stock level ever recorded; used to compute the 30% threshold.
	MaxPortions int `json:"maxPortions" db:"max_portions"`
	// CostPerUnit is the purchase cost per unit for cost tracking.
	CostPerUnit float64 `json:"costPerUnit" db:"cost_per_unit"`
	// IsActive indicates whether the ingredient is currently in use.
	IsActive bool `json:"isActive" db:"is_active"`
	// CreatedAt is when the ingredient was created.
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
	// UpdatedAt is when the ingredient was last modified.
	UpdatedAt time.Time `json:"updatedAt" db:"updated_at"`
	// DeletedAt is set when the ingredient is soft-deleted.
	DeletedAt *time.Time `json:"deletedAt,omitempty" db:"deleted_at"`
}

// Validate checks if ingredient data is valid.
// Returns an error describing the validation failure, or nil if valid.
func (i *Ingredient) Validate() error {
	if i.RestaurantID == uuid.Nil {
		return ErrRestaurantIDRequired
	}
	if i.Name == "" {
		return ErrNameRequired
	}
	if len(i.Name) > 200 {
		return ErrNameTooLong
	}
	if !i.Category.IsValid() {
		return errors.New("invalid category")
	}
	if !i.PurchaseUnit.IsValid() {
		return errors.New("invalid purchase unit")
	}
	if i.PortionsPerUnit <= 0 {
		return errors.New("portions_per_unit must be positive")
	}
	if i.CurrentPortions < 0 {
		return errors.New("current_portions cannot be negative")
	}
	if i.MinimumAlertPortions < 0 {
		return errors.New("minimum_alert_portions cannot be negative")
	}
	return nil
}

// GetUnits calculates how many full purchase units are in stock.
// Example: 350 portions with 100 portions per unit = 3 full units.
func (i *Ingredient) GetUnits() int {
	if i.PortionsPerUnit == 0 {
		return 0
	}
	return i.CurrentPortions / i.PortionsPerUnit
}

// GetRemainingPortions gets portions that don't make up a full unit.
// Example: 350 portions with 100 portions per unit = 50 remaining.
func (i *Ingredient) GetRemainingPortions() int {
	if i.PortionsPerUnit == 0 {
		return i.CurrentPortions
	}
	return i.CurrentPortions % i.PortionsPerUnit
}

// StockPercent returns current stock as a percentage of MaxPortions (0-100).
// Returns 100 when MaxPortions is not yet tracked.
func (i *Ingredient) StockPercent() float64 {
	if i.MaxPortions <= 0 {
		return 100
	}
	return float64(i.CurrentPortions) / float64(i.MaxPortions) * 100
}

// IsLowStock checks if the ingredient is below the minimum alert threshold or below 30% of max.
func (i *Ingredient) IsLowStock() bool {
	if i.CurrentPortions == 0 {
		return false
	}
	belowManualThreshold := i.MinimumAlertPortions > 0 && i.CurrentPortions <= i.MinimumAlertPortions
	belowPercentThreshold := i.MaxPortions > 0 && i.StockPercent() <= 30
	return belowManualThreshold || belowPercentThreshold
}

// IsOutOfStock checks if the ingredient has zero stock.
func (i *Ingredient) IsOutOfStock() bool {
	return i.CurrentPortions == 0
}

// CanDeduct checks if there is enough stock to deduct the specified portions.
func (i *Ingredient) CanDeduct(portions int) bool {
	return i.CurrentPortions >= portions
}

// Deduct reduces stock by the specified number of portions.
// Returns an error if portions is not positive or if there is insufficient stock.
func (i *Ingredient) Deduct(portions int) error {
	if portions <= 0 {
		return errors.New("portions must be positive")
	}
	if !i.CanDeduct(portions) {
		return errors.New("insufficient stock")
	}
	i.CurrentPortions -= portions
	return nil
}

// Add increases stock by the specified number of portions.
// Returns an error if portions is not positive.
func (i *Ingredient) Add(portions int) error {
	if portions <= 0 {
		return errors.New("portions must be positive")
	}
	i.CurrentPortions += portions
	return nil
}

// AddUnits adds stock by purchase units (converts to portions internally).
// Example: Adding 2 units with 100 portions per unit adds 200 portions.
func (i *Ingredient) AddUnits(units int) error {
	if units <= 0 {
		return errors.New("units must be positive")
	}
	i.CurrentPortions += units * i.PortionsPerUnit
	return nil
}

// IngredientFilters defines the filtering options for querying ingredients.
type IngredientFilters struct {
	// Search filters by ingredient name (case-insensitive partial match).
	Search string
	// Category filters by ingredient category.
	Category *IngredientCategory
	// IsActive filters by active status.
	IsActive *bool
	// LowStock if true, returns only ingredients below minimum alert threshold.
	LowStock bool
	// OutOfStock if true, returns only ingredients with zero stock.
	OutOfStock bool
}
