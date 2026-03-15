// Package usecase contains business logic implementations.
// This file implements order stock integration - automatic stock deduction on order creation
// and restoration on order cancellation.
package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/repository/postgres"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"go.uber.org/zap"
)

// OrderStockUseCase handles stock integration for orders.
type OrderStockUseCase struct {
	db                *postgres.DB
	orderRepo         domain.OrderRepository
	pgOrderRepo       *postgres.OrderRepository
	recipeRepo        domain.RecipeRepository
	ingredientRepo    *postgres.IngredientRepository
	stockMovementRepo *postgres.StockMovementRepository
	menuRepo          domain.MenuRepository
	logger            *zap.Logger
}

// NewOrderStockUseCase creates a new OrderStockUseCase.
func NewOrderStockUseCase(
	db *postgres.DB,
	orderRepo domain.OrderRepository,
	pgOrderRepo *postgres.OrderRepository,
	recipeRepo domain.RecipeRepository,
	ingredientRepo *postgres.IngredientRepository,
	stockMovementRepo *postgres.StockMovementRepository,
	menuRepo domain.MenuRepository,
	logger *zap.Logger,
) *OrderStockUseCase {
	return &OrderStockUseCase{
		db:                db,
		orderRepo:         orderRepo,
		pgOrderRepo:       pgOrderRepo,
		recipeRepo:        recipeRepo,
		ingredientRepo:    ingredientRepo,
		stockMovementRepo: stockMovementRepo,
		menuRepo:          menuRepo,
		logger:            logger,
	}
}

// InsufficientStockError represents an error when order cannot be fulfilled due to stock.
type InsufficientStockError struct {
	Ingredients []*domain.InsufficientIngredient
}

func (e *InsufficientStockError) Error() string {
	return "insufficient stock for order"
}

// OrderItemStockInput represents an order item for stock checking.
type OrderItemStockInput struct {
	MenuItemID uuid.UUID
	VariantID  *uuid.UUID
	Quantity   int
	OptionIDs  []uuid.UUID
}

// CheckStockForOrderItems checks if all order items can be fulfilled.
// Returns nil if stock is sufficient, or InsufficientStockError with details.
func (uc *OrderStockUseCase) CheckStockForOrderItems(ctx context.Context, items []OrderItemStockInput) error {
	checkItems := make([]*domain.OrderItemCheck, len(items))
	for i, item := range items {
		checkItems[i] = &domain.OrderItemCheck{
			MenuItemID: item.MenuItemID,
			Quantity:   item.Quantity,
			OptionIDs:  item.OptionIDs,
		}
	}

	result, err := uc.recipeRepo.CheckStockForOrder(ctx, checkItems)
	if err != nil {
		return fmt.Errorf("failed to check stock: %w", err)
	}

	if !result.CanFulfill {
		return &InsufficientStockError{
			Ingredients: result.InsufficientIngredients,
		}
	}

	return nil
}

// DeductStockForOrder deducts ingredient stock for an order.
// This should be called within a transaction after order creation.
func (uc *OrderStockUseCase) DeductStockForOrder(
	ctx context.Context,
	tx *sqlx.Tx,
	order *domain.Order,
	performedBy *uuid.UUID,
) error {
	uc.logger.Info("deducting stock for order",
		zap.String("order_id", order.ID.String()),
		zap.Int("item_count", len(order.Items)),
	)

	// Calculate total portions needed per ingredient
	deductions, err := uc.calculateDeductionsForOrder(ctx, order)
	if err != nil {
		return fmt.Errorf("failed to calculate deductions: %w", err)
	}

	if len(deductions) == 0 {
		uc.logger.Debug("no ingredients to deduct for order")
		return nil
	}

	// Use transactional repositories
	ingredientRepoTx := uc.ingredientRepo.WithTx(tx)
	stockMovementRepoTx := uc.stockMovementRepo.WithTx(tx)

	now := time.Now()
	refType := "ORDER"

	// Deduct each ingredient
	for ingredientID, portions := range deductions {
		if portions <= 0 {
			continue
		}

		// Deduct stock (this will fail if insufficient)
		err := ingredientRepoTx.UpdateStock(ctx, ingredientID, -portions)
		if err != nil {
			uc.logger.Error("failed to deduct stock",
				zap.String("ingredient_id", ingredientID.String()),
				zap.Int("portions", portions),
				zap.Error(err),
			)
			return fmt.Errorf("insufficient stock for ingredient %s: %w", ingredientID, err)
		}

		// Log the movement
		portionsCopy := portions
		movement := &domain.StockMovement{
			ID:               uuid.New(),
			RestaurantID:     order.RestaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredientID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: &portionsCopy,
			Reason:           domain.ReasonOrder,
			ReferenceType:    &refType,
			ReferenceID:      &order.ID,
			Notes:            fmt.Sprintf("Order #%s", order.OrderNumber),
			PerformedBy:      performedBy,
			CreatedAt:        now,
		}

		err = stockMovementRepoTx.Create(ctx, movement)
		if err != nil {
			return fmt.Errorf("failed to log stock movement: %w", err)
		}

		uc.logger.Debug("deducted stock",
			zap.String("ingredient_id", ingredientID.String()),
			zap.Int("portions", portions),
		)
	}

	uc.logger.Info("stock deducted successfully",
		zap.String("order_id", order.ID.String()),
		zap.Int("ingredients_affected", len(deductions)),
	)

	return nil
}

// RestoreStockForCancelledOrder restores stock when an order is canceled.
func (uc *OrderStockUseCase) RestoreStockForCancelledOrder(
	ctx context.Context,
	tx *sqlx.Tx,
	order *domain.Order,
	performedBy *uuid.UUID,
) error {
	uc.logger.Info("restoring stock for canceled order",
		zap.String("order_id", order.ID.String()),
	)

	// Get the deduction movements for this order
	movements, err := uc.stockMovementRepo.GetByReference(ctx, "ORDER", order.ID)
	if err != nil {
		return fmt.Errorf("failed to get order movements: %w", err)
	}

	if len(movements) == 0 {
		uc.logger.Debug("no movements to restore for order")
		return nil
	}

	// Use transactional repositories
	ingredientRepoTx := uc.ingredientRepo.WithTx(tx)
	stockMovementRepoTx := uc.stockMovementRepo.WithTx(tx)

	now := time.Now()
	refType := "ORDER"
	restoredCount := 0

	for _, movement := range movements {
		// Only restore AUTO_DEDUCT movements
		if movement.MovementType != domain.MovementTypeAutoDeduct {
			continue
		}

		if movement.QuantityPortions == nil || *movement.QuantityPortions == 0 {
			continue
		}

		portions := *movement.QuantityPortions

		// Add portions back
		err := ingredientRepoTx.UpdateStock(ctx, movement.ItemID, portions)
		if err != nil {
			uc.logger.Warn("failed to restore stock for ingredient",
				zap.String("ingredient_id", movement.ItemID.String()),
				zap.Error(err),
			)
			// Continue with other restorations
			continue
		}

		// Log the restoration movement
		restoreMovement := &domain.StockMovement{
			ID:               uuid.New(),
			RestaurantID:     order.RestaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           movement.ItemID,
			MovementType:     domain.MovementTypeRestore,
			QuantityPortions: &portions,
			Reason:           domain.ReasonOrderCancelled,
			ReferenceType:    &refType,
			ReferenceID:      &order.ID,
			Notes:            fmt.Sprintf("Canceled order #%s", order.OrderNumber),
			PerformedBy:      performedBy,
			CreatedAt:        now,
		}

		err = stockMovementRepoTx.Create(ctx, restoreMovement)
		if err != nil {
			uc.logger.Warn("failed to log restoration movement",
				zap.String("ingredient_id", movement.ItemID.String()),
				zap.Error(err),
			)
		}

		restoredCount++
	}

	uc.logger.Info("stock restored for canceled order",
		zap.String("order_id", order.ID.String()),
		zap.Int("ingredients_restored", restoredCount),
	)

	return nil
}

// calculateDeductionsForOrder calculates the total portions needed per ingredient.
func (uc *OrderStockUseCase) calculateDeductionsForOrder(ctx context.Context, order *domain.Order) (map[uuid.UUID]int, error) {
	deductions := make(map[uuid.UUID]int)

	for i := range order.Items {
		item := &order.Items[i]
		// Get recipe for menu item
		recipe, err := uc.recipeRepo.GetRecipe(ctx, item.MenuItemID)
		if err != nil {
			// No recipe defined - skip
			uc.logger.Debug("no recipe for menu item",
				zap.String("menu_item_id", item.MenuItemID.String()),
			)
			continue
		}

		// Add base recipe ingredients
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}

		// Add option adjustments
		for _, opt := range item.Options {
			optIngs, err := uc.recipeRepo.GetOptionIngredients(ctx, opt.OptionID)
			if err != nil {
				continue
			}

			for _, optIng := range optIngs {
				deductions[optIng.IngredientID] += optIng.PortionsAdjustment * item.Quantity
			}
		}
	}

	return deductions, nil
}

// UpdateMenuAvailabilityAfterOrder updates menu item availability after stock changes.
func (uc *OrderStockUseCase) UpdateMenuAvailabilityAfterOrder(
	ctx context.Context,
	tx *sqlx.Tx,
	restaurantID uuid.UUID,
) error {
	// Get menu items that might be affected
	menuItems, err := uc.recipeRepo.GetMenuItemsNeedingUpdate(ctx, restaurantID)
	if err != nil {
		uc.logger.Warn("failed to get menu items needing update", zap.Error(err))
		return nil // Non-critical, don't fail the order
	}

	recipeRepoTx := uc.recipeRepo
	if txRepo, ok := uc.recipeRepo.(interface {
		WithTx(*sqlx.Tx) domain.RecipeRepository
	}); ok {
		recipeRepoTx = txRepo.WithTx(tx)
	}

	for _, menuItemID := range menuItems {
		canMake, err := recipeRepoTx.CalculateCanMake(ctx, menuItemID)
		if err != nil {
			continue
		}

		isAvailable := canMake.CanMake > 0 || canMake.IsUnlimited
		reason := domain.UnavailabilityReason("")
		if !isAvailable {
			reason = domain.UnavailableOutOfStock
		}

		_ = recipeRepoTx.UpdateMenuItemAvailability(ctx, menuItemID, isAvailable, reason) //nolint:errcheck // best-effort availability update
	}

	return nil
}

// CreateOrderWithStock creates an order and deducts stock in a single atomic transaction.
// If stock deduction fails, the order is never persisted.
func (uc *OrderStockUseCase) CreateOrderWithStock(
	ctx context.Context,
	order *domain.Order,
	performedBy *uuid.UUID,
) error {
	uc.logger.Info("creating order with atomic stock deduction",
		zap.String("restaurant_id", order.RestaurantID.String()),
		zap.Int("item_count", len(order.Items)),
	)

	return uc.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		// Step 1: Insert order within transaction
		if err := uc.pgOrderRepo.CreateTx(ctx, tx, order); err != nil {
			return err
		}

		// Step 2: Deduct stock within the same transaction
		if err := uc.DeductStockForOrder(ctx, tx, order, performedBy); err != nil {
			return err
		}

		// Step 3: Update menu availability (non-critical)
		if err := uc.UpdateMenuAvailabilityAfterOrder(ctx, tx, order.RestaurantID); err != nil {
			uc.logger.Warn("failed to update menu availability", zap.Error(err))
		}

		return nil
	})
}

// CancelOrderWithStockRestore cancels an order and restores stock atomically.
func (uc *OrderStockUseCase) CancelOrderWithStockRestore(
	ctx context.Context,
	order *domain.Order,
	performedBy *uuid.UUID,
) error {
	uc.logger.Info("canceling order with stock restoration",
		zap.String("order_id", order.ID.String()),
	)

	return uc.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		// Restore stock
		if err := uc.RestoreStockForCancelledOrder(ctx, tx, order, performedBy); err != nil {
			return err
		}

		// Update menu availability (items may become available again)
		if err := uc.UpdateMenuAvailabilityAfterOrder(ctx, tx, order.RestaurantID); err != nil {
			uc.logger.Warn("failed to update menu availability", zap.Error(err))
		}

		return nil
	})
}

// GetStockImpactForOrder returns the stock impact (deductions) that would occur for an order.
// Useful for previewing stock changes before order confirmation.
func (uc *OrderStockUseCase) GetStockImpactForOrder(
	ctx context.Context,
	items []OrderItemStockInput,
) (map[uuid.UUID]int, error) {
	// Build a temporary order structure for calculation
	orderItems := make([]domain.OrderItem, len(items))
	for i, item := range items {
		opts := make([]domain.OrderItemOption, len(item.OptionIDs))
		for j, optID := range item.OptionIDs {
			opts[j] = domain.OrderItemOption{OptionID: optID}
		}
		orderItems[i] = domain.OrderItem{
			MenuItemID: item.MenuItemID,
			VariantID:  item.VariantID,
			Quantity:   item.Quantity,
			Options:    opts,
		}
	}

	order := &domain.Order{Items: orderItems}
	return uc.calculateDeductionsForOrder(ctx, order)
}
