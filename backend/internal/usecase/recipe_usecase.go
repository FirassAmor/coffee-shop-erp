package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// RecipeUseCase handles recipe-related business logic.
type RecipeUseCase struct {
	recipeRepo     domain.RecipeRepository
	ingredientRepo domain.IngredientRepository
	logger         *zap.Logger
}

// NewRecipeUseCase creates a new RecipeUseCase.
func NewRecipeUseCase(
	recipeRepo domain.RecipeRepository,
	ingredientRepo domain.IngredientRepository,
	logger *zap.Logger,
) *RecipeUseCase {
	return &RecipeUseCase{
		recipeRepo:     recipeRepo,
		ingredientRepo: ingredientRepo,
		logger:         logger,
	}
}

// AssignRecipeInput contains the data needed to assign a recipe to a menu item.
type AssignRecipeInput struct {
	MenuItemID   uuid.UUID
	RestaurantID uuid.UUID // For validation
	Ingredients  []RecipeIngredientInput
}

// RecipeIngredientInput represents an ingredient in a recipe assignment.
type RecipeIngredientInput struct {
	IngredientID     uuid.UUID
	PortionsRequired int
	IsOptional       bool
}

// AssignRecipe assigns ingredients to a menu item as its recipe.
func (uc *RecipeUseCase) AssignRecipe(ctx context.Context, input *AssignRecipeInput) error {
	uc.logger.Info("assigning recipe to menu item",
		zap.String("menu_item_id", input.MenuItemID.String()),
		zap.Int("ingredient_count", len(input.Ingredients)),
	)

	// Validate all ingredients exist and belong to the same restaurant
	for _, ing := range input.Ingredients {
		ingredient, err := uc.ingredientRepo.GetByID(ctx, ing.IngredientID)
		if err != nil {
			return fmt.Errorf("ingredient %s not found: %w", ing.IngredientID, err)
		}

		if ingredient.RestaurantID != input.RestaurantID {
			return fmt.Errorf("ingredient %s does not belong to this restaurant", ing.IngredientID)
		}

		if !ingredient.IsActive {
			return fmt.Errorf("ingredient %s is not active", ingredient.Name)
		}
	}

	// Convert to domain entities
	ingredients := make([]*domain.MenuItemIngredient, len(input.Ingredients))
	now := time.Now()
	for i, ing := range input.Ingredients {
		ingredients[i] = &domain.MenuItemIngredient{
			ID:               uuid.New(),
			MenuItemID:       input.MenuItemID,
			IngredientID:     ing.IngredientID,
			PortionsRequired: ing.PortionsRequired,
			IsOptional:       ing.IsOptional,
			CreatedAt:        now,
			UpdatedAt:        now,
		}

		if err := ingredients[i].Validate(); err != nil {
			return fmt.Errorf("invalid ingredient assignment: %w", err)
		}
	}

	// Assign recipe
	err := uc.recipeRepo.AssignIngredients(ctx, input.MenuItemID, ingredients)
	if err != nil {
		return fmt.Errorf("failed to assign recipe: %w", err)
	}

	// Update availability based on new recipe
	canMake, err := uc.recipeRepo.CalculateCanMake(ctx, input.MenuItemID)
	if err != nil {
		uc.logger.Warn("failed to calculate availability after recipe assignment",
			zap.Error(err),
			zap.String("menu_item_id", input.MenuItemID.String()),
		)
	} else {
		isAvailable := canMake.CanMake > 0 || canMake.IsUnlimited
		reason := domain.UnavailabilityReason("")
		if !isAvailable {
			reason = domain.UnavailableOutOfStock
		}

		if err := uc.recipeRepo.UpdateMenuItemAvailability(ctx, input.MenuItemID, isAvailable, reason); err != nil {
			uc.logger.Warn("failed to update availability after recipe assignment",
				zap.Error(err),
				zap.String("menu_item_id", input.MenuItemID.String()),
			)
		}
	}

	uc.logger.Info("recipe assigned successfully",
		zap.String("menu_item_id", input.MenuItemID.String()),
	)

	return nil
}

// AddIngredientInput contains the data needed to add an ingredient to a recipe.
type AddIngredientInput struct {
	MenuItemID       uuid.UUID
	RestaurantID     uuid.UUID
	IngredientID     uuid.UUID
	PortionsRequired int
	IsOptional       bool
}

// AddIngredient adds a single ingredient to a menu item recipe.
func (uc *RecipeUseCase) AddIngredient(ctx context.Context, input *AddIngredientInput) error {
	// Validate ingredient
	ingredient, err := uc.ingredientRepo.GetByID(ctx, input.IngredientID)
	if err != nil {
		return fmt.Errorf("ingredient not found: %w", err)
	}

	if ingredient.RestaurantID != input.RestaurantID {
		return fmt.Errorf("ingredient does not belong to this restaurant")
	}

	mii := &domain.MenuItemIngredient{
		ID:               uuid.New(),
		MenuItemID:       input.MenuItemID,
		IngredientID:     input.IngredientID,
		PortionsRequired: input.PortionsRequired,
		IsOptional:       input.IsOptional,
		CreatedAt:        time.Now(),
		UpdatedAt:        time.Now(),
	}

	if err := mii.Validate(); err != nil {
		return err
	}

	return uc.recipeRepo.AddIngredient(ctx, mii)
}

// UpdateRecipeIngredientInput contains the data needed to update an ingredient in a recipe.
type UpdateRecipeIngredientInput struct {
	MenuItemID       uuid.UUID
	IngredientID     uuid.UUID
	PortionsRequired int
	IsOptional       bool
}

// UpdateRecipeIngredient updates an ingredient's portions in a recipe.
func (uc *RecipeUseCase) UpdateRecipeIngredient(ctx context.Context, input *UpdateRecipeIngredientInput) error {
	if input.PortionsRequired <= 0 {
		return domain.ErrInvalidPortionsRequired
	}

	return uc.recipeRepo.UpdateIngredient(ctx, input.MenuItemID, input.IngredientID, input.PortionsRequired, input.IsOptional)
}

// RemoveIngredient removes an ingredient from a menu item recipe.
func (uc *RecipeUseCase) RemoveIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID) error {
	return uc.recipeRepo.RemoveIngredient(ctx, menuItemID, ingredientID)
}

// GetRecipe retrieves the complete recipe for a menu item.
func (uc *RecipeUseCase) GetRecipe(ctx context.Context, menuItemID uuid.UUID) (*domain.Recipe, error) {
	return uc.recipeRepo.GetRecipe(ctx, menuItemID)
}

// AssignOptionIngredientsInput contains the data to assign ingredients to an option.
type AssignOptionIngredientsInput struct {
	OptionID     uuid.UUID
	RestaurantID uuid.UUID
	Ingredients  []OptionIngredientInput
}

// OptionIngredientInput represents an ingredient adjustment for an option.
type OptionIngredientInput struct {
	IngredientID       uuid.UUID
	PortionsAdjustment int // Positive to add, negative to reduce
}

// AssignOptionIngredients assigns ingredient adjustments to a menu option.
func (uc *RecipeUseCase) AssignOptionIngredients(ctx context.Context, input *AssignOptionIngredientsInput) error {
	// Validate all ingredients
	for _, ing := range input.Ingredients {
		ingredient, err := uc.ingredientRepo.GetByID(ctx, ing.IngredientID)
		if err != nil {
			return fmt.Errorf("ingredient %s not found: %w", ing.IngredientID, err)
		}

		if ingredient.RestaurantID != input.RestaurantID {
			return fmt.Errorf("ingredient %s does not belong to this restaurant", ing.IngredientID)
		}
	}

	// Convert to domain entities
	ingredients := make([]*domain.OptionIngredient, len(input.Ingredients))
	now := time.Now()
	for i, ing := range input.Ingredients {
		ingredients[i] = &domain.OptionIngredient{
			ID:                 uuid.New(),
			OptionID:           input.OptionID,
			IngredientID:       ing.IngredientID,
			PortionsAdjustment: ing.PortionsAdjustment,
			CreatedAt:          now,
			UpdatedAt:          now,
		}

		if err := ingredients[i].Validate(); err != nil {
			return fmt.Errorf("invalid option ingredient: %w", err)
		}
	}

	return uc.recipeRepo.AssignOptionIngredients(ctx, input.OptionID, ingredients)
}

// GetOptionIngredients retrieves the ingredient adjustments for an option.
func (uc *RecipeUseCase) GetOptionIngredients(ctx context.Context, optionID uuid.UUID) ([]*domain.OptionIngredient, error) {
	return uc.recipeRepo.GetOptionIngredients(ctx, optionID)
}

// CalculateCanMake calculates how many servings of a menu item can be made.
func (uc *RecipeUseCase) CalculateCanMake(ctx context.Context, menuItemID uuid.UUID) (*domain.CanMakeResult, error) {
	return uc.recipeRepo.CalculateCanMake(ctx, menuItemID)
}

// CalculateCanMakeAll calculates can-make for all menu items in a restaurant.
func (uc *RecipeUseCase) CalculateCanMakeAll(ctx context.Context, restaurantID uuid.UUID) (*domain.BulkCanMakeResult, error) {
	return uc.recipeRepo.CalculateCanMakeAll(ctx, restaurantID)
}

// UpdateAllAvailability recalculates and updates availability for all menu items.
func (uc *RecipeUseCase) UpdateAllAvailability(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	uc.logger.Info("updating availability for all menu items",
		zap.String("restaurant_id", restaurantID.String()),
	)

	updated, err := uc.recipeRepo.UpdateAllMenuItemsAvailability(ctx, restaurantID)
	if err != nil {
		return 0, fmt.Errorf("failed to update availability: %w", err)
	}

	uc.logger.Info("availability updated",
		zap.String("restaurant_id", restaurantID.String()),
		zap.Int("items_updated", updated),
	)

	return updated, nil
}

// CheckOrderFulfillment checks if all items in an order can be fulfilled.
func (uc *RecipeUseCase) CheckOrderFulfillment(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
	return uc.recipeRepo.CheckStockForOrder(ctx, items)
}

// DeductStockForOrder deducts ingredient portions for fulfilled order items.
func (uc *RecipeUseCase) DeductStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	uc.logger.Info("deducting stock for order",
		zap.Int("item_count", len(items)),
	)

	err := uc.recipeRepo.DeductStockForOrder(ctx, items)
	if err != nil {
		return fmt.Errorf("failed to deduct stock: %w", err)
	}

	// Update availability for affected menu items
	for _, item := range items {
		canMake, err := uc.recipeRepo.CalculateCanMake(ctx, item.MenuItemID)
		if err != nil {
			continue
		}

		isAvailable := canMake.CanMake > 0 || canMake.IsUnlimited
		reason := domain.UnavailabilityReason("")
		if !isAvailable {
			reason = domain.UnavailableOutOfStock
		}

		_ = uc.recipeRepo.UpdateMenuItemAvailability(ctx, item.MenuItemID, isAvailable, reason) //nolint:errcheck // best-effort availability update
	}

	return nil
}

// RestoreStockForOrder restores ingredient portions for canceled order items.
func (uc *RecipeUseCase) RestoreStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	uc.logger.Info("restoring stock for canceled order",
		zap.Int("item_count", len(items)),
	)

	// Get stock check to know how much to restore
	stockCheck, err := uc.recipeRepo.CheckStockForOrder(ctx, items)
	if err != nil {
		return fmt.Errorf("failed to calculate stock to restore: %w", err)
	}

	// Add back to each ingredient
	for ingredientID, portions := range stockCheck.TotalPortionsNeeded {
		if portions <= 0 {
			continue
		}

		// Use AddStock from ingredient use case if available, or direct update
		err := uc.ingredientRepo.UpdateStock(ctx, ingredientID, portions)
		if err != nil {
			uc.logger.Warn("failed to restore stock for ingredient",
				zap.Error(err),
				zap.String("ingredient_id", ingredientID.String()),
			)
		}
	}

	return nil
}
