package usecase

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// Common error messages
const (
	errMsgValidationFailed    = "validation failed: %w"
	logMsgFailedStockMovement = "Failed to log stock movement"
	errMsgIngredientNotBelong = "ingredient does not belong to this restaurant"
	errMsgSupplyNotBelong     = "supply does not belong to this restaurant"
	errMsgInsufficientStock   = "insufficient stock"
	errMsgPositivePortions    = "portions must be positive"
	errMsgPositiveBoxes       = "boxes must be positive"
)

// ============================================================================
// Ingredient Use Case
// ============================================================================

// IngredientUseCase handles ingredient business logic.
type IngredientUseCase struct {
	ingredientRepo domain.IngredientRepository
	movementRepo   domain.StockMovementRepository
	logger         *zap.Logger
	notifUC        *NotificationUseCase // Optional: for notification integration
}

// NewIngredientUseCase creates a new IngredientUseCase.
func NewIngredientUseCase(
	ingredientRepo domain.IngredientRepository,
	movementRepo domain.StockMovementRepository,
	logger *zap.Logger,
) *IngredientUseCase {
	return &IngredientUseCase{
		ingredientRepo: ingredientRepo,
		movementRepo:   movementRepo,
		logger:         logger,
	}
}

// WithNotifications adds notification integration to the ingredient use case.
func (uc *IngredientUseCase) WithNotifications(notifUC *NotificationUseCase) *IngredientUseCase {
	uc.notifUC = notifUC
	return uc
}

// checkAndNotifyStockLevel checks if an ingredient's stock is low or critical and creates a notification.
func (uc *IngredientUseCase) checkAndNotifyStockLevel(ctx context.Context, ingredient *domain.Ingredient) {
	if uc.notifUC == nil {
		return
	}

	// Skip alert when stock is healthy (above manual threshold AND above 30% of max)
	aboveManual := ingredient.MinimumAlertPortions <= 0 || ingredient.CurrentPortions > ingredient.MinimumAlertPortions
	abovePercent := ingredient.MaxPortions <= 0 || ingredient.StockPercent() > 30
	if aboveManual && abovePercent {
		return
	}

	// Deduplicate: check for recent unread notification for the same ingredient
	notifType := domain.NotificationTypeStockLow
	severity := domain.NotificationSeverityWarning
	title := "Low Stock Alert"

	if ingredient.CurrentPortions == 0 {
		notifType = domain.NotificationTypeStockCritical
		severity = domain.NotificationSeverityCritical
		title = "Out of Stock"
	}

	exists, err := uc.notifUC.notifRepo.HasRecentUnread(ctx, ingredient.RestaurantID, notifType, ingredient.ID)
	if err != nil {
		uc.logger.Warn("failed to check for recent stock notification", zap.Error(err))
		return
	}
	if exists {
		return
	}

	refType := "ingredient"
	go func() {
		_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{ //nolint:errcheck // fire-and-forget notification
			RestaurantID:  ingredient.RestaurantID,
			Type:          notifType,
			Title:         title,
			Message:       fmt.Sprintf("%s: %d portions remaining (%.0f%% of max)", ingredient.Name, ingredient.CurrentPortions, ingredient.StockPercent()),
			Severity:      severity,
			TargetRoles:   []string{"MANAGER", "OWNER"},
			ReferenceType: &refType,
			ReferenceID:   &ingredient.ID,
			Metadata: map[string]interface{}{
				"ingredientName":  ingredient.Name,
				"currentPortions": ingredient.CurrentPortions,
				"minimumPortions": ingredient.MinimumAlertPortions,
			},
		})
	}()
}

// CreateIngredientInput defines input for creating an ingredient.
type CreateIngredientInput struct {
	RestaurantID         uuid.UUID
	Name                 string
	Category             domain.IngredientCategory
	PurchaseUnit         domain.PurchaseUnit
	PortionsPerUnit      int
	CurrentPortions      int
	MinimumAlertPortions int
	CostPerUnit          float64
}

// Create creates a new ingredient.
func (uc *IngredientUseCase) Create(ctx context.Context, input CreateIngredientInput) (*domain.Ingredient, error) {
	// Check for duplicate name
	existing, err := uc.ingredientRepo.GetByName(ctx, input.RestaurantID, input.Name)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing ingredient: %w", err)
	}
	if existing != nil {
		return nil, errors.New("ingredient with this name already exists")
	}

	ingredient := &domain.Ingredient{
		ID:                   uuid.New(),
		RestaurantID:         input.RestaurantID,
		Name:                 input.Name,
		Category:             input.Category,
		PurchaseUnit:         input.PurchaseUnit,
		PortionsPerUnit:      input.PortionsPerUnit,
		CurrentPortions:      input.CurrentPortions,
		MinimumAlertPortions: input.MinimumAlertPortions,
		MaxPortions:          input.CurrentPortions, // seed max from initial stock
		CostPerUnit:          input.CostPerUnit,
		IsActive:             true,
	}

	if err := ingredient.Validate(); err != nil {
		return nil, fmt.Errorf(errMsgValidationFailed, err)
	}

	if err := uc.ingredientRepo.Create(ctx, ingredient); err != nil {
		return nil, fmt.Errorf("failed to create ingredient: %w", err)
	}

	// Log initial stock if any
	if input.CurrentPortions > 0 {
		movement := &domain.StockMovement{
			ID:               uuid.New(),
			RestaurantID:     input.RestaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAdd,
			QuantityPortions: &input.CurrentPortions,
			Reason:           domain.ReasonInitial,
			Notes:            "Initial stock on creation",
			CreatedAt:        time.Now(),
		}
		if err := uc.movementRepo.Create(ctx, movement); err != nil {
			uc.logger.Warn("Failed to log initial stock movement", zap.Error(err))
		}
	}

	uc.logger.Info("Ingredient created",
		zap.String("id", ingredient.ID.String()),
		zap.String("name", ingredient.Name),
	)

	return ingredient, nil
}

// GetByID retrieves an ingredient by ID.
func (uc *IngredientUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
	ingredient, err := uc.ingredientRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return ingredient, nil
}

// List retrieves ingredients with optional filters.
func (uc *IngredientUseCase) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.IngredientFilters) ([]*domain.Ingredient, error) {
	return uc.ingredientRepo.List(ctx, restaurantID, filters)
}

// UpdateIngredientInput defines input for updating an ingredient.
type UpdateIngredientInput struct {
	Name                 *string
	Category             *domain.IngredientCategory
	PurchaseUnit         *domain.PurchaseUnit
	PortionsPerUnit      *int
	MinimumAlertPortions *int
	CostPerUnit          *float64
	IsActive             *bool
}

// Update updates an ingredient.
func (uc *IngredientUseCase) Update(ctx context.Context, id uuid.UUID, input UpdateIngredientInput) (*domain.Ingredient, error) {
	ingredient, err := uc.ingredientRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// Apply updates
	if input.Name != nil {
		// Check for duplicate name
		existing, err := uc.ingredientRepo.GetByName(ctx, ingredient.RestaurantID, *input.Name)
		if err != nil {
			return nil, fmt.Errorf("failed to check existing ingredient: %w", err)
		}
		if existing != nil && existing.ID != id {
			return nil, errors.New("ingredient with this name already exists")
		}
		ingredient.Name = *input.Name
	}
	if input.Category != nil {
		ingredient.Category = *input.Category
	}
	if input.PurchaseUnit != nil {
		ingredient.PurchaseUnit = *input.PurchaseUnit
	}
	if input.PortionsPerUnit != nil {
		ingredient.PortionsPerUnit = *input.PortionsPerUnit
	}
	if input.MinimumAlertPortions != nil {
		ingredient.MinimumAlertPortions = *input.MinimumAlertPortions
	}
	if input.CostPerUnit != nil {
		ingredient.CostPerUnit = *input.CostPerUnit
	}
	if input.IsActive != nil {
		ingredient.IsActive = *input.IsActive
	}

	if err := ingredient.Validate(); err != nil {
		return nil, fmt.Errorf(errMsgValidationFailed, err)
	}

	if err := uc.ingredientRepo.Update(ctx, ingredient); err != nil {
		return nil, err
	}

	uc.logger.Info("Ingredient updated",
		zap.String("id", ingredient.ID.String()),
	)

	return ingredient, nil
}

// Delete deletes an ingredient.
func (uc *IngredientUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	if err := uc.ingredientRepo.Delete(ctx, id); err != nil {
		return err
	}

	uc.logger.Info("Ingredient deleted", zap.String("id", id.String()))
	return nil
}

// AddStockInput defines input for adding stock.
type AddStockInput struct {
	IngredientID uuid.UUID
	RestaurantID uuid.UUID
	Units        int
	Portions     int
	Reason       domain.MovementReason
	Cost         *float64
	Notes        string
	PerformedBy  *uuid.UUID
}

// AddStock adds stock to an ingredient.
func (uc *IngredientUseCase) AddStock(ctx context.Context, input AddStockInput) (*domain.Ingredient, error) {
	ingredient, err := uc.ingredientRepo.GetByID(ctx, input.IngredientID)
	if err != nil {
		return nil, err
	}

	if ingredient.RestaurantID != input.RestaurantID {
		return nil, errors.New(errMsgIngredientNotBelong)
	}

	// Calculate total portions to add
	totalPortions := input.Portions + (input.Units * ingredient.PortionsPerUnit)
	if totalPortions <= 0 {
		return nil, errors.New("must add at least some stock")
	}

	// Update stock
	if err := uc.ingredientRepo.UpdateStock(ctx, input.IngredientID, totalPortions); err != nil {
		return nil, err
	}

	// Track max_portions so percentage-based alerts work correctly
	newTotal := ingredient.CurrentPortions + totalPortions
	if newTotal > ingredient.MaxPortions {
		_ = uc.ingredientRepo.UpdateMaxPortions(ctx, input.IngredientID, newTotal)
	}

	// Log movement
	units := input.Units
	portions := totalPortions
	movement := &domain.StockMovement{
		ID:               uuid.New(),
		RestaurantID:     input.RestaurantID,
		ItemType:         domain.ItemTypeIngredient,
		ItemID:           input.IngredientID,
		MovementType:     domain.MovementTypeAdd,
		QuantityUnits:    &units,
		QuantityPortions: &portions,
		Reason:           input.Reason,
		Notes:            input.Notes,
		Cost:             input.Cost,
		PerformedBy:      input.PerformedBy,
		CreatedAt:        time.Now(),
	}

	if err := uc.movementRepo.Create(ctx, movement); err != nil {
		uc.logger.Warn(logMsgFailedStockMovement, zap.Error(err))
	}

	// Return updated ingredient
	return uc.ingredientRepo.GetByID(ctx, input.IngredientID)
}

// ReduceStockInput defines input for reducing stock.
type ReduceStockInput struct {
	IngredientID uuid.UUID
	RestaurantID uuid.UUID
	Portions     int
	Reason       domain.MovementReason
	Notes        string
	PerformedBy  *uuid.UUID
}

// ReduceStock reduces stock from an ingredient.
func (uc *IngredientUseCase) ReduceStock(ctx context.Context, input ReduceStockInput) (*domain.Ingredient, error) {
	ingredient, err := uc.ingredientRepo.GetByID(ctx, input.IngredientID)
	if err != nil {
		return nil, err
	}

	if ingredient.RestaurantID != input.RestaurantID {
		return nil, errors.New(errMsgIngredientNotBelong)
	}

	if input.Portions <= 0 {
		return nil, errors.New(errMsgPositivePortions)
	}

	if !ingredient.CanDeduct(input.Portions) {
		return nil, errors.New(errMsgInsufficientStock)
	}

	// Update stock (negative delta)
	if stockErr := uc.ingredientRepo.UpdateStock(ctx, input.IngredientID, -input.Portions); stockErr != nil {
		return nil, stockErr
	}

	// Log movement
	portions := input.Portions
	movement := &domain.StockMovement{
		ID:               uuid.New(),
		RestaurantID:     input.RestaurantID,
		ItemType:         domain.ItemTypeIngredient,
		ItemID:           input.IngredientID,
		MovementType:     domain.MovementTypeReduce,
		QuantityPortions: &portions,
		Reason:           input.Reason,
		Notes:            input.Notes,
		PerformedBy:      input.PerformedBy,
		CreatedAt:        time.Now(),
	}

	if logErr := uc.movementRepo.Create(ctx, movement); logErr != nil {
		uc.logger.Warn(logMsgFailedStockMovement, zap.Error(logErr))
	}

	// Check stock level and notify if low
	updated, err := uc.ingredientRepo.GetByID(ctx, input.IngredientID)
	if err != nil {
		return nil, err
	}
	uc.checkAndNotifyStockLevel(ctx, updated)

	return updated, nil
}

// DeductForOrderInput defines input for auto-deducting stock for an order.
type DeductForOrderInput struct {
	RestaurantID uuid.UUID
	OrderID      uuid.UUID
	Deductions   []IngredientDeduction
	PerformedBy  *uuid.UUID
}

// IngredientDeduction represents a single deduction.
type IngredientDeduction struct {
	IngredientID uuid.UUID
	Portions     int
}

// DeductForOrder auto-deducts ingredients for an order.
func (uc *IngredientUseCase) DeductForOrder(ctx context.Context, input DeductForOrderInput) error {
	for _, deduction := range input.Deductions {
		ingredient, err := uc.ingredientRepo.GetByID(ctx, deduction.IngredientID)
		if err != nil {
			return fmt.Errorf("ingredient %s not found: %w", deduction.IngredientID.String(), err)
		}

		if ingredient.RestaurantID != input.RestaurantID {
			return fmt.Errorf("ingredient %s does not belong to this restaurant", deduction.IngredientID.String())
		}

		if !ingredient.CanDeduct(deduction.Portions) {
			uc.logger.Warn("Insufficient stock for auto-deduct",
				zap.String("ingredient", ingredient.Name),
				zap.Int("required", deduction.Portions),
				zap.Int("available", ingredient.CurrentPortions),
			)
			// Continue anyway for now - this is a warning, not an error
		}

		// Update stock
		actualDeduction := deduction.Portions
		if actualDeduction > ingredient.CurrentPortions {
			actualDeduction = ingredient.CurrentPortions
		}

		if actualDeduction > 0 {
			if err := uc.ingredientRepo.UpdateStock(ctx, deduction.IngredientID, -actualDeduction); err != nil {
				return fmt.Errorf("failed to deduct from %s: %w", ingredient.Name, err)
			}

			// Log movement
			orderRef := "ORDER"
			movement := &domain.StockMovement{
				ID:               uuid.New(),
				RestaurantID:     input.RestaurantID,
				ItemType:         domain.ItemTypeIngredient,
				ItemID:           deduction.IngredientID,
				MovementType:     domain.MovementTypeAutoDeduct,
				QuantityPortions: &actualDeduction,
				Reason:           domain.ReasonOrder,
				ReferenceType:    &orderRef,
				ReferenceID:      &input.OrderID,
				PerformedBy:      input.PerformedBy,
				CreatedAt:        time.Now(),
			}

			if err := uc.movementRepo.Create(ctx, movement); err != nil {
				uc.logger.Warn("Failed to log auto-deduct movement", zap.Error(err))
			}
		}
	}

	return nil
}

// RestoreForCancelledOrder restores stock when an order is canceled.
func (uc *IngredientUseCase) RestoreForCancelledOrder(ctx context.Context, input DeductForOrderInput) error {
	for _, deduction := range input.Deductions {
		// Update stock (positive delta to restore)
		if err := uc.ingredientRepo.UpdateStock(ctx, deduction.IngredientID, deduction.Portions); err != nil {
			uc.logger.Warn("Failed to restore stock",
				zap.String("ingredient", deduction.IngredientID.String()),
				zap.Error(err),
			)
			continue
		}

		// Log movement
		orderRef := "ORDER"
		portions := deduction.Portions
		movement := &domain.StockMovement{
			ID:               uuid.New(),
			RestaurantID:     input.RestaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           deduction.IngredientID,
			MovementType:     domain.MovementTypeRestore,
			QuantityPortions: &portions,
			Reason:           domain.ReasonOrderCancelled,
			ReferenceType:    &orderRef,
			ReferenceID:      &input.OrderID,
			PerformedBy:      input.PerformedBy,
			CreatedAt:        time.Now(),
		}

		if err := uc.movementRepo.Create(ctx, movement); err != nil {
			uc.logger.Warn("Failed to log restore movement", zap.Error(err))
		}
	}

	return nil
}

// CheckAvailability checks if all ingredients are available for an order.
func (uc *IngredientUseCase) CheckAvailability(ctx context.Context, restaurantID uuid.UUID, deductions []IngredientDeduction) (bool, []string) { //nolint:revive,gocritic
	var unavailable []string

	for _, deduction := range deductions {
		ingredient, err := uc.ingredientRepo.GetByID(ctx, deduction.IngredientID)
		if err != nil {
			unavailable = append(unavailable, fmt.Sprintf("Unknown ingredient: %s", deduction.IngredientID.String()))
			continue
		}

		if !ingredient.CanDeduct(deduction.Portions) {
			unavailable = append(unavailable, fmt.Sprintf("%s (need %d, have %d)",
				ingredient.Name, deduction.Portions, ingredient.CurrentPortions))
		}
	}

	return len(unavailable) == 0, unavailable
}

// GetLowStock retrieves all low stock ingredients.
func (uc *IngredientUseCase) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	return uc.ingredientRepo.GetLowStock(ctx, restaurantID)
}

// GetOutOfStock retrieves all out of stock ingredients.
func (uc *IngredientUseCase) GetOutOfStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	return uc.ingredientRepo.GetOutOfStock(ctx, restaurantID)
}

// StockAlerts contains categorized stock alerts.
type StockAlerts struct {
	// Critical contains items that are completely out of stock.
	Critical []*domain.Ingredient `json:"critical"`
	// Low contains items that are below their minimum threshold but not empty.
	Low []*domain.Ingredient `json:"low"`
}

// GetAlerts retrieves all stock alerts for ingredients in a restaurant.
func (uc *IngredientUseCase) GetAlerts(ctx context.Context, restaurantID uuid.UUID) (*StockAlerts, error) {
	lowStock, err := uc.ingredientRepo.GetLowStock(ctx, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get low stock: %w", err)
	}

	outOfStock, err := uc.ingredientRepo.GetOutOfStock(ctx, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get out of stock: %w", err)
	}

	return &StockAlerts{
		Critical: outOfStock,
		Low:      lowStock,
	}, nil
}

// ============================================================================
// Supply Use Case
// ============================================================================

// SupplyUseCase handles supply business logic.
type SupplyUseCase struct {
	supplyRepo   domain.SupplyRepository
	movementRepo domain.StockMovementRepository
	logger       *zap.Logger
}

// NewSupplyUseCase creates a new SupplyUseCase.
func NewSupplyUseCase(
	supplyRepo domain.SupplyRepository,
	movementRepo domain.StockMovementRepository,
	logger *zap.Logger,
) *SupplyUseCase {
	return &SupplyUseCase{
		supplyRepo:   supplyRepo,
		movementRepo: movementRepo,
		logger:       logger,
	}
}

// CreateSupplyInput defines input for creating a supply.
type CreateSupplyInput struct {
	RestaurantID      uuid.UUID
	Name              string
	Category          domain.SupplyCategory
	Unit              string
	ItemsPerUnit      *int
	CurrentBoxes      int
	MinimumAlertBoxes int
	CostPerUnit       float64
}

// Create creates a new supply.
func (uc *SupplyUseCase) Create(ctx context.Context, input CreateSupplyInput) (*domain.Supply, error) {
	// Check for duplicate name
	existing, err := uc.supplyRepo.GetByName(ctx, input.RestaurantID, input.Name)
	if err != nil {
		return nil, fmt.Errorf("failed to check existing supply: %w", err)
	}
	if existing != nil {
		return nil, errors.New("supply with this name already exists")
	}

	supply := &domain.Supply{
		ID:                uuid.New(),
		RestaurantID:      input.RestaurantID,
		Name:              input.Name,
		Category:          input.Category,
		Unit:              input.Unit,
		ItemsPerUnit:      input.ItemsPerUnit,
		CurrentBoxes:      input.CurrentBoxes,
		MinimumAlertBoxes: input.MinimumAlertBoxes,
		CostPerUnit:       input.CostPerUnit,
		IsActive:          true,
	}

	if err := supply.Validate(); err != nil {
		return nil, fmt.Errorf(errMsgValidationFailed, err)
	}

	if err := uc.supplyRepo.Create(ctx, supply); err != nil {
		return nil, fmt.Errorf("failed to create supply: %w", err)
	}

	// Log initial stock if any
	if input.CurrentBoxes > 0 {
		movement := &domain.StockMovement{
			ID:            uuid.New(),
			RestaurantID:  input.RestaurantID,
			ItemType:      domain.ItemTypeSupply,
			ItemID:        supply.ID,
			MovementType:  domain.MovementTypeAdd,
			QuantityBoxes: &input.CurrentBoxes,
			Reason:        domain.ReasonInitial,
			Notes:         "Initial stock on creation",
			CreatedAt:     time.Now(),
		}
		if err := uc.movementRepo.Create(ctx, movement); err != nil {
			uc.logger.Warn("Failed to log initial stock movement", zap.Error(err))
		}
	}

	uc.logger.Info("Supply created",
		zap.String("id", supply.ID.String()),
		zap.String("name", supply.Name),
	)

	return supply, nil
}

// GetByID retrieves a supply by ID.
func (uc *SupplyUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Supply, error) {
	return uc.supplyRepo.GetByID(ctx, id)
}

// List retrieves supplies with optional filters.
func (uc *SupplyUseCase) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.SupplyFilters) ([]*domain.Supply, error) {
	return uc.supplyRepo.List(ctx, restaurantID, filters)
}

// UpdateSupplyInput defines input for updating a supply.
type UpdateSupplyInput struct {
	Name              *string
	Category          *domain.SupplyCategory
	Unit              *string
	ItemsPerUnit      *int
	MinimumAlertBoxes *int
	CostPerUnit       *float64
	IsActive          *bool
}

// Update updates a supply.
func (uc *SupplyUseCase) Update(ctx context.Context, id uuid.UUID, input UpdateSupplyInput) (*domain.Supply, error) {
	supply, err := uc.supplyRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// Apply updates
	if input.Name != nil {
		existing, err := uc.supplyRepo.GetByName(ctx, supply.RestaurantID, *input.Name)
		if err != nil {
			return nil, fmt.Errorf("failed to check existing supply: %w", err)
		}
		if existing != nil && existing.ID != id {
			return nil, errors.New("supply with this name already exists")
		}
		supply.Name = *input.Name
	}
	if input.Category != nil {
		supply.Category = *input.Category
	}
	if input.Unit != nil {
		supply.Unit = *input.Unit
	}
	if input.ItemsPerUnit != nil {
		supply.ItemsPerUnit = input.ItemsPerUnit
	}
	if input.MinimumAlertBoxes != nil {
		supply.MinimumAlertBoxes = *input.MinimumAlertBoxes
	}
	if input.CostPerUnit != nil {
		supply.CostPerUnit = *input.CostPerUnit
	}
	if input.IsActive != nil {
		supply.IsActive = *input.IsActive
	}

	if err := supply.Validate(); err != nil {
		return nil, fmt.Errorf(errMsgValidationFailed, err)
	}

	if err := uc.supplyRepo.Update(ctx, supply); err != nil {
		return nil, err
	}

	uc.logger.Info("Supply updated", zap.String("id", supply.ID.String()))

	return supply, nil
}

// Delete deletes a supply.
func (uc *SupplyUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	if err := uc.supplyRepo.Delete(ctx, id); err != nil {
		return err
	}

	uc.logger.Info("Supply deleted", zap.String("id", id.String()))
	return nil
}

// AddSupplyStockInput defines input for adding supply stock.
type AddSupplyStockInput struct {
	SupplyID     uuid.UUID
	RestaurantID uuid.UUID
	Boxes        int
	Reason       domain.MovementReason
	Cost         *float64
	Notes        string
	PerformedBy  *uuid.UUID
}

// AddStock adds stock to a supply.
func (uc *SupplyUseCase) AddStock(ctx context.Context, input AddSupplyStockInput) (*domain.Supply, error) {
	supply, err := uc.supplyRepo.GetByID(ctx, input.SupplyID)
	if err != nil {
		return nil, err
	}

	if supply.RestaurantID != input.RestaurantID {
		return nil, errors.New(errMsgSupplyNotBelong)
	}

	if input.Boxes <= 0 {
		return nil, errors.New(errMsgPositiveBoxes)
	}

	// Update stock
	if err := uc.supplyRepo.UpdateStock(ctx, input.SupplyID, input.Boxes); err != nil {
		return nil, err
	}

	// Log movement
	boxes := input.Boxes
	movement := &domain.StockMovement{
		ID:            uuid.New(),
		RestaurantID:  input.RestaurantID,
		ItemType:      domain.ItemTypeSupply,
		ItemID:        input.SupplyID,
		MovementType:  domain.MovementTypeAdd,
		QuantityBoxes: &boxes,
		Reason:        input.Reason,
		Notes:         input.Notes,
		Cost:          input.Cost,
		PerformedBy:   input.PerformedBy,
		CreatedAt:     time.Now(),
	}

	if err := uc.movementRepo.Create(ctx, movement); err != nil {
		uc.logger.Warn(logMsgFailedStockMovement, zap.Error(err))
	}

	return uc.supplyRepo.GetByID(ctx, input.SupplyID)
}

// ReduceSupplyStockInput defines input for reducing supply stock.
type ReduceSupplyStockInput struct {
	SupplyID     uuid.UUID
	RestaurantID uuid.UUID
	Boxes        int
	Reason       domain.MovementReason
	Notes        string
	PerformedBy  *uuid.UUID
}

// ReduceStock reduces stock from a supply.
func (uc *SupplyUseCase) ReduceStock(ctx context.Context, input ReduceSupplyStockInput) (*domain.Supply, error) {
	supply, err := uc.supplyRepo.GetByID(ctx, input.SupplyID)
	if err != nil {
		return nil, err
	}

	if supply.RestaurantID != input.RestaurantID {
		return nil, errors.New(errMsgSupplyNotBelong)
	}

	if input.Boxes <= 0 {
		return nil, errors.New(errMsgPositiveBoxes)
	}

	if !supply.CanDeduct(input.Boxes) {
		return nil, errors.New(errMsgInsufficientStock)
	}

	// Update stock (negative delta)
	if err := uc.supplyRepo.UpdateStock(ctx, input.SupplyID, -input.Boxes); err != nil {
		return nil, err
	}

	// Log movement
	boxes := input.Boxes
	movement := &domain.StockMovement{
		ID:            uuid.New(),
		RestaurantID:  input.RestaurantID,
		ItemType:      domain.ItemTypeSupply,
		ItemID:        input.SupplyID,
		MovementType:  domain.MovementTypeReduce,
		QuantityBoxes: &boxes,
		Reason:        input.Reason,
		Notes:         input.Notes,
		PerformedBy:   input.PerformedBy,
		CreatedAt:     time.Now(),
	}

	if err := uc.movementRepo.Create(ctx, movement); err != nil {
		uc.logger.Warn(logMsgFailedStockMovement, zap.Error(err))
	}

	return uc.supplyRepo.GetByID(ctx, input.SupplyID)
}

// GetLowStock retrieves all low stock supplies.
func (uc *SupplyUseCase) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Supply, error) {
	return uc.supplyRepo.GetLowStock(ctx, restaurantID)
}

// ============================================================================
// Stock Movement Use Case
// ============================================================================

// StockMovementUseCase handles stock movement business logic.
type StockMovementUseCase struct {
	movementRepo domain.StockMovementRepository
	logger       *zap.Logger
}

// NewStockMovementUseCase creates a new StockMovementUseCase.
func NewStockMovementUseCase(
	movementRepo domain.StockMovementRepository,
	logger *zap.Logger,
) *StockMovementUseCase {
	return &StockMovementUseCase{
		movementRepo: movementRepo,
		logger:       logger,
	}
}

// List retrieves stock movements with filters.
func (uc *StockMovementUseCase) List(ctx context.Context, filters *domain.MovementFilters) ([]*domain.StockMovement, *domain.Pagination, error) {
	return uc.movementRepo.List(ctx, filters)
}

// GetByItem retrieves stock movements for a specific item.
func (uc *StockMovementUseCase) GetByItem(ctx context.Context, itemType domain.ItemType, itemID uuid.UUID, limit int) ([]*domain.StockMovement, error) {
	return uc.movementRepo.GetByItem(ctx, itemType, itemID, limit)
}

// ============================================================================
// Inventory Alerts
// ============================================================================

// InventoryAlert represents a stock alert.
type InventoryAlert struct {
	Type         string      `json:"type"` // "LOW_STOCK" or "OUT_OF_STOCK"
	ItemType     string      `json:"itemType"`
	ItemID       uuid.UUID   `json:"itemId"`
	ItemName     string      `json:"itemName"`
	CurrentStock int         `json:"currentStock"`
	MinimumStock int         `json:"minimumStock"`
	Unit         string      `json:"unit"`
	Details      interface{} `json:"details,omitempty"`
}

// InventoryAlertUseCase handles inventory alert logic.
type InventoryAlertUseCase struct {
	ingredientRepo domain.IngredientRepository
	supplyRepo     domain.SupplyRepository
	logger         *zap.Logger
}

// NewInventoryAlertUseCase creates a new InventoryAlertUseCase.
func NewInventoryAlertUseCase(
	ingredientRepo domain.IngredientRepository,
	supplyRepo domain.SupplyRepository,
	logger *zap.Logger,
) *InventoryAlertUseCase {
	return &InventoryAlertUseCase{
		ingredientRepo: ingredientRepo,
		supplyRepo:     supplyRepo,
		logger:         logger,
	}
}

// GetAllAlerts retrieves all inventory alerts for a restaurant.
func (uc *InventoryAlertUseCase) GetAllAlerts(ctx context.Context, restaurantID uuid.UUID) ([]InventoryAlert, error) {
	var alerts []InventoryAlert

	// Get low stock ingredients
	lowStockIngredients, err := uc.ingredientRepo.GetLowStock(ctx, restaurantID)
	if err != nil {
		uc.logger.Warn("Failed to get low stock ingredients", zap.Error(err))
	} else {
		for _, ing := range lowStockIngredients {
			alerts = append(alerts, InventoryAlert{
				Type:         "LOW_STOCK",
				ItemType:     "INGREDIENT",
				ItemID:       ing.ID,
				ItemName:     ing.Name,
				CurrentStock: ing.CurrentPortions,
				MinimumStock: ing.MinimumAlertPortions,
				Unit:         "portions",
			})
		}
	}

	// Get out of stock ingredients
	outOfStockIngredients, err := uc.ingredientRepo.GetOutOfStock(ctx, restaurantID)
	if err != nil {
		uc.logger.Warn("Failed to get out of stock ingredients", zap.Error(err))
	} else {
		for _, ing := range outOfStockIngredients {
			alerts = append(alerts, InventoryAlert{
				Type:         "OUT_OF_STOCK",
				ItemType:     "INGREDIENT",
				ItemID:       ing.ID,
				ItemName:     ing.Name,
				CurrentStock: 0,
				MinimumStock: ing.MinimumAlertPortions,
				Unit:         "portions",
			})
		}
	}

	// Get low stock supplies
	lowStockSupplies, err := uc.supplyRepo.GetLowStock(ctx, restaurantID)
	if err != nil {
		uc.logger.Warn("Failed to get low stock supplies", zap.Error(err))
	} else {
		for _, sup := range lowStockSupplies {
			alertType := "LOW_STOCK"
			if sup.IsOutOfStock() {
				alertType = "OUT_OF_STOCK"
			}
			alerts = append(alerts, InventoryAlert{
				Type:         alertType,
				ItemType:     "SUPPLY",
				ItemID:       sup.ID,
				ItemName:     sup.Name,
				CurrentStock: sup.CurrentBoxes,
				MinimumStock: sup.MinimumAlertBoxes,
				Unit:         sup.Unit,
			})
		}
	}

	return alerts, nil
}
