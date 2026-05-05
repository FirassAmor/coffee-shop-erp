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

// TestSupplyRepository_Create tests supply creation
func TestSupplyRepository_Create(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("creates supply successfully", func(t *testing.T) {
		itemsPerUnit := 500
		supply := &domain.Supply{
			RestaurantID:      restaurantID,
			Name:              "Test Cups " + uuid.New().String()[:8],
			Category:          domain.SupplyCategoryCups,
			Unit:              "Case",
			ItemsPerUnit:      &itemsPerUnit,
			CurrentBoxes:      10,
			MinimumAlertBoxes: 3,
			CostPerUnit:       35.00,
			IsActive:          true,
		}

		err := repo.Create(context.Background(), supply)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, supply.ID)
		assert.False(t, supply.CreatedAt.IsZero())
	})

	t.Run("returns error for duplicate name", func(t *testing.T) {
		name := "Duplicate Supply " + uuid.New().String()[:8]
		supply1 := &domain.Supply{
			RestaurantID: restaurantID,
			Name:         name,
			Category:     domain.SupplyCategoryCups,
			Unit:         "Case",
			IsActive:     true,
		}

		err := repo.Create(context.Background(), supply1)
		require.NoError(t, err)

		supply2 := &domain.Supply{
			RestaurantID: restaurantID,
			Name:         name,
			Category:     domain.SupplyCategoryCups,
			Unit:         "Case",
			IsActive:     true,
		}

		err = repo.Create(context.Background(), supply2)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
	})
}

// TestSupplyRepository_GetByID tests supply retrieval by ID
func TestSupplyRepository_GetByID(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("retrieves existing supply", func(t *testing.T) {
		supply := createTestSupply(t, repo, restaurantID)

		retrieved, err := repo.GetByID(context.Background(), supply.ID)
		require.NoError(t, err)
		assert.Equal(t, supply.ID, retrieved.ID)
		assert.Equal(t, supply.Name, retrieved.Name)
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		_, err := repo.GetByID(context.Background(), uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestSupplyRepository_List tests supply listing with filters
func TestSupplyRepository_List(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	// Create test supplies
	_ = createTestSupplyWithCategory(t, repo, restaurantID, domain.SupplyCategoryCups)
	_ = createTestSupplyWithCategory(t, repo, restaurantID, domain.SupplyCategoryLids)
	_ = createTestSupplyWithCategory(t, repo, restaurantID, domain.SupplyCategoryNapkins)

	t.Run("lists all supplies for restaurant", func(t *testing.T) {
		supplies, err := repo.List(context.Background(), restaurantID, nil)
		require.NoError(t, err)
		assert.GreaterOrEqual(t, len(supplies), 3)
	})

	t.Run("filters by category", func(t *testing.T) {
		category := domain.SupplyCategoryCups
		supplies, err := repo.List(context.Background(), restaurantID, &domain.SupplyFilters{
			Category: &category,
		})
		require.NoError(t, err)
		for _, s := range supplies {
			assert.Equal(t, domain.SupplyCategoryCups, s.Category)
		}
	})

	t.Run("tenant isolation - different restaurant sees no supplies", func(t *testing.T) {
		otherRestaurantID := createTestRestaurant(t, db)
		supplies, err := repo.List(context.Background(), otherRestaurantID, nil)
		require.NoError(t, err)
		assert.Empty(t, supplies)
	})
}

// TestSupplyRepository_Update tests supply updates
func TestSupplyRepository_Update(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("updates supply successfully", func(t *testing.T) {
		supply := createTestSupply(t, repo, restaurantID)
		originalUpdatedAt := supply.UpdatedAt

		time.Sleep(10 * time.Millisecond)

		supply.Name = "Updated Supply " + uuid.New().String()[:8]
		supply.CurrentBoxes = 99

		err := repo.Update(context.Background(), supply)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), supply.ID)
		require.NoError(t, err)
		assert.Equal(t, supply.Name, retrieved.Name)
		assert.Equal(t, 99, retrieved.CurrentBoxes)
		assert.True(t, retrieved.UpdatedAt.After(originalUpdatedAt))
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		supply := &domain.Supply{
			ID:           uuid.New(),
			RestaurantID: restaurantID,
			Name:         "Non-existent",
			Category:     domain.SupplyCategoryCups,
			Unit:         "Case",
		}

		err := repo.Update(context.Background(), supply)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestSupplyRepository_Delete tests soft deletion
func TestSupplyRepository_Delete(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("soft deletes supply", func(t *testing.T) {
		supply := createTestSupply(t, repo, restaurantID)

		err := repo.Delete(context.Background(), supply.ID)
		require.NoError(t, err)

		_, err = repo.GetByID(context.Background(), supply.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})

	t.Run("returns error for non-existent ID", func(t *testing.T) {
		err := repo.Delete(context.Background(), uuid.New())
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// TestSupplyRepository_UpdateStock tests atomic stock updates
func TestSupplyRepository_UpdateStock(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("increases stock", func(t *testing.T) {
		supply := createTestSupplyWithBoxes(t, repo, restaurantID, 10)

		err := repo.UpdateStock(context.Background(), supply.ID, 5)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), supply.ID)
		require.NoError(t, err)
		assert.Equal(t, 15, retrieved.CurrentBoxes)
	})

	t.Run("decreases stock", func(t *testing.T) {
		supply := createTestSupplyWithBoxes(t, repo, restaurantID, 10)

		err := repo.UpdateStock(context.Background(), supply.ID, -3)
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), supply.ID)
		require.NoError(t, err)
		assert.Equal(t, 7, retrieved.CurrentBoxes)
	})

	t.Run("prevents negative stock", func(t *testing.T) {
		supply := createTestSupplyWithBoxes(t, repo, restaurantID, 5)

		err := repo.UpdateStock(context.Background(), supply.ID, -10)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "insufficient stock")

		retrieved, err := repo.GetByID(context.Background(), supply.ID)
		require.NoError(t, err)
		assert.Equal(t, 5, retrieved.CurrentBoxes)
	})
}

// TestSupplyRepository_GetLowStock tests low stock retrieval
func TestSupplyRepository_GetLowStock(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	_ = createTestSupplyWithStockLevels(t, repo, restaurantID, 20, 5)        // Above minimum
	lowStock := createTestSupplyWithStockLevels(t, repo, restaurantID, 3, 5) // Below minimum
	_ = createTestSupplyWithStockLevels(t, repo, restaurantID, 0, 5)         // Out of stock

	t.Run("returns only low stock supplies", func(t *testing.T) {
		supplies, err := repo.GetLowStock(context.Background(), restaurantID)
		require.NoError(t, err)

		found := false
		for _, s := range supplies {
			if s.ID == lowStock.ID {
				found = true
			}
			assert.LessOrEqual(t, s.CurrentBoxes, s.MinimumAlertBoxes)
		}
		assert.True(t, found, "should find the low stock supply")
	})
}

// TestSupplyRepository_WithTransaction tests transaction support
func TestSupplyRepository_WithTransaction(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewSupplyRepository(db)
	restaurantID := createTestRestaurant(t, db)

	t.Run("commits transaction on success", func(t *testing.T) {
		var createdID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			supply := &domain.Supply{
				RestaurantID: restaurantID,
				Name:         "Transaction Test " + uuid.New().String()[:8],
				Category:     domain.SupplyCategoryCups,
				Unit:         "Case",
				IsActive:     true,
			}
			if err := txRepo.Create(context.Background(), supply); err != nil {
				return err
			}
			createdID = supply.ID
			return nil
		})
		require.NoError(t, err)

		retrieved, err := repo.GetByID(context.Background(), createdID)
		require.NoError(t, err)
		assert.Equal(t, createdID, retrieved.ID)
	})

	t.Run("rolls back transaction on error", func(t *testing.T) {
		var attemptedID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			supply := &domain.Supply{
				RestaurantID: restaurantID,
				Name:         "Rollback Test " + uuid.New().String()[:8],
				Category:     domain.SupplyCategoryCups,
				Unit:         "Case",
				IsActive:     true,
			}
			if err := txRepo.Create(context.Background(), supply); err != nil {
				return err
			}
			attemptedID = supply.ID
			return assert.AnError
		})
		require.Error(t, err)

		_, err = repo.GetByID(context.Background(), attemptedID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "not found")
	})
}

// Helper functions

func createTestSupply(t *testing.T, repo *SupplyRepository, restaurantID uuid.UUID) *domain.Supply {
	return createTestSupplyWithCategory(t, repo, restaurantID, domain.SupplyCategoryCups)
}

func createTestSupplyWithCategory(t *testing.T, repo *SupplyRepository, restaurantID uuid.UUID, category domain.SupplyCategory) *domain.Supply {
	itemsPerUnit := 500
	supply := &domain.Supply{
		RestaurantID:      restaurantID,
		Name:              "Test Supply " + uuid.New().String()[:8],
		Category:          category,
		Unit:              "Case",
		ItemsPerUnit:      &itemsPerUnit,
		CurrentBoxes:      10,
		MinimumAlertBoxes: 3,
		CostPerUnit:       25.00,
		IsActive:          true,
	}
	err := repo.Create(context.Background(), supply)
	require.NoError(t, err)
	return supply
}

func createTestSupplyWithBoxes(t *testing.T, repo *SupplyRepository, restaurantID uuid.UUID, boxes int) *domain.Supply {
	supply := &domain.Supply{
		RestaurantID:      restaurantID,
		Name:              "Test Supply " + uuid.New().String()[:8],
		Category:          domain.SupplyCategoryCups,
		Unit:              "Case",
		CurrentBoxes:      boxes,
		MinimumAlertBoxes: 3,
		CostPerUnit:       25.00,
		IsActive:          true,
	}
	err := repo.Create(context.Background(), supply)
	require.NoError(t, err)
	return supply
}

func createTestSupplyWithStockLevels(t *testing.T, repo *SupplyRepository, restaurantID uuid.UUID, current, minimum int) *domain.Supply {
	supply := &domain.Supply{
		RestaurantID:      restaurantID,
		Name:              "Test Supply " + uuid.New().String()[:8],
		Category:          domain.SupplyCategoryCups,
		Unit:              "Case",
		CurrentBoxes:      current,
		MinimumAlertBoxes: minimum,
		CostPerUnit:       25.00,
		IsActive:          true,
	}
	err := repo.Create(context.Background(), supply)
	require.NoError(t, err)
	return supply
}
