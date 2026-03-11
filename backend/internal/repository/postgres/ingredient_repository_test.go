package postgres

import (
	"context"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestIngredientRepository_Create tests ingredient creation
func TestIngredientRepository_Create(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("creates ingredient successfully", func(t *testing.T) {
		ingredient := &domain.Ingredient{
			RestaurantID:         restaurantID,
			Name:                 "Test Coffee Beans " + uuid.New().String()[:8],
			Category:             domain.CategoryCoffee,
			PurchaseUnit:         domain.UnitBag,
			PortionsPerUnit:      100,
			CurrentPortions:      250,
			MinimumAlertPortions: 50,
			CostPerUnit:          45.00,
			IsActive:             true,
		}

		err := repo.Create(context.Background(), ingredient)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, ingredient.ID)
		assert.False(t, ingredient.CreatedAt.IsZero())
	})

	t.Run("returns error for duplicate name", func(t *testing.T) {
		name := "Duplicate Ingredient " + uuid.New().String()[:8]
		ingredient1 := &domain.Ingredient{
			RestaurantID:    restaurantID,
			Name:            name,
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
			IsActive:        true,
		}

		err := repo.Create(context.Background(), ingredient1)
		require.NoError(t, err)

		ingredient2 := &domain.Ingredient{
			RestaurantID:    restaurantID,
			Name:            name,
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
			IsActive:        true,
		}

		err = repo.Create(context.Background(), ingredient2)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})
}

// TestIngredientRepository_GetByID tests ingredient retrieval by ID
func TestIngredientRepository_GetByID(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("retrieves existing ingredient", func(t *testing.T) {
		ingredient := createTestIngredient(t, repo, restaurantID)

		retrieved, err := repo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, ingredient.ID, retrieved.ID)
		assert.Equal(t, ingredient.Name, retrieved.Name)
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		_, err := repo.GetByID(context.Background(), uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestIngredientRepository_List tests ingredient listing with filters
func TestIngredientRepository_List(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	// Create test ingredients
	_ = createTestIngredientWithCategory(t, repo, restaurantID, domain.CategoryCoffee)
	_ = createTestIngredientWithCategory(t, repo, restaurantID, domain.CategoryMilk)
	_ = createTestIngredientWithCategory(t, repo, restaurantID, domain.CategorySyrup)

	t.Run("lists all ingredients for restaurant", func(t *testing.T) {
		ingredients, err := repo.List(context.Background(), restaurantID, nil)
		require.NoError(t, err)
		assert.GreaterOrEqual(t, len(ingredients), 3)
	})

	t.Run("filters by category", func(t *testing.T) {
		category := domain.CategoryCoffee
		ingredients, err := repo.List(context.Background(), restaurantID, &domain.IngredientFilters{
			Category: &category,
		})
		require.NoError(t, err)
		for _, i := range ingredients {
			assert.Equal(t, domain.CategoryCoffee, i.Category)
		}
	})

	t.Run("filters by active status", func(t *testing.T) {
		active := true
		ingredients, err := repo.List(context.Background(), restaurantID, &domain.IngredientFilters{
			IsActive: &active,
		})
		require.NoError(t, err)
		for _, i := range ingredients {
			assert.True(t, i.IsActive)
		}
	})

	t.Run("tenant isolation - different restaurant sees no ingredients", func(t *testing.T) {
		otherRestaurantID := createTestRestaurant(t, db)
		ingredients, err := repo.List(context.Background(), otherRestaurantID, nil)
		require.NoError(t, err)
		assert.Empty(t, ingredients)
	})
}

// TestIngredientRepository_Update tests ingredient updates
func TestIngredientRepository_Update(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("updates ingredient successfully", func(t *testing.T) {
		ingredient := createTestIngredient(t, repo, restaurantID)
		originalUpdatedAt := ingredient.UpdatedAt

		time.Sleep(10 * time.Millisecond) // Ensure time difference

		ingredient.Name = "Updated Name " + uuid.New().String()[:8]
		ingredient.CurrentPortions = 999

		err := repo.Update(context.Background(), ingredient)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, ingredient.Name, retrieved.Name)
		assert.Equal(t, 999, retrieved.CurrentPortions)
		assert.True(t, retrieved.UpdatedAt.After(originalUpdatedAt))
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		ingredient := &domain.Ingredient{
			ID:              uuid.New(),
			RestaurantID:    restaurantID,
			Name:            "Non-existent",
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
		}

		err := repo.Update(context.Background(), ingredient)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestIngredientRepository_Delete tests soft deletion
func TestIngredientRepository_Delete(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("soft deletes ingredient", func(t *testing.T) {
		ingredient := createTestIngredient(t, repo, restaurantID)

		err := repo.Delete(context.Background(), ingredient.ID)
		require.NoError(t, err)

		// Should not be found after deletion
		_, err = repo.GetByID(context.Background(), ingredient.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		err := repo.Delete(context.Background(), uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestIngredientRepository_UpdateStock tests atomic stock updates
func TestIngredientRepository_UpdateStock(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("increases stock", func(t *testing.T) {
		ingredient := createTestIngredientWithPortions(t, repo, restaurantID, 100)

		err := repo.UpdateStock(context.Background(), ingredient.ID, 50)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, 150, retrieved.CurrentPortions)
	})

	t.Run("decreases stock", func(t *testing.T) {
		ingredient := createTestIngredientWithPortions(t, repo, restaurantID, 100)

		err := repo.UpdateStock(context.Background(), ingredient.ID, -30)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, 70, retrieved.CurrentPortions)
	})

	t.Run("prevents negative stock", func(t *testing.T) {
		ingredient := createTestIngredientWithPortions(t, repo, restaurantID, 50)

		err := repo.UpdateStock(context.Background(), ingredient.ID, -100)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "insufficient stock")

		// Stock should remain unchanged
		retrieved, err := repo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, 50, retrieved.CurrentPortions)
	})
}

// TestIngredientRepository_GetLowStock tests low stock retrieval
func TestIngredientRepository_GetLowStock(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	// Create ingredients with various stock levels
	_ = createTestIngredientWithStockLevels(t, repo, restaurantID, 100, 50)        // Above minimum
	lowStock := createTestIngredientWithStockLevels(t, repo, restaurantID, 30, 50) // Below minimum
	_ = createTestIngredientWithStockLevels(t, repo, restaurantID, 0, 50)          // Out of stock

	t.Run("returns only low stock ingredients", func(t *testing.T) {
		ingredients, err := repo.GetLowStock(context.Background(), restaurantID)
		require.NoError(t, err)

		// Should contain the low stock ingredient but not the out-of-stock one
		found := false
		for _, i := range ingredients {
			if i.ID == lowStock.ID {
				found = true
			}
			assert.Greater(t, i.CurrentPortions, 0, "should not include out of stock")
			assert.LessOrEqual(t, i.CurrentPortions, i.MinimumAlertPortions, "should be at or below alert level")
		}
		assert.True(t, found, "should find the low stock ingredient")
	})
}

// TestIngredientRepository_GetOutOfStock tests out of stock retrieval
func TestIngredientRepository_GetOutOfStock(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	// Create ingredients with various stock levels
	_ = createTestIngredientWithStockLevels(t, repo, restaurantID, 100, 50)         // Has stock
	outOfStock := createTestIngredientWithStockLevels(t, repo, restaurantID, 0, 50) // Out of stock

	t.Run("returns only out of stock ingredients", func(t *testing.T) {
		ingredients, err := repo.GetOutOfStock(context.Background(), restaurantID)
		require.NoError(t, err)

		found := false
		for _, i := range ingredients {
			assert.Equal(t, 0, i.CurrentPortions, "should only have zero stock")
			if i.ID == outOfStock.ID {
				found = true
			}
		}
		assert.True(t, found, "should find the out of stock ingredient")
	})
}

// TestIngredientRepository_WithTransaction tests transaction support
func TestIngredientRepository_WithTransaction(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("commits transaction on success", func(t *testing.T) {
		var createdID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			ingredient := &domain.Ingredient{
				RestaurantID:    restaurantID,
				Name:            "Transaction Test " + uuid.New().String()[:8],
				Category:        domain.CategoryCoffee,
				PurchaseUnit:    domain.UnitBag,
				PortionsPerUnit: 100,
				IsActive:        true,
			}
			if err := txRepo.Create(context.Background(), ingredient); err != nil {
				return err
			}
			createdID = ingredient.ID
			return nil
		})
		require.NoError(t, err)

		// Should be visible after commit
		retrieved, err := repo.GetByID(context.Background(), createdID)
		require.NoError(t, err)
		assert.Equal(t, createdID, retrieved.ID)
	})

	t.Run("rolls back transaction on error", func(t *testing.T) {
		var attemptedID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			ingredient := &domain.Ingredient{
				RestaurantID:    restaurantID,
				Name:            "Rollback Test " + uuid.New().String()[:8],
				Category:        domain.CategoryCoffee,
				PurchaseUnit:    domain.UnitBag,
				PortionsPerUnit: 100,
				IsActive:        true,
			}
			if err := txRepo.Create(context.Background(), ingredient); err != nil {
				return err
			}
			attemptedID = ingredient.ID

			// Simulate error
			return assert.AnError
		})
		require.Error(t, err)

		// Should not be visible after rollback
		_, err = repo.GetByID(context.Background(), attemptedID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// Helper functions

func createTestIngredient(t *testing.T, repo *IngredientRepository, restaurantID uuid.UUID) *domain.Ingredient {
	return createTestIngredientWithCategory(t, repo, restaurantID, domain.CategoryCoffee)
}

func createTestIngredientWithCategory(t *testing.T, repo *IngredientRepository, restaurantID uuid.UUID, category domain.IngredientCategory) *domain.Ingredient {
	ingredient := &domain.Ingredient{
		RestaurantID:         restaurantID,
		Name:                 "Test Ingredient " + uuid.New().String()[:8],
		Category:             category,
		PurchaseUnit:         domain.UnitBag,
		PortionsPerUnit:      100,
		CurrentPortions:      250,
		MinimumAlertPortions: 50,
		CostPerUnit:          25.00,
		IsActive:             true,
	}
	err := repo.Create(context.Background(), ingredient)
	require.NoError(t, err)
	return ingredient
}

func createTestIngredientWithPortions(t *testing.T, repo *IngredientRepository, restaurantID uuid.UUID, portions int) *domain.Ingredient {
	ingredient := &domain.Ingredient{
		RestaurantID:         restaurantID,
		Name:                 "Test Ingredient " + uuid.New().String()[:8],
		Category:             domain.CategoryCoffee,
		PurchaseUnit:         domain.UnitBag,
		PortionsPerUnit:      100,
		CurrentPortions:      portions,
		MinimumAlertPortions: 50,
		CostPerUnit:          25.00,
		IsActive:             true,
	}
	err := repo.Create(context.Background(), ingredient)
	require.NoError(t, err)
	return ingredient
}

func createTestIngredientWithStockLevels(t *testing.T, repo *IngredientRepository, restaurantID uuid.UUID, current, minimum int) *domain.Ingredient {
	ingredient := &domain.Ingredient{
		RestaurantID:         restaurantID,
		Name:                 "Test Ingredient " + uuid.New().String()[:8],
		Category:             domain.CategoryCoffee,
		PurchaseUnit:         domain.UnitBag,
		PortionsPerUnit:      100,
		CurrentPortions:      current,
		MinimumAlertPortions: minimum,
		CostPerUnit:          25.00,
		IsActive:             true,
	}
	err := repo.Create(context.Background(), ingredient)
	require.NoError(t, err)
	return ingredient
}
