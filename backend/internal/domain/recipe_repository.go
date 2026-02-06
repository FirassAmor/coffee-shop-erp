package domain

import (
	"context"

	"github.com/google/uuid"
)

// RecipeRepository defines the interface for recipe-related database operations.
type RecipeRepository interface {
	// Menu Item Ingredients (Recipes)

	// AssignIngredients assigns ingredients to a menu item, replacing any existing recipe.
	AssignIngredients(ctx context.Context, menuItemID uuid.UUID, ingredients []*MenuItemIngredient) error

	// AddIngredient adds a single ingredient to a menu item recipe.
	AddIngredient(ctx context.Context, ingredient *MenuItemIngredient) error

	// UpdateIngredient updates the portions required for an ingredient in a recipe.
	UpdateIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID, portionsRequired int, isOptional bool) error

	// RemoveIngredient removes an ingredient from a menu item recipe.
	RemoveIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID) error

	// GetRecipe retrieves the complete recipe for a menu item.
	GetRecipe(ctx context.Context, menuItemID uuid.UUID) (*Recipe, error)

	// GetMenuItemIngredients retrieves the raw ingredient assignments for a menu item.
	GetMenuItemIngredients(ctx context.Context, menuItemID uuid.UUID) ([]*MenuItemIngredient, error)

	// Option Ingredients (Modifiers)

	// AssignOptionIngredients assigns ingredients to an option, replacing any existing.
	AssignOptionIngredients(ctx context.Context, optionID uuid.UUID, ingredients []*OptionIngredient) error

	// AddOptionIngredient adds a single ingredient adjustment to an option.
	AddOptionIngredient(ctx context.Context, ingredient *OptionIngredient) error

	// RemoveOptionIngredient removes an ingredient adjustment from an option.
	RemoveOptionIngredient(ctx context.Context, optionID, ingredientID uuid.UUID) error

	// GetOptionIngredients retrieves the ingredient adjustments for an option.
	GetOptionIngredients(ctx context.Context, optionID uuid.UUID) ([]*OptionIngredient, error)

	// Availability Calculations

	// CalculateCanMake calculates how many servings of a menu item can be made.
	CalculateCanMake(ctx context.Context, menuItemID uuid.UUID) (*CanMakeResult, error)

	// CalculateCanMakeAll calculates can-make for all menu items in a restaurant.
	CalculateCanMakeAll(ctx context.Context, restaurantID uuid.UUID) (*BulkCanMakeResult, error)

	// Stock Checking for Orders

	// CheckStockForOrder checks if all items in an order can be fulfilled.
	CheckStockForOrder(ctx context.Context, items []*OrderItemCheck) (*StockCheckResult, error)

	// DeductStockForOrder deducts ingredient portions for order items.
	DeductStockForOrder(ctx context.Context, items []*OrderItemCheck) error

	// Menu Item Availability

	// UpdateMenuItemAvailability updates a menu item's availability status.
	UpdateMenuItemAvailability(ctx context.Context, menuItemID uuid.UUID, isAvailable bool, reason UnavailabilityReason) error

	// UpdateAllMenuItemsAvailability recalculates and updates availability for all items in a restaurant.
	UpdateAllMenuItemsAvailability(ctx context.Context, restaurantID uuid.UUID) (int, error)

	// GetMenuItemsNeedingUpdate returns menu items that need availability recalculation.
	GetMenuItemsNeedingUpdate(ctx context.Context, restaurantID uuid.UUID) ([]uuid.UUID, error)
}
