// Package domain contains the core business entities and interfaces.
// This file defines the repository interfaces for inventory management.
package domain

import (
	"context"
	"errors"

	"github.com/google/uuid"
)

// Common validation errors for inventory entities.
var (
	// ErrRestaurantIDRequired indicates that a restaurant ID is required.
	ErrRestaurantIDRequired = errors.New("restaurant_id is required")
	// ErrNameRequired indicates that a name is required.
	ErrNameRequired = errors.New("name is required")
	// ErrNameTooLong indicates that the name exceeds the maximum length.
	ErrNameTooLong = errors.New("name too long (max 200 chars)")
	// ErrIngredientNotFound indicates that the requested ingredient does not exist.
	ErrIngredientNotFound = errors.New("ingredient not found")
	// ErrSupplyNotFound indicates that the requested supply does not exist.
	ErrSupplyNotFound = errors.New("supply not found")
	// ErrInsufficientStock indicates that there is not enough stock for the operation.
	ErrInsufficientStock = errors.New("insufficient stock")
	// ErrDuplicateName indicates that an item with the same name already exists.
	ErrDuplicateName = errors.New("item with this name already exists")
)

// IngredientRepository defines the interface for ingredient data access.
// Implementations must be thread-safe and handle tenant isolation via restaurantID.
type IngredientRepository interface {
	// Create persists a new ingredient to the database.
	// Returns ErrDuplicateName if an ingredient with the same name exists in the restaurant.
	Create(ctx context.Context, ingredient *Ingredient) error

	// GetByID retrieves an ingredient by its unique identifier.
	// Returns ErrIngredientNotFound if the ingredient does not exist.
	GetByID(ctx context.Context, id uuid.UUID) (*Ingredient, error)

	// GetByName retrieves an ingredient by name within a restaurant.
	// Returns ErrIngredientNotFound if the ingredient does not exist.
	GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*Ingredient, error)

	// List retrieves all ingredients for a restaurant with optional filtering.
	// Results are ordered by name ascending.
	List(ctx context.Context, restaurantID uuid.UUID, filters *IngredientFilters) ([]*Ingredient, error)

	// Update modifies an existing ingredient.
	// Returns ErrIngredientNotFound if the ingredient does not exist.
	Update(ctx context.Context, ingredient *Ingredient) error

	// Delete soft-deletes an ingredient by setting deleted_at.
	// Returns ErrIngredientNotFound if the ingredient does not exist.
	Delete(ctx context.Context, id uuid.UUID) error

	// UpdateStock atomically updates the portion count by a delta (can be negative).
	// This is used for stock adjustments and order deductions.
	// Returns ErrInsufficientStock if the resulting stock would be negative.
	UpdateStock(ctx context.Context, id uuid.UUID, portionsDelta int) error

	// UpdateMaxPortions updates the recorded peak stock level if newMax is higher.
	UpdateMaxPortions(ctx context.Context, id uuid.UUID, newMax int) error

	// GetLowStock retrieves all active ingredients that are below their minimum alert threshold.
	// Excludes out-of-stock items (use GetOutOfStock for those).
	GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*Ingredient, error)

	// GetOutOfStock retrieves all active ingredients with zero stock.
	GetOutOfStock(ctx context.Context, restaurantID uuid.UUID) ([]*Ingredient, error)
}

// SupplyRepository defines the interface for supply data access.
// Implementations must be thread-safe and handle tenant isolation via restaurantID.
type SupplyRepository interface {
	// Create persists a new supply to the database.
	// Returns ErrDuplicateName if a supply with the same name exists in the restaurant.
	Create(ctx context.Context, supply *Supply) error

	// GetByID retrieves a supply by its unique identifier.
	// Returns ErrSupplyNotFound if the supply does not exist.
	GetByID(ctx context.Context, id uuid.UUID) (*Supply, error)

	// GetByName retrieves a supply by name within a restaurant.
	// Returns ErrSupplyNotFound if the supply does not exist.
	GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*Supply, error)

	// List retrieves all supplies for a restaurant with optional filtering.
	// Results are ordered by name ascending.
	List(ctx context.Context, restaurantID uuid.UUID, filters *SupplyFilters) ([]*Supply, error)

	// Update modifies an existing supply.
	// Returns ErrSupplyNotFound if the supply does not exist.
	Update(ctx context.Context, supply *Supply) error

	// Delete soft-deletes a supply by setting deleted_at.
	// Returns ErrSupplyNotFound if the supply does not exist.
	Delete(ctx context.Context, id uuid.UUID) error

	// UpdateStock atomically updates the box count by a delta (can be negative).
	// Returns ErrInsufficientStock if the resulting stock would be negative.
	UpdateStock(ctx context.Context, id uuid.UUID, boxesDelta int) error

	// GetLowStock retrieves all active supplies that are below their minimum alert threshold.
	// Excludes out-of-stock items.
	GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*Supply, error)
}

// StockMovementRepository defines the interface for stock movement data access.
// Stock movements are immutable audit logs and cannot be updated or deleted.
type StockMovementRepository interface {
	// Create persists a new stock movement to the database.
	Create(ctx context.Context, movement *StockMovement) error

	// List retrieves stock movements with filtering and pagination.
	// Returns the movements and pagination metadata.
	List(ctx context.Context, filters *MovementFilters) ([]*StockMovement, *Pagination, error)

	// GetByItem retrieves recent movements for a specific item.
	// Results are ordered by created_at descending (most recent first).
	GetByItem(ctx context.Context, itemType ItemType, itemID uuid.UUID, limit int) ([]*StockMovement, error)

	// GetByReference retrieves all movements for a reference (e.g., order ID).
	// Used for restoring stock when orders are canceled.
	GetByReference(ctx context.Context, referenceType string, referenceID uuid.UUID) ([]*StockMovement, error)
}
