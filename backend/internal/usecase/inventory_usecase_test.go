package usecase

import (
	"context"
	"errors"
	"testing"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

// ============================================================================
// Mock Repositories
// ============================================================================

type MockIngredientRepository struct {
	mock.Mock
}

func (m *MockIngredientRepository) Create(ctx context.Context, ingredient *domain.Ingredient) error {
	args := m.Called(ctx, ingredient)
	return args.Error(0)
}

func (m *MockIngredientRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientRepository) GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*domain.Ingredient, error) {
	args := m.Called(ctx, restaurantID, name)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientRepository) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.IngredientFilters) ([]*domain.Ingredient, error) {
	args := m.Called(ctx, restaurantID, filters)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientRepository) Update(ctx context.Context, ingredient *domain.Ingredient) error {
	args := m.Called(ctx, ingredient)
	return args.Error(0)
}

func (m *MockIngredientRepository) Delete(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockIngredientRepository) UpdateStock(ctx context.Context, id uuid.UUID, portionsDelta int) error {
	args := m.Called(ctx, id, portionsDelta)
	return args.Error(0)
}

func (m *MockIngredientRepository) UpdateMaxPortions(ctx context.Context, id uuid.UUID, newMax int) error {
	return nil // no-op in tests
}

func (m *MockIngredientRepository) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	args := m.Called(ctx, restaurantID)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientRepository) GetOutOfStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	args := m.Called(ctx, restaurantID)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

type MockSupplyRepository struct {
	mock.Mock
}

func (m *MockSupplyRepository) Create(ctx context.Context, supply *domain.Supply) error {
	args := m.Called(ctx, supply)
	return args.Error(0)
}

func (m *MockSupplyRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Supply, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Supply), args.Error(1)
}

func (m *MockSupplyRepository) GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*domain.Supply, error) {
	args := m.Called(ctx, restaurantID, name)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Supply), args.Error(1)
}

func (m *MockSupplyRepository) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.SupplyFilters) ([]*domain.Supply, error) {
	args := m.Called(ctx, restaurantID, filters)
	return args.Get(0).([]*domain.Supply), args.Error(1)
}

func (m *MockSupplyRepository) Update(ctx context.Context, supply *domain.Supply) error {
	args := m.Called(ctx, supply)
	return args.Error(0)
}

func (m *MockSupplyRepository) Delete(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockSupplyRepository) UpdateStock(ctx context.Context, id uuid.UUID, boxesDelta int) error {
	args := m.Called(ctx, id, boxesDelta)
	return args.Error(0)
}

func (m *MockSupplyRepository) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Supply, error) {
	args := m.Called(ctx, restaurantID)
	return args.Get(0).([]*domain.Supply), args.Error(1)
}

type MockStockMovementRepository struct {
	mock.Mock
}

func (m *MockStockMovementRepository) Create(ctx context.Context, movement *domain.StockMovement) error {
	args := m.Called(ctx, movement)
	return args.Error(0)
}

func (m *MockStockMovementRepository) List(ctx context.Context, filters *domain.MovementFilters) ([]*domain.StockMovement, *domain.Pagination, error) {
	args := m.Called(ctx, filters)
	return args.Get(0).([]*domain.StockMovement), args.Get(1).(*domain.Pagination), args.Error(2)
}

func (m *MockStockMovementRepository) GetByItem(ctx context.Context, itemType domain.ItemType, itemID uuid.UUID, limit int) ([]*domain.StockMovement, error) {
	args := m.Called(ctx, itemType, itemID, limit)
	return args.Get(0).([]*domain.StockMovement), args.Error(1)
}

func (m *MockStockMovementRepository) GetByReference(ctx context.Context, referenceType string, referenceID uuid.UUID) ([]*domain.StockMovement, error) {
	args := m.Called(ctx, referenceType, referenceID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.StockMovement), args.Error(1)
}

// ============================================================================
// Ingredient Use Case Tests
// ============================================================================

func TestIngredientUseCase_Create(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("creates ingredient successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		input := CreateIngredientInput{
			RestaurantID:         restaurantID,
			Name:                 "Coffee Beans",
			Category:             domain.CategoryCoffee,
			PurchaseUnit:         domain.UnitBag,
			PortionsPerUnit:      100,
			CurrentPortions:      0,
			MinimumAlertPortions: 50,
			CostPerUnit:          45.00,
		}

		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, "Coffee Beans").
			Return(nil, nil)
		mockIngredientRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.Ingredient")).
			Return(nil)

		result, err := uc.Create(context.Background(), input)
		require.NoError(t, err)
		assert.NotNil(t, result)
		assert.Equal(t, "Coffee Beans", result.Name)
		assert.True(t, result.IsActive)
		mockIngredientRepo.AssertExpectations(t)
	})

	t.Run("creates ingredient with initial stock", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		input := CreateIngredientInput{
			RestaurantID:         restaurantID,
			Name:                 "Milk",
			Category:             domain.CategoryMilk,
			PurchaseUnit:         domain.UnitGallon,
			PortionsPerUnit:      20,
			CurrentPortions:      100,
			MinimumAlertPortions: 20,
		}

		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, "Milk").
			Return(nil, nil)
		mockIngredientRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.Ingredient")).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)

		result, err := uc.Create(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 100, result.CurrentPortions)
		mockMovementRepo.AssertExpectations(t)
	})

	t.Run("returns error for duplicate name", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		existingIngredient := &domain.Ingredient{
			ID:   uuid.New(),
			Name: "Coffee Beans",
		}

		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, "Coffee Beans").
			Return(existingIngredient, nil)

		input := CreateIngredientInput{
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
		}

		_, err := uc.Create(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})

	t.Run("returns error for invalid input", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, "Test").
			Return(nil, nil)

		input := CreateIngredientInput{
			RestaurantID:    restaurantID,
			Name:            "Test",
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 0, // Invalid
		}

		_, err := uc.Create(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "validation failed")
	})
}

func TestIngredientUseCase_AddStock(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("adds stock successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			PortionsPerUnit: 100,
			CurrentPortions: 200,
		}

		updatedIngredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			PortionsPerUnit: 100,
			CurrentPortions: 400, // 200 + 2*100
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil).Once()
		mockIngredientRepo.On("UpdateStock", mock.Anything, ingredientID, 200).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)
		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(updatedIngredient, nil)

		input := AddStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Units:        2,
			Portions:     0,
			Reason:       domain.ReasonPurchase,
			Notes:        "Weekly restock",
		}

		result, err := uc.AddStock(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 400, result.CurrentPortions)
		mockIngredientRepo.AssertExpectations(t)
	})

	t.Run("returns error for wrong restaurant", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:           ingredientID,
			RestaurantID: uuid.New(), // Different restaurant
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		input := AddStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Units:        2,
			Reason:       domain.ReasonPurchase,
		}

		_, err := uc.AddStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "does not belong")
	})

	t.Run("returns error for zero stock", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			PortionsPerUnit: 100,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		input := AddStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Units:        0,
			Portions:     0,
			Reason:       domain.ReasonPurchase,
		}

		_, err := uc.AddStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "at least some stock")
	})
}

func TestIngredientUseCase_ReduceStock(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("reduces stock successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			CurrentPortions: 200,
		}

		updatedIngredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			CurrentPortions: 150,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil).Once()
		mockIngredientRepo.On("UpdateStock", mock.Anything, ingredientID, -50).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)
		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(updatedIngredient, nil)

		input := ReduceStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Portions:     50,
			Reason:       domain.ReasonWaste,
			Notes:        "Expired",
		}

		result, err := uc.ReduceStock(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 150, result.CurrentPortions)
	})

	t.Run("returns error for insufficient stock", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			CurrentPortions: 30,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		input := ReduceStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Portions:     50,
			Reason:       domain.ReasonWaste,
		}

		_, err := uc.ReduceStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "insufficient stock")
	})

	t.Run("returns error for zero portions", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:           ingredientID,
			RestaurantID: restaurantID,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		input := ReduceStockInput{
			IngredientID: ingredientID,
			RestaurantID: restaurantID,
			Portions:     0,
			Reason:       domain.ReasonWaste,
		}

		_, err := uc.ReduceStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "must be positive")
	})
}

func TestIngredientUseCase_GetAlerts(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("returns alerts successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		lowStock := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Milk", CurrentPortions: 10, MinimumAlertPortions: 20},
		}
		outOfStock := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Syrup", CurrentPortions: 0, MinimumAlertPortions: 10},
		}

		mockIngredientRepo.On("GetLowStock", mock.Anything, restaurantID).
			Return(lowStock, nil)
		mockIngredientRepo.On("GetOutOfStock", mock.Anything, restaurantID).
			Return(outOfStock, nil)

		alerts, err := uc.GetAlerts(context.Background(), restaurantID)
		require.NoError(t, err)
		assert.Len(t, alerts.Low, 1)
		assert.Len(t, alerts.Critical, 1)
		assert.Equal(t, "Milk", alerts.Low[0].Name)
		assert.Equal(t, "Syrup", alerts.Critical[0].Name)
	})

	t.Run("returns empty alerts when none", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		mockIngredientRepo.On("GetLowStock", mock.Anything, restaurantID).
			Return([]*domain.Ingredient{}, nil)
		mockIngredientRepo.On("GetOutOfStock", mock.Anything, restaurantID).
			Return([]*domain.Ingredient{}, nil)

		alerts, err := uc.GetAlerts(context.Background(), restaurantID)
		require.NoError(t, err)
		assert.Empty(t, alerts.Low)
		assert.Empty(t, alerts.Critical)
	})
}

func TestIngredientUseCase_Update(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("updates ingredient successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
			IsActive:        true,
		}

		newName := "Premium Coffee Beans"
		input := UpdateIngredientInput{
			Name: &newName,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)
		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, newName).
			Return(nil, nil)
		mockIngredientRepo.On("Update", mock.Anything, mock.AnythingOfType("*domain.Ingredient")).
			Return(nil)

		result, err := uc.Update(context.Background(), ingredientID, input)
		require.NoError(t, err)
		assert.Equal(t, newName, result.Name)
	})

	t.Run("returns error for duplicate name", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredient := &domain.Ingredient{
			ID:           ingredientID,
			RestaurantID: restaurantID,
			Name:         "Coffee Beans",
		}

		existingIngredient := &domain.Ingredient{
			ID:           uuid.New(), // Different ID
			RestaurantID: restaurantID,
			Name:         "Premium Coffee Beans",
		}

		newName := "Premium Coffee Beans"
		input := UpdateIngredientInput{
			Name: &newName,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)
		mockIngredientRepo.On("GetByName", mock.Anything, restaurantID, newName).
			Return(existingIngredient, nil)

		_, err := uc.Update(context.Background(), ingredientID, input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})
}

func TestIngredientUseCase_Delete(t *testing.T) {
	logger := zap.NewNop()
	ingredientID := uuid.New()

	t.Run("deletes ingredient successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		mockIngredientRepo.On("Delete", mock.Anything, ingredientID).
			Return(nil)

		err := uc.Delete(context.Background(), ingredientID)
		require.NoError(t, err)
		mockIngredientRepo.AssertExpectations(t)
	})

	t.Run("returns error when delete fails", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		mockIngredientRepo.On("Delete", mock.Anything, ingredientID).
			Return(errors.New("ingredient not found"))

		err := uc.Delete(context.Background(), ingredientID)
		require.Error(t, err)
	})
}

func TestIngredientUseCase_DeductForOrder(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	orderID := uuid.New()

	t.Run("deducts for order successfully", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredientID := uuid.New()
		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee",
			CurrentPortions: 100,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)
		mockIngredientRepo.On("UpdateStock", mock.Anything, ingredientID, -10).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)

		input := DeductForOrderInput{
			RestaurantID: restaurantID,
			OrderID:      orderID,
			Deductions: []IngredientDeduction{
				{IngredientID: ingredientID, Portions: 10},
			},
		}

		err := uc.DeductForOrder(context.Background(), input)
		require.NoError(t, err)
		mockIngredientRepo.AssertExpectations(t)
	})
}

func TestIngredientUseCase_CheckAvailability(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("returns true when all available", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredientID := uuid.New()
		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			Name:            "Coffee",
			CurrentPortions: 100,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		available, unavailable := uc.CheckAvailability(context.Background(), restaurantID, []IngredientDeduction{
			{IngredientID: ingredientID, Portions: 50},
		})

		assert.True(t, available)
		assert.Empty(t, unavailable)
	})

	t.Run("returns false when insufficient stock", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewIngredientUseCase(mockIngredientRepo, mockMovementRepo, logger)

		ingredientID := uuid.New()
		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			Name:            "Coffee",
			CurrentPortions: 30,
		}

		mockIngredientRepo.On("GetByID", mock.Anything, ingredientID).
			Return(ingredient, nil)

		available, unavailable := uc.CheckAvailability(context.Background(), restaurantID, []IngredientDeduction{
			{IngredientID: ingredientID, Portions: 50},
		})

		assert.False(t, available)
		assert.Len(t, unavailable, 1)
		assert.Contains(t, unavailable[0], "Coffee")
	})
}

// ============================================================================
// Supply Use Case Tests
// ============================================================================

func TestSupplyUseCase_Create(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("creates supply successfully", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		input := CreateSupplyInput{
			RestaurantID:      restaurantID,
			Name:              "12oz Cups",
			Category:          domain.SupplyCategoryCups,
			Unit:              "Case",
			CurrentBoxes:      0,
			MinimumAlertBoxes: 3,
		}

		mockSupplyRepo.On("GetByName", mock.Anything, restaurantID, "12oz Cups").
			Return(nil, nil)
		mockSupplyRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.Supply")).
			Return(nil)

		result, err := uc.Create(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, "12oz Cups", result.Name)
		assert.True(t, result.IsActive)
	})

	t.Run("creates supply with initial stock", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		input := CreateSupplyInput{
			RestaurantID:      restaurantID,
			Name:              "Lids",
			Category:          domain.SupplyCategoryLids,
			Unit:              "Case",
			CurrentBoxes:      10,
			MinimumAlertBoxes: 3,
		}

		mockSupplyRepo.On("GetByName", mock.Anything, restaurantID, "Lids").
			Return(nil, nil)
		mockSupplyRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.Supply")).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)

		result, err := uc.Create(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 10, result.CurrentBoxes)
	})

	t.Run("returns error for duplicate name", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		existingSupply := &domain.Supply{
			ID:   uuid.New(),
			Name: "12oz Cups",
		}

		mockSupplyRepo.On("GetByName", mock.Anything, restaurantID, "12oz Cups").
			Return(existingSupply, nil)

		input := CreateSupplyInput{
			RestaurantID: restaurantID,
			Name:         "12oz Cups",
			Category:     domain.SupplyCategoryCups,
			Unit:         "Case",
		}

		_, err := uc.Create(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})
}

func TestSupplyUseCase_AddStock(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	supplyID := uuid.New()

	t.Run("adds stock successfully", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			Name:         "Cups",
			CurrentBoxes: 10,
		}

		updatedSupply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			Name:         "Cups",
			CurrentBoxes: 15,
		}

		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(supply, nil).Once()
		mockSupplyRepo.On("UpdateStock", mock.Anything, supplyID, 5).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)
		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(updatedSupply, nil)

		input := AddSupplyStockInput{
			SupplyID:     supplyID,
			RestaurantID: restaurantID,
			Boxes:        5,
			Reason:       domain.ReasonPurchase,
		}

		result, err := uc.AddStock(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 15, result.CurrentBoxes)
	})

	t.Run("returns error for zero boxes", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
		}

		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(supply, nil)

		input := AddSupplyStockInput{
			SupplyID:     supplyID,
			RestaurantID: restaurantID,
			Boxes:        0,
			Reason:       domain.ReasonPurchase,
		}

		_, err := uc.AddStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "positive")
	})
}

func TestSupplyUseCase_ReduceStock(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()
	supplyID := uuid.New()

	t.Run("reduces stock successfully", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			CurrentBoxes: 10,
		}

		updatedSupply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			CurrentBoxes: 7,
		}

		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(supply, nil).Once()
		mockSupplyRepo.On("UpdateStock", mock.Anything, supplyID, -3).
			Return(nil)
		mockMovementRepo.On("Create", mock.Anything, mock.AnythingOfType("*domain.StockMovement")).
			Return(nil)
		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(updatedSupply, nil)

		input := ReduceSupplyStockInput{
			SupplyID:     supplyID,
			RestaurantID: restaurantID,
			Boxes:        3,
			Reason:       domain.ReasonWaste,
		}

		result, err := uc.ReduceStock(context.Background(), input)
		require.NoError(t, err)
		assert.Equal(t, 7, result.CurrentBoxes)
	})

	t.Run("returns error for insufficient stock", func(t *testing.T) {
		mockSupplyRepo := new(MockSupplyRepository)
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewSupplyUseCase(mockSupplyRepo, mockMovementRepo, logger)

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			CurrentBoxes: 3,
		}

		mockSupplyRepo.On("GetByID", mock.Anything, supplyID).
			Return(supply, nil)

		input := ReduceSupplyStockInput{
			SupplyID:     supplyID,
			RestaurantID: restaurantID,
			Boxes:        10,
			Reason:       domain.ReasonWaste,
		}

		_, err := uc.ReduceStock(context.Background(), input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "insufficient stock")
	})
}

// ============================================================================
// Stock Movement Use Case Tests
// ============================================================================

func TestStockMovementUseCase_List(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("lists movements successfully", func(t *testing.T) {
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewStockMovementUseCase(mockMovementRepo, logger)

		movements := []*domain.StockMovement{
			{ID: uuid.New(), RestaurantID: restaurantID, Reason: domain.ReasonPurchase},
			{ID: uuid.New(), RestaurantID: restaurantID, Reason: domain.ReasonWaste},
		}
		pagination := &domain.Pagination{Page: 1, Limit: 20, Total: 2, TotalPages: 1}

		filters := &domain.MovementFilters{RestaurantID: restaurantID}
		mockMovementRepo.On("List", mock.Anything, filters).
			Return(movements, pagination, nil)

		result, page, err := uc.List(context.Background(), filters)
		require.NoError(t, err)
		assert.Len(t, result, 2)
		assert.Equal(t, 2, page.Total)
	})
}

func TestStockMovementUseCase_GetByItem(t *testing.T) {
	logger := zap.NewNop()
	ingredientID := uuid.New()

	t.Run("gets movements by item successfully", func(t *testing.T) {
		mockMovementRepo := new(MockStockMovementRepository)
		uc := NewStockMovementUseCase(mockMovementRepo, logger)

		movements := []*domain.StockMovement{
			{ID: uuid.New(), ItemID: ingredientID, Reason: domain.ReasonPurchase},
		}

		mockMovementRepo.On("GetByItem", mock.Anything, domain.ItemTypeIngredient, ingredientID, 10).
			Return(movements, nil)

		result, err := uc.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredientID, 10)
		require.NoError(t, err)
		assert.Len(t, result, 1)
	})
}

// ============================================================================
// Inventory Alert Use Case Tests
// ============================================================================

func TestInventoryAlertUseCase_GetAllAlerts(t *testing.T) {
	logger := zap.NewNop()
	restaurantID := uuid.New()

	t.Run("returns combined alerts", func(t *testing.T) {
		mockIngredientRepo := new(MockIngredientRepository)
		mockSupplyRepo := new(MockSupplyRepository)
		uc := NewInventoryAlertUseCase(mockIngredientRepo, mockSupplyRepo, logger)

		lowStockIngredients := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Milk", CurrentPortions: 10, MinimumAlertPortions: 20},
		}
		outOfStockIngredients := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Syrup", CurrentPortions: 0},
		}
		lowStockSupplies := []*domain.Supply{
			{ID: uuid.New(), Name: "Cups", CurrentBoxes: 2, MinimumAlertBoxes: 5, Unit: "Case"},
		}

		mockIngredientRepo.On("GetLowStock", mock.Anything, restaurantID).
			Return(lowStockIngredients, nil)
		mockIngredientRepo.On("GetOutOfStock", mock.Anything, restaurantID).
			Return(outOfStockIngredients, nil)
		mockSupplyRepo.On("GetLowStock", mock.Anything, restaurantID).
			Return(lowStockSupplies, nil)

		alerts, err := uc.GetAllAlerts(context.Background(), restaurantID)
		require.NoError(t, err)
		assert.Len(t, alerts, 3)

		// Check alert types
		lowCount := 0
		outCount := 0
		for _, alert := range alerts {
			if alert.Type == "LOW_STOCK" {
				lowCount++
			}
			if alert.Type == "OUT_OF_STOCK" {
				outCount++
			}
		}
		assert.Equal(t, 2, lowCount)
		assert.Equal(t, 1, outCount)
	})
}
