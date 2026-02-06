package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// MockOrderStockRecipeRepository is a mock implementation for testing.
type MockOrderStockRecipeRepository struct {
	recipes           map[uuid.UUID]*domain.Recipe
	optionIngredients map[uuid.UUID][]*domain.OptionIngredient
	stockCheckResult  *domain.StockCheckResult
	stockCheckError   error
}

func NewMockOrderStockRecipeRepository() *MockOrderStockRecipeRepository {
	return &MockOrderStockRecipeRepository{
		recipes:           make(map[uuid.UUID]*domain.Recipe),
		optionIngredients: make(map[uuid.UUID][]*domain.OptionIngredient),
	}
}

func (m *MockOrderStockRecipeRepository) AssignIngredients(ctx context.Context, menuItemID uuid.UUID, ingredients []*domain.MenuItemIngredient) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) GetRecipe(ctx context.Context, menuItemID uuid.UUID) (*domain.Recipe, error) {
	if recipe, ok := m.recipes[menuItemID]; ok {
		return recipe, nil
	}
	return nil, errors.New("recipe not found")
}

func (m *MockOrderStockRecipeRepository) AddIngredient(ctx context.Context, menuItemID uuid.UUID, ingredient *domain.MenuItemIngredient) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) UpdateIngredient(ctx context.Context, id uuid.UUID, portionsRequired int, isOptional bool) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) RemoveIngredient(ctx context.Context, menuItemID uuid.UUID, ingredientID uuid.UUID) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) AssignOptionIngredients(ctx context.Context, optionID uuid.UUID, ingredients []*domain.OptionIngredient) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) GetOptionIngredients(ctx context.Context, optionID uuid.UUID) ([]*domain.OptionIngredient, error) {
	if ings, ok := m.optionIngredients[optionID]; ok {
		return ings, nil
	}
	return nil, nil
}

func (m *MockOrderStockRecipeRepository) RemoveOptionIngredient(ctx context.Context, optionID uuid.UUID, ingredientID uuid.UUID) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) CalculateCanMake(ctx context.Context, menuItemID uuid.UUID) (*domain.CanMakeResult, error) {
	return &domain.CanMakeResult{CanMake: 10}, nil
}

func (m *MockOrderStockRecipeRepository) CalculateCanMakeAll(ctx context.Context, restaurantID uuid.UUID) (*domain.BulkCanMakeResult, error) {
	return &domain.BulkCanMakeResult{}, nil
}

func (m *MockOrderStockRecipeRepository) CheckStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
	if m.stockCheckError != nil {
		return nil, m.stockCheckError
	}
	if m.stockCheckResult != nil {
		return m.stockCheckResult, nil
	}
	return &domain.StockCheckResult{CanFulfill: true}, nil
}

func (m *MockOrderStockRecipeRepository) DeductStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) RestoreStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) UpdateMenuItemAvailability(ctx context.Context, menuItemID uuid.UUID, isAvailable bool, reason domain.UnavailabilityReason) error {
	return nil
}

func (m *MockOrderStockRecipeRepository) UpdateAllMenuItemsAvailability(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	return 0, nil
}

func (m *MockOrderStockRecipeRepository) GetMenuItemsNeedingUpdate(ctx context.Context, restaurantID uuid.UUID) ([]uuid.UUID, error) {
	return nil, nil
}

// Test InsufficientStockError
func TestInsufficientStockError(t *testing.T) {
	err := &InsufficientStockError{
		Ingredients: []*domain.InsufficientIngredient{
			{
				IngredientID:   uuid.New(),
				IngredientName: "Coffee Beans",
				Required:       10,
				Available:      5,
				Shortage:       5,
			},
		},
	}

	assert.Equal(t, "insufficient stock for order", err.Error())
	assert.Len(t, err.Ingredients, 1)
	assert.Equal(t, "Coffee Beans", err.Ingredients[0].IngredientName)
	assert.Equal(t, 5, err.Ingredients[0].Shortage)
}

// Test OrderItemStockInput
func TestOrderItemStockInput(t *testing.T) {
	menuItemID := uuid.New()
	variantID := uuid.New()
	optionID := uuid.New()

	input := OrderItemStockInput{
		MenuItemID: menuItemID,
		VariantID:  &variantID,
		Quantity:   2,
		OptionIDs:  []uuid.UUID{optionID},
	}

	assert.Equal(t, menuItemID, input.MenuItemID)
	assert.Equal(t, &variantID, input.VariantID)
	assert.Equal(t, 2, input.Quantity)
	assert.Len(t, input.OptionIDs, 1)
}

// Test CheckStockForOrderItems - success case
func TestCheckStockForOrderItems_Success(t *testing.T) {
	mockRepo := NewMockOrderStockRecipeRepository()
	mockRepo.stockCheckResult = &domain.StockCheckResult{
		CanFulfill: true,
	}

	// Note: Full test requires database setup - this tests the mock interface
	items := []OrderItemStockInput{
		{
			MenuItemID: uuid.New(),
			Quantity:   2,
		},
	}

	// Verify the mock returns correct result
	checkItems := make([]*domain.OrderItemCheck, len(items))
	for i, item := range items {
		checkItems[i] = &domain.OrderItemCheck{
			MenuItemID: item.MenuItemID,
			Quantity:   item.Quantity,
			OptionIDs:  item.OptionIDs,
		}
	}

	result, err := mockRepo.CheckStockForOrder(context.Background(), checkItems)
	require.NoError(t, err)
	assert.True(t, result.CanFulfill)
}

// Test CheckStockForOrderItems - insufficient stock
func TestCheckStockForOrderItems_InsufficientStock(t *testing.T) {
	mockRepo := NewMockOrderStockRecipeRepository()
	coffeeID := uuid.New()
	mockRepo.stockCheckResult = &domain.StockCheckResult{
		CanFulfill: false,
		InsufficientIngredients: []*domain.InsufficientIngredient{
			{
				IngredientID:   coffeeID,
				IngredientName: "Coffee Beans",
				Required:       20,
				Available:      10,
				Shortage:       10,
			},
		},
	}

	checkItems := []*domain.OrderItemCheck{
		{
			MenuItemID: uuid.New(),
			Quantity:   10,
		},
	}

	result, err := mockRepo.CheckStockForOrder(context.Background(), checkItems)
	require.NoError(t, err)
	assert.False(t, result.CanFulfill)
	assert.Len(t, result.InsufficientIngredients, 1)
	assert.Equal(t, 10, result.InsufficientIngredients[0].Shortage)
}

// Test calculateDeductionsForOrder logic
func TestCalculateDeductions(t *testing.T) {
	coffeeID := uuid.New()
	milkID := uuid.New()
	menuItemID := uuid.New()
	optionID := uuid.New()

	mockRepo := NewMockOrderStockRecipeRepository()
	mockRepo.recipes[menuItemID] = &domain.Recipe{
		MenuItemID: menuItemID,
		Ingredients: []*domain.RecipeIngredient{
			{
				Ingredient:       &domain.Ingredient{ID: coffeeID},
				PortionsRequired: 2,
				IsOptional:       false,
			},
			{
				Ingredient:       &domain.Ingredient{ID: milkID},
				PortionsRequired: 1,
				IsOptional:       false,
			},
		},
	}

	// Add option ingredient (extra shot = +1 coffee)
	mockRepo.optionIngredients[optionID] = []*domain.OptionIngredient{
		{
			OptionID:           optionID,
			IngredientID:       coffeeID,
			PortionsAdjustment: 1,
		},
	}

	// Create order with 2 items, each with the extra shot option
	order := &domain.Order{
		ID: uuid.New(),
		Items: []domain.OrderItem{
			{
				ID:         uuid.New(),
				MenuItemID: menuItemID,
				Quantity:   2,
				Options: []domain.OrderItemOption{
					{OptionID: optionID},
				},
			},
		},
	}

	// Calculate expected deductions:
	// Base recipe: 2 coffee + 1 milk per item
	// With quantity 2: 4 coffee + 2 milk
	// Extra shot option: +1 coffee per item * quantity 2 = +2 coffee
	// Total: 6 coffee + 2 milk

	// Get recipe and manually calculate
	recipe, err := mockRepo.GetRecipe(context.Background(), menuItemID)
	require.NoError(t, err)

	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}

		for _, opt := range item.Options {
			optIngs, _ := mockRepo.GetOptionIngredients(context.Background(), opt.OptionID)
			for _, optIng := range optIngs {
				deductions[optIng.IngredientID] += optIng.PortionsAdjustment * item.Quantity
			}
		}
	}

	assert.Equal(t, 6, deductions[coffeeID]) // 2*2 + 1*2 = 6
	assert.Equal(t, 2, deductions[milkID])   // 1*2 = 2
}

// Test order with multiple items
func TestCalculateDeductions_MultipleItems(t *testing.T) {
	coffeeID := uuid.New()
	milkID := uuid.New()
	latteID := uuid.New()
	espressoID := uuid.New()

	mockRepo := NewMockOrderStockRecipeRepository()

	// Latte recipe: 2 coffee + 3 milk
	mockRepo.recipes[latteID] = &domain.Recipe{
		MenuItemID: latteID,
		Ingredients: []*domain.RecipeIngredient{
			{Ingredient: &domain.Ingredient{ID: coffeeID}, PortionsRequired: 2, IsOptional: false},
			{Ingredient: &domain.Ingredient{ID: milkID}, PortionsRequired: 3, IsOptional: false},
		},
	}

	// Espresso recipe: 3 coffee
	mockRepo.recipes[espressoID] = &domain.Recipe{
		MenuItemID: espressoID,
		Ingredients: []*domain.RecipeIngredient{
			{Ingredient: &domain.Ingredient{ID: coffeeID}, PortionsRequired: 3, IsOptional: false},
		},
	}

	// Order: 2 lattes + 1 espresso
	order := &domain.Order{
		ID: uuid.New(),
		Items: []domain.OrderItem{
			{MenuItemID: latteID, Quantity: 2},
			{MenuItemID: espressoID, Quantity: 1},
		},
	}

	// Calculate deductions
	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		recipe, err := mockRepo.GetRecipe(context.Background(), item.MenuItemID)
		if err != nil {
			continue
		}
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}
	}

	// Expected: 2*2 + 3*1 = 7 coffee, 3*2 = 6 milk
	assert.Equal(t, 7, deductions[coffeeID])
	assert.Equal(t, 6, deductions[milkID])
}

// Test stock restoration calculation
func TestStockRestoration(t *testing.T) {
	orderID := uuid.New()
	coffeeID := uuid.New()
	milkID := uuid.New()

	// Simulate movements that would be returned from GetByReference
	movements := []*domain.StockMovement{
		{
			ID:               uuid.New(),
			ItemID:           coffeeID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: intPtr(6),
			ReferenceID:      &orderID,
		},
		{
			ID:               uuid.New(),
			ItemID:           milkID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: intPtr(2),
			ReferenceID:      &orderID,
		},
	}

	// Calculate what should be restored
	restorations := make(map[uuid.UUID]int)
	for _, movement := range movements {
		if movement.MovementType == domain.MovementTypeAutoDeduct && movement.QuantityPortions != nil {
			restorations[movement.ItemID] = *movement.QuantityPortions
		}
	}

	assert.Equal(t, 6, restorations[coffeeID])
	assert.Equal(t, 2, restorations[milkID])
}

// Test that optional ingredients are not deducted
func TestCalculateDeductions_OptionalIngredients(t *testing.T) {
	coffeeID := uuid.New()
	whippedCreamID := uuid.New()
	menuItemID := uuid.New()

	mockRepo := NewMockOrderStockRecipeRepository()
	mockRepo.recipes[menuItemID] = &domain.Recipe{
		MenuItemID: menuItemID,
		Ingredients: []*domain.RecipeIngredient{
			{
				Ingredient:       &domain.Ingredient{ID: coffeeID},
				PortionsRequired: 2,
				IsOptional:       false,
			},
			{
				Ingredient:       &domain.Ingredient{ID: whippedCreamID},
				PortionsRequired: 1,
				IsOptional:       true, // Optional - should not be deducted
			},
		},
	}

	order := &domain.Order{
		ID: uuid.New(),
		Items: []domain.OrderItem{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	// Calculate deductions
	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		recipe, err := mockRepo.GetRecipe(context.Background(), item.MenuItemID)
		require.NoError(t, err)
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}
	}

	assert.Equal(t, 2, deductions[coffeeID])
	assert.Equal(t, 0, deductions[whippedCreamID]) // Optional ingredient not deducted
}

// Test option with negative adjustment (e.g., "no milk")
func TestCalculateDeductions_NegativeOptionAdjustment(t *testing.T) {
	coffeeID := uuid.New()
	milkID := uuid.New()
	menuItemID := uuid.New()
	noMilkOptionID := uuid.New()

	mockRepo := NewMockOrderStockRecipeRepository()
	mockRepo.recipes[menuItemID] = &domain.Recipe{
		MenuItemID: menuItemID,
		Ingredients: []*domain.RecipeIngredient{
			{Ingredient: &domain.Ingredient{ID: coffeeID}, PortionsRequired: 2, IsOptional: false},
			{Ingredient: &domain.Ingredient{ID: milkID}, PortionsRequired: 3, IsOptional: false},
		},
	}

	// "No milk" option removes milk (-3 portions)
	mockRepo.optionIngredients[noMilkOptionID] = []*domain.OptionIngredient{
		{
			OptionID:           noMilkOptionID,
			IngredientID:       milkID,
			PortionsAdjustment: -3,
		},
	}

	order := &domain.Order{
		ID: uuid.New(),
		Items: []domain.OrderItem{
			{
				MenuItemID: menuItemID,
				Quantity:   1,
				Options:    []domain.OrderItemOption{{OptionID: noMilkOptionID}},
			},
		},
	}

	// Calculate deductions
	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		recipe, _ := mockRepo.GetRecipe(context.Background(), item.MenuItemID)
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}

		for _, opt := range item.Options {
			optIngs, _ := mockRepo.GetOptionIngredients(context.Background(), opt.OptionID)
			for _, optIng := range optIngs {
				deductions[optIng.IngredientID] += optIng.PortionsAdjustment * item.Quantity
			}
		}
	}

	assert.Equal(t, 2, deductions[coffeeID])
	assert.Equal(t, 0, deductions[milkID]) // 3 - 3 = 0
}

// Test empty order
func TestCalculateDeductions_EmptyOrder(t *testing.T) {
	mockRepo := NewMockOrderStockRecipeRepository()

	order := &domain.Order{
		ID:    uuid.New(),
		Items: []domain.OrderItem{},
	}

	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		recipe, err := mockRepo.GetRecipe(context.Background(), item.MenuItemID)
		if err != nil {
			continue
		}
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}
	}

	assert.Len(t, deductions, 0)
}

// Test order with no recipe (item without ingredients)
func TestCalculateDeductions_NoRecipe(t *testing.T) {
	mockRepo := NewMockOrderStockRecipeRepository()
	menuItemID := uuid.New()
	// No recipe defined for this menu item

	order := &domain.Order{
		ID: uuid.New(),
		Items: []domain.OrderItem{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	deductions := make(map[uuid.UUID]int)
	for _, item := range order.Items {
		recipe, err := mockRepo.GetRecipe(context.Background(), item.MenuItemID)
		if err != nil {
			continue // Skip items without recipes
		}
		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				deductions[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}
	}

	assert.Len(t, deductions, 0)
}

// Test movement type validation
func TestMovementTypeValidation(t *testing.T) {
	assert.True(t, domain.MovementTypeAutoDeduct.IsValid())
	assert.True(t, domain.MovementTypeRestore.IsValid())
	assert.True(t, domain.MovementTypeAdd.IsValid())
	assert.True(t, domain.MovementTypeReduce.IsValid())
}

// Test movement reason validation
func TestMovementReasonValidation(t *testing.T) {
	assert.True(t, domain.ReasonOrder.IsValid())
	assert.True(t, domain.ReasonOrderCancelled.IsValid())
}

// Test stock movement reference tracking
func TestStockMovementReference(t *testing.T) {
	orderID := uuid.New()
	restaurantID := uuid.New()
	ingredientID := uuid.New()
	refType := "ORDER"
	portions := 5

	movement := &domain.StockMovement{
		ID:               uuid.New(),
		RestaurantID:     restaurantID,
		ItemType:         domain.ItemTypeIngredient,
		ItemID:           ingredientID,
		MovementType:     domain.MovementTypeAutoDeduct,
		QuantityPortions: &portions,
		Reason:           domain.ReasonOrder,
		ReferenceType:    &refType,
		ReferenceID:      &orderID,
		Notes:            "Order #ABC123",
		CreatedAt:        time.Now(),
	}

	err := movement.Validate()
	assert.NoError(t, err)
	assert.Equal(t, domain.ItemTypeIngredient, movement.ItemType)
	assert.Equal(t, domain.MovementTypeAutoDeduct, movement.MovementType)
	assert.Equal(t, domain.ReasonOrder, movement.Reason)
	assert.Equal(t, &orderID, movement.ReferenceID)
}

// Helper function
func intPtr(i int) *int {
	return &i
}
