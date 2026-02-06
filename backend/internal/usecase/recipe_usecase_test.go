package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// MockRecipeRepository implements domain.RecipeRepository for testing.
type MockRecipeRepository struct {
	assignIngredientsFunc              func(ctx context.Context, menuItemID uuid.UUID, ingredients []*domain.MenuItemIngredient) error
	addIngredientFunc                  func(ctx context.Context, ingredient *domain.MenuItemIngredient) error
	updateIngredientFunc               func(ctx context.Context, menuItemID, ingredientID uuid.UUID, portionsRequired int, isOptional bool) error
	removeIngredientFunc               func(ctx context.Context, menuItemID, ingredientID uuid.UUID) error
	getRecipeFunc                      func(ctx context.Context, menuItemID uuid.UUID) (*domain.Recipe, error)
	getMenuItemIngredientsFunc         func(ctx context.Context, menuItemID uuid.UUID) ([]*domain.MenuItemIngredient, error)
	assignOptionIngredientsFunc        func(ctx context.Context, optionID uuid.UUID, ingredients []*domain.OptionIngredient) error
	addOptionIngredientFunc            func(ctx context.Context, ingredient *domain.OptionIngredient) error
	removeOptionIngredientFunc         func(ctx context.Context, optionID, ingredientID uuid.UUID) error
	getOptionIngredientsFunc           func(ctx context.Context, optionID uuid.UUID) ([]*domain.OptionIngredient, error)
	calculateCanMakeFunc               func(ctx context.Context, menuItemID uuid.UUID) (*domain.CanMakeResult, error)
	calculateCanMakeAllFunc            func(ctx context.Context, restaurantID uuid.UUID) (*domain.BulkCanMakeResult, error)
	checkStockForOrderFunc             func(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error)
	deductStockForOrderFunc            func(ctx context.Context, items []*domain.OrderItemCheck) error
	updateMenuItemAvailabilityFunc     func(ctx context.Context, menuItemID uuid.UUID, isAvailable bool, reason domain.UnavailabilityReason) error
	updateAllMenuItemsAvailabilityFunc func(ctx context.Context, restaurantID uuid.UUID) (int, error)
	getMenuItemsNeedingUpdateFunc      func(ctx context.Context, restaurantID uuid.UUID) ([]uuid.UUID, error)
}

func (m *MockRecipeRepository) AssignIngredients(ctx context.Context, menuItemID uuid.UUID, ingredients []*domain.MenuItemIngredient) error {
	if m.assignIngredientsFunc != nil {
		return m.assignIngredientsFunc(ctx, menuItemID, ingredients)
	}
	return nil
}

func (m *MockRecipeRepository) AddIngredient(ctx context.Context, ingredient *domain.MenuItemIngredient) error {
	if m.addIngredientFunc != nil {
		return m.addIngredientFunc(ctx, ingredient)
	}
	return nil
}

func (m *MockRecipeRepository) UpdateIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID, portionsRequired int, isOptional bool) error {
	if m.updateIngredientFunc != nil {
		return m.updateIngredientFunc(ctx, menuItemID, ingredientID, portionsRequired, isOptional)
	}
	return nil
}

func (m *MockRecipeRepository) RemoveIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID) error {
	if m.removeIngredientFunc != nil {
		return m.removeIngredientFunc(ctx, menuItemID, ingredientID)
	}
	return nil
}

func (m *MockRecipeRepository) GetRecipe(ctx context.Context, menuItemID uuid.UUID) (*domain.Recipe, error) {
	if m.getRecipeFunc != nil {
		return m.getRecipeFunc(ctx, menuItemID)
	}
	return &domain.Recipe{MenuItemID: menuItemID, Ingredients: []*domain.RecipeIngredient{}}, nil
}

func (m *MockRecipeRepository) GetMenuItemIngredients(ctx context.Context, menuItemID uuid.UUID) ([]*domain.MenuItemIngredient, error) {
	if m.getMenuItemIngredientsFunc != nil {
		return m.getMenuItemIngredientsFunc(ctx, menuItemID)
	}
	return []*domain.MenuItemIngredient{}, nil
}

func (m *MockRecipeRepository) AssignOptionIngredients(ctx context.Context, optionID uuid.UUID, ingredients []*domain.OptionIngredient) error {
	if m.assignOptionIngredientsFunc != nil {
		return m.assignOptionIngredientsFunc(ctx, optionID, ingredients)
	}
	return nil
}

func (m *MockRecipeRepository) AddOptionIngredient(ctx context.Context, ingredient *domain.OptionIngredient) error {
	if m.addOptionIngredientFunc != nil {
		return m.addOptionIngredientFunc(ctx, ingredient)
	}
	return nil
}

func (m *MockRecipeRepository) RemoveOptionIngredient(ctx context.Context, optionID, ingredientID uuid.UUID) error {
	if m.removeOptionIngredientFunc != nil {
		return m.removeOptionIngredientFunc(ctx, optionID, ingredientID)
	}
	return nil
}

func (m *MockRecipeRepository) GetOptionIngredients(ctx context.Context, optionID uuid.UUID) ([]*domain.OptionIngredient, error) {
	if m.getOptionIngredientsFunc != nil {
		return m.getOptionIngredientsFunc(ctx, optionID)
	}
	return []*domain.OptionIngredient{}, nil
}

func (m *MockRecipeRepository) CalculateCanMake(ctx context.Context, menuItemID uuid.UUID) (*domain.CanMakeResult, error) {
	if m.calculateCanMakeFunc != nil {
		return m.calculateCanMakeFunc(ctx, menuItemID)
	}
	return &domain.CanMakeResult{MenuItemID: menuItemID, CanMake: 100}, nil
}

func (m *MockRecipeRepository) CalculateCanMakeAll(ctx context.Context, restaurantID uuid.UUID) (*domain.BulkCanMakeResult, error) {
	if m.calculateCanMakeAllFunc != nil {
		return m.calculateCanMakeAllFunc(ctx, restaurantID)
	}
	return &domain.BulkCanMakeResult{Results: map[uuid.UUID]*domain.CanMakeResult{}}, nil
}

func (m *MockRecipeRepository) CheckStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
	if m.checkStockForOrderFunc != nil {
		return m.checkStockForOrderFunc(ctx, items)
	}
	return &domain.StockCheckResult{CanFulfill: true}, nil
}

func (m *MockRecipeRepository) DeductStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	if m.deductStockForOrderFunc != nil {
		return m.deductStockForOrderFunc(ctx, items)
	}
	return nil
}

func (m *MockRecipeRepository) UpdateMenuItemAvailability(ctx context.Context, menuItemID uuid.UUID, isAvailable bool, reason domain.UnavailabilityReason) error {
	if m.updateMenuItemAvailabilityFunc != nil {
		return m.updateMenuItemAvailabilityFunc(ctx, menuItemID, isAvailable, reason)
	}
	return nil
}

func (m *MockRecipeRepository) UpdateAllMenuItemsAvailability(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	if m.updateAllMenuItemsAvailabilityFunc != nil {
		return m.updateAllMenuItemsAvailabilityFunc(ctx, restaurantID)
	}
	return 0, nil
}

func (m *MockRecipeRepository) GetMenuItemsNeedingUpdate(ctx context.Context, restaurantID uuid.UUID) ([]uuid.UUID, error) {
	if m.getMenuItemsNeedingUpdateFunc != nil {
		return m.getMenuItemsNeedingUpdateFunc(ctx, restaurantID)
	}
	return []uuid.UUID{}, nil
}

// RecipeMockIngredientRepository implements domain.IngredientRepository for testing.
type RecipeMockIngredientRepository struct {
	getByIDFunc     func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error)
	updateStockFunc func(ctx context.Context, id uuid.UUID, portionsDelta int) error
}

func (m *RecipeMockIngredientRepository) Create(ctx context.Context, ingredient *domain.Ingredient) error {
	return nil
}

func (m *RecipeMockIngredientRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
	if m.getByIDFunc != nil {
		return m.getByIDFunc(ctx, id)
	}
	return &domain.Ingredient{
		ID:           id,
		RestaurantID: uuid.New(),
		Name:         "Test Ingredient",
		IsActive:     true,
	}, nil
}

func (m *RecipeMockIngredientRepository) GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*domain.Ingredient, error) {
	return nil, nil
}

func (m *RecipeMockIngredientRepository) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.IngredientFilters) ([]*domain.Ingredient, error) {
	return []*domain.Ingredient{}, nil
}

func (m *RecipeMockIngredientRepository) Update(ctx context.Context, ingredient *domain.Ingredient) error {
	return nil
}

func (m *RecipeMockIngredientRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return nil
}

func (m *RecipeMockIngredientRepository) UpdateStock(ctx context.Context, id uuid.UUID, portionsDelta int) error {
	if m.updateStockFunc != nil {
		return m.updateStockFunc(ctx, id, portionsDelta)
	}
	return nil
}

func (m *RecipeMockIngredientRepository) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	return []*domain.Ingredient{}, nil
}

func (m *RecipeMockIngredientRepository) GetOutOfStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	return []*domain.Ingredient{}, nil
}

func (m *RecipeMockIngredientRepository) Count(ctx context.Context, restaurantID uuid.UUID, filters *domain.IngredientFilters) (int, error) {
	return 0, nil
}

func newTestLogger() *zap.Logger {
	return zap.NewNop()
}

func TestRecipeUseCase_AssignRecipe(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	menuItemID := uuid.New()
	ingredientID1 := uuid.New()
	ingredientID2 := uuid.New()

	t.Run("assigns recipe successfully", func(t *testing.T) {
		assignCalled := false
		recipeRepo := &MockRecipeRepository{
			assignIngredientsFunc: func(ctx context.Context, id uuid.UUID, ingredients []*domain.MenuItemIngredient) error {
				assignCalled = true
				if id != menuItemID {
					t.Errorf("Expected menuItemID %s, got %s", menuItemID, id)
				}
				if len(ingredients) != 2 {
					t.Errorf("Expected 2 ingredients, got %d", len(ingredients))
				}
				return nil
			},
			calculateCanMakeFunc: func(ctx context.Context, id uuid.UUID) (*domain.CanMakeResult, error) {
				return &domain.CanMakeResult{MenuItemID: id, CanMake: 50}, nil
			},
		}

		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return &domain.Ingredient{
					ID:           id,
					RestaurantID: restaurantID,
					Name:         "Test",
					IsActive:     true,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AssignRecipeInput{
			MenuItemID:   menuItemID,
			RestaurantID: restaurantID,
			Ingredients: []RecipeIngredientInput{
				{IngredientID: ingredientID1, PortionsRequired: 2, IsOptional: false},
				{IngredientID: ingredientID2, PortionsRequired: 5, IsOptional: true},
			},
		}

		err := uc.AssignRecipe(ctx, input)
		if err != nil {
			t.Errorf("AssignRecipe() error = %v", err)
		}
		if !assignCalled {
			t.Error("Expected AssignIngredients to be called")
		}
	})

	t.Run("fails when ingredient not found", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{}
		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return nil, errors.New("ingredient not found")
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AssignRecipeInput{
			MenuItemID:   menuItemID,
			RestaurantID: restaurantID,
			Ingredients: []RecipeIngredientInput{
				{IngredientID: ingredientID1, PortionsRequired: 2},
			},
		}

		err := uc.AssignRecipe(ctx, input)
		if err == nil {
			t.Error("Expected error when ingredient not found")
		}
	})

	t.Run("fails when ingredient belongs to different restaurant", func(t *testing.T) {
		differentRestaurantID := uuid.New()
		recipeRepo := &MockRecipeRepository{}
		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return &domain.Ingredient{
					ID:           id,
					RestaurantID: differentRestaurantID,
					Name:         "Test",
					IsActive:     true,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AssignRecipeInput{
			MenuItemID:   menuItemID,
			RestaurantID: restaurantID,
			Ingredients: []RecipeIngredientInput{
				{IngredientID: ingredientID1, PortionsRequired: 2},
			},
		}

		err := uc.AssignRecipe(ctx, input)
		if err == nil {
			t.Error("Expected error when ingredient belongs to different restaurant")
		}
	})

	t.Run("fails when ingredient is inactive", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{}
		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return &domain.Ingredient{
					ID:           id,
					RestaurantID: restaurantID,
					Name:         "Inactive Ingredient",
					IsActive:     false,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AssignRecipeInput{
			MenuItemID:   menuItemID,
			RestaurantID: restaurantID,
			Ingredients: []RecipeIngredientInput{
				{IngredientID: ingredientID1, PortionsRequired: 2},
			},
		}

		err := uc.AssignRecipe(ctx, input)
		if err == nil {
			t.Error("Expected error when ingredient is inactive")
		}
	})
}

func TestRecipeUseCase_CalculateCanMake(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()

	t.Run("returns can make result", func(t *testing.T) {
		expectedResult := &domain.CanMakeResult{
			MenuItemID: menuItemID,
			CanMake:    42,
			LimitingFactor: &domain.LimitingFactor{
				IngredientID:   uuid.New(),
				IngredientName: "Milk",
				Available:      420,
				RequiredPer:    10,
			},
		}

		recipeRepo := &MockRecipeRepository{
			calculateCanMakeFunc: func(ctx context.Context, id uuid.UUID) (*domain.CanMakeResult, error) {
				return expectedResult, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		result, err := uc.CalculateCanMake(ctx, menuItemID)
		if err != nil {
			t.Errorf("CalculateCanMake() error = %v", err)
		}
		if result.CanMake != 42 {
			t.Errorf("Expected CanMake = 42, got %d", result.CanMake)
		}
	})
}

func TestRecipeUseCase_CheckOrderFulfillment(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()

	t.Run("returns can fulfill when stock is sufficient", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{
			checkStockForOrderFunc: func(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
				return &domain.StockCheckResult{
					CanFulfill:              true,
					InsufficientIngredients: nil,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 2},
		}

		result, err := uc.CheckOrderFulfillment(ctx, items)
		if err != nil {
			t.Errorf("CheckOrderFulfillment() error = %v", err)
		}
		if !result.CanFulfill {
			t.Error("Expected CanFulfill = true")
		}
	})

	t.Run("returns cannot fulfill when stock is insufficient", func(t *testing.T) {
		ingredientID := uuid.New()
		recipeRepo := &MockRecipeRepository{
			checkStockForOrderFunc: func(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
				return &domain.StockCheckResult{
					CanFulfill: false,
					InsufficientIngredients: []*domain.InsufficientIngredient{
						{
							IngredientID:   ingredientID,
							IngredientName: "Coffee",
							Required:       100,
							Available:      20,
							Shortage:       80,
						},
					},
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 10},
		}

		result, err := uc.CheckOrderFulfillment(ctx, items)
		if err != nil {
			t.Errorf("CheckOrderFulfillment() error = %v", err)
		}
		if result.CanFulfill {
			t.Error("Expected CanFulfill = false")
		}
		if len(result.InsufficientIngredients) != 1 {
			t.Errorf("Expected 1 insufficient ingredient, got %d", len(result.InsufficientIngredients))
		}
	})
}

func TestRecipeUseCase_DeductStockForOrder(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()

	t.Run("deducts stock successfully", func(t *testing.T) {
		deductCalled := false
		recipeRepo := &MockRecipeRepository{
			deductStockForOrderFunc: func(ctx context.Context, items []*domain.OrderItemCheck) error {
				deductCalled = true
				return nil
			},
			calculateCanMakeFunc: func(ctx context.Context, id uuid.UUID) (*domain.CanMakeResult, error) {
				return &domain.CanMakeResult{MenuItemID: id, CanMake: 50}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 2},
		}

		err := uc.DeductStockForOrder(ctx, items)
		if err != nil {
			t.Errorf("DeductStockForOrder() error = %v", err)
		}
		if !deductCalled {
			t.Error("Expected DeductStockForOrder to be called")
		}
	})

	t.Run("returns error when stock is insufficient", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{
			deductStockForOrderFunc: func(ctx context.Context, items []*domain.OrderItemCheck) error {
				return domain.ErrInsufficientStock
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 100},
		}

		err := uc.DeductStockForOrder(ctx, items)
		if err == nil {
			t.Error("Expected error when stock is insufficient")
		}
	})
}

func TestRecipeUseCase_UpdateAllAvailability(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("updates availability for all items", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{
			updateAllMenuItemsAvailabilityFunc: func(ctx context.Context, id uuid.UUID) (int, error) {
				if id != restaurantID {
					t.Errorf("Expected restaurantID %s, got %s", restaurantID, id)
				}
				return 15, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		updated, err := uc.UpdateAllAvailability(ctx, restaurantID)
		if err != nil {
			t.Errorf("UpdateAllAvailability() error = %v", err)
		}
		if updated != 15 {
			t.Errorf("Expected 15 items updated, got %d", updated)
		}
	})
}

func TestRecipeUseCase_AddIngredient(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("adds ingredient successfully", func(t *testing.T) {
		addCalled := false
		recipeRepo := &MockRecipeRepository{
			addIngredientFunc: func(ctx context.Context, ingredient *domain.MenuItemIngredient) error {
				addCalled = true
				if ingredient.MenuItemID != menuItemID {
					t.Errorf("Expected menuItemID %s", menuItemID)
				}
				if ingredient.PortionsRequired != 3 {
					t.Errorf("Expected portionsRequired 3, got %d", ingredient.PortionsRequired)
				}
				return nil
			},
		}

		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return &domain.Ingredient{
					ID:           id,
					RestaurantID: restaurantID,
					Name:         "Espresso",
					IsActive:     true,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AddIngredientInput{
			MenuItemID:       menuItemID,
			RestaurantID:     restaurantID,
			IngredientID:     ingredientID,
			PortionsRequired: 3,
			IsOptional:       false,
		}

		err := uc.AddIngredient(ctx, input)
		if err != nil {
			t.Errorf("AddIngredient() error = %v", err)
		}
		if !addCalled {
			t.Error("Expected AddIngredient to be called")
		}
	})
}

func TestRecipeUseCase_GetRecipe(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("returns recipe with ingredients", func(t *testing.T) {
		expectedRecipe := &domain.Recipe{
			MenuItemID:   menuItemID,
			MenuItemName: "Latte",
			Ingredients: []*domain.RecipeIngredient{
				{
					Ingredient: &domain.Ingredient{
						ID:              ingredientID,
						Name:            "Milk",
						CurrentPortions: 500,
					},
					PortionsRequired: 10,
					IsOptional:       false,
				},
			},
		}

		recipeRepo := &MockRecipeRepository{
			getRecipeFunc: func(ctx context.Context, id uuid.UUID) (*domain.Recipe, error) {
				return expectedRecipe, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		recipe, err := uc.GetRecipe(ctx, menuItemID)
		if err != nil {
			t.Errorf("GetRecipe() error = %v", err)
		}
		if recipe.MenuItemName != "Latte" {
			t.Errorf("Expected menu item name 'Latte', got '%s'", recipe.MenuItemName)
		}
		if len(recipe.Ingredients) != 1 {
			t.Errorf("Expected 1 ingredient, got %d", len(recipe.Ingredients))
		}
	})
}

func TestRecipeUseCase_AssignOptionIngredients(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	optionID := uuid.New()
	ingredientID := uuid.New()

	t.Run("assigns option ingredients successfully", func(t *testing.T) {
		assignCalled := false
		recipeRepo := &MockRecipeRepository{
			assignOptionIngredientsFunc: func(ctx context.Context, id uuid.UUID, ingredients []*domain.OptionIngredient) error {
				assignCalled = true
				if id != optionID {
					t.Errorf("Expected optionID %s, got %s", optionID, id)
				}
				if len(ingredients) != 1 {
					t.Errorf("Expected 1 ingredient, got %d", len(ingredients))
				}
				if ingredients[0].PortionsAdjustment != 2 {
					t.Errorf("Expected adjustment 2, got %d", ingredients[0].PortionsAdjustment)
				}
				return nil
			},
		}

		ingredientRepo := &RecipeMockIngredientRepository{
			getByIDFunc: func(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
				return &domain.Ingredient{
					ID:           id,
					RestaurantID: restaurantID,
					IsActive:     true,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		input := &AssignOptionIngredientsInput{
			OptionID:     optionID,
			RestaurantID: restaurantID,
			Ingredients: []OptionIngredientInput{
				{IngredientID: ingredientID, PortionsAdjustment: 2},
			},
		}

		err := uc.AssignOptionIngredients(ctx, input)
		if err != nil {
			t.Errorf("AssignOptionIngredients() error = %v", err)
		}
		if !assignCalled {
			t.Error("Expected AssignOptionIngredients to be called")
		}
	})
}

func TestRecipeUseCase_CalculateCanMakeAll(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	menuItemID1 := uuid.New()
	menuItemID2 := uuid.New()

	t.Run("returns bulk can make results", func(t *testing.T) {
		recipeRepo := &MockRecipeRepository{
			calculateCanMakeAllFunc: func(ctx context.Context, id uuid.UUID) (*domain.BulkCanMakeResult, error) {
				return &domain.BulkCanMakeResult{
					Results: map[uuid.UUID]*domain.CanMakeResult{
						menuItemID1: {MenuItemID: menuItemID1, CanMake: 100},
						menuItemID2: {MenuItemID: menuItemID2, CanMake: 0},
					},
					OutOfStockCount: 1,
					LowStockCount:   0,
				}, nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		result, err := uc.CalculateCanMakeAll(ctx, restaurantID)
		if err != nil {
			t.Errorf("CalculateCanMakeAll() error = %v", err)
		}
		if len(result.Results) != 2 {
			t.Errorf("Expected 2 results, got %d", len(result.Results))
		}
		if result.OutOfStockCount != 1 {
			t.Errorf("Expected OutOfStockCount = 1, got %d", result.OutOfStockCount)
		}
	})
}

func TestRecipeUseCase_UpdateRecipeIngredient(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("updates ingredient successfully", func(t *testing.T) {
		updateCalled := false
		recipeRepo := &MockRecipeRepository{
			updateIngredientFunc: func(ctx context.Context, menuID, ingID uuid.UUID, portions int, optional bool) error {
				updateCalled = true
				if portions != 5 {
					t.Errorf("Expected portions = 5, got %d", portions)
				}
				if !optional {
					t.Error("Expected optional = true")
				}
				return nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		input := &UpdateRecipeIngredientInput{
			MenuItemID:       menuItemID,
			IngredientID:     ingredientID,
			PortionsRequired: 5,
			IsOptional:       true,
		}

		err := uc.UpdateRecipeIngredient(ctx, input)
		if err != nil {
			t.Errorf("UpdateRecipeIngredient() error = %v", err)
		}
		if !updateCalled {
			t.Error("Expected UpdateRecipeIngredient to be called")
		}
	})

	t.Run("fails with invalid portions", func(t *testing.T) {
		uc := NewRecipeUseCase(&MockRecipeRepository{}, &RecipeMockIngredientRepository{}, newTestLogger())

		input := &UpdateRecipeIngredientInput{
			MenuItemID:       menuItemID,
			IngredientID:     ingredientID,
			PortionsRequired: 0,
		}

		err := uc.UpdateRecipeIngredient(ctx, input)
		if err != domain.ErrInvalidPortionsRequired {
			t.Errorf("Expected ErrInvalidPortionsRequired, got %v", err)
		}
	})
}

func TestRecipeUseCase_RemoveIngredient(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("removes ingredient successfully", func(t *testing.T) {
		removeCalled := false
		recipeRepo := &MockRecipeRepository{
			removeIngredientFunc: func(ctx context.Context, menuID, ingID uuid.UUID) error {
				removeCalled = true
				if menuID != menuItemID {
					t.Errorf("Expected menuItemID %s", menuItemID)
				}
				return nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, &RecipeMockIngredientRepository{}, newTestLogger())

		err := uc.RemoveIngredient(ctx, menuItemID, ingredientID)
		if err != nil {
			t.Errorf("RemoveIngredient() error = %v", err)
		}
		if !removeCalled {
			t.Error("Expected RemoveIngredient to be called")
		}
	})
}

func TestRecipeUseCase_RestoreStockForOrder(t *testing.T) {
	ctx := context.Background()
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("restores stock successfully", func(t *testing.T) {
		restoreCalled := false
		recipeRepo := &MockRecipeRepository{
			checkStockForOrderFunc: func(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) {
				return &domain.StockCheckResult{
					CanFulfill: true,
					TotalPortionsNeeded: map[uuid.UUID]int{
						ingredientID: 20,
					},
				}, nil
			},
		}

		ingredientRepo := &RecipeMockIngredientRepository{
			updateStockFunc: func(ctx context.Context, id uuid.UUID, portionsDelta int) error {
				restoreCalled = true
				if portionsDelta != 20 {
					t.Errorf("Expected portionsDelta = 20, got %d", portionsDelta)
				}
				return nil
			},
		}

		uc := NewRecipeUseCase(recipeRepo, ingredientRepo, newTestLogger())

		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 2},
		}

		err := uc.RestoreStockForOrder(ctx, items)
		if err != nil {
			t.Errorf("RestoreStockForOrder() error = %v", err)
		}
		if !restoreCalled {
			t.Error("Expected UpdateStock to be called")
		}
	})
}

// Helper for testing time-based operations
func init() {
	// Freeze time for deterministic tests if needed
	_ = time.Now()
}
