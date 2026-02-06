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

// TestStockMovementRepository_Create tests movement creation
func TestStockMovementRepository_Create(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	userID := createTestUser(t, db, restaurantID)
	ingredient := createTestIngredient(t, ingredientRepo, restaurantID)

	t.Run("creates movement successfully", func(t *testing.T) {
		portions := 50
		cost := 25.50
		movement := &domain.StockMovement{
			RestaurantID:     restaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAdd,
			QuantityPortions: &portions,
			Reason:           domain.ReasonPurchase,
			Notes:            "Purchased from supplier",
			Cost:             &cost,
			PerformedBy:      &userID,
		}

		err := repo.Create(context.Background(), movement)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, movement.ID)
		assert.False(t, movement.CreatedAt.IsZero())
	})

	t.Run("creates movement with reference", func(t *testing.T) {
		portions := 10
		refType := "order"
		refID := uuid.New()
		movement := &domain.StockMovement{
			RestaurantID:     restaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: &portions,
			Reason:           domain.ReasonOrder,
			ReferenceType:    &refType,
			ReferenceID:      &refID,
		}

		err := repo.Create(context.Background(), movement)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, movement.ID)
	})
}

// TestStockMovementRepository_List tests movement listing with filters
func TestStockMovementRepository_List(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	ingredient := createTestIngredient(t, ingredientRepo, restaurantID)

	// Create test movements
	createTestMovement(t, repo, restaurantID, ingredient.ID, domain.MovementTypeAdd, domain.ReasonPurchase)
	createTestMovement(t, repo, restaurantID, ingredient.ID, domain.MovementTypeReduce, domain.ReasonWaste)
	createTestMovement(t, repo, restaurantID, ingredient.ID, domain.MovementTypeAutoDeduct, domain.ReasonOrder)

	t.Run("lists all movements for restaurant", func(t *testing.T) {
		movements, pagination, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
		})
		require.NoError(t, err)
		assert.GreaterOrEqual(t, len(movements), 3)
		assert.NotNil(t, pagination)
		assert.GreaterOrEqual(t, pagination.Total, 3)
	})

	t.Run("filters by movement type", func(t *testing.T) {
		movementType := domain.MovementTypeAdd
		movements, _, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
			MovementType: &movementType,
		})
		require.NoError(t, err)
		for _, m := range movements {
			assert.Equal(t, domain.MovementTypeAdd, m.MovementType)
		}
	})

	t.Run("filters by reason", func(t *testing.T) {
		reason := domain.ReasonOrder
		movements, _, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
			Reason:       &reason,
		})
		require.NoError(t, err)
		for _, m := range movements {
			assert.Equal(t, domain.ReasonOrder, m.Reason)
		}
	})

	t.Run("filters by item", func(t *testing.T) {
		itemType := domain.ItemTypeIngredient
		movements, _, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
			ItemType:     &itemType,
			ItemID:       &ingredient.ID,
		})
		require.NoError(t, err)
		for _, m := range movements {
			assert.Equal(t, ingredient.ID, m.ItemID)
		}
	})

	t.Run("filters by date range", func(t *testing.T) {
		start := time.Now().Add(-1 * time.Hour)
		end := time.Now().Add(1 * time.Hour)
		movements, _, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
			StartDate:    &start,
			EndDate:      &end,
		})
		require.NoError(t, err)
		for _, m := range movements {
			assert.True(t, m.CreatedAt.After(start) || m.CreatedAt.Equal(start))
			assert.True(t, m.CreatedAt.Before(end) || m.CreatedAt.Equal(end))
		}
	})

	t.Run("paginates results", func(t *testing.T) {
		movements, pagination, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: restaurantID,
			Page:         1,
			Limit:        2,
		})
		require.NoError(t, err)
		assert.LessOrEqual(t, len(movements), 2)
		assert.Equal(t, 1, pagination.Page)
		assert.Equal(t, 2, pagination.Limit)
	})

	t.Run("tenant isolation - different restaurant sees no movements", func(t *testing.T) {
		otherRestaurantID := createTestRestaurant(t, db)
		movements, _, err := repo.List(context.Background(), &domain.MovementFilters{
			RestaurantID: otherRestaurantID,
		})
		require.NoError(t, err)
		assert.Empty(t, movements)
	})
}

// TestStockMovementRepository_GetByItem tests movement retrieval by item
func TestStockMovementRepository_GetByItem(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	ingredient1 := createTestIngredient(t, ingredientRepo, restaurantID)
	ingredient2 := createTestIngredient(t, ingredientRepo, restaurantID)

	// Create movements for different ingredients
	createTestMovement(t, repo, restaurantID, ingredient1.ID, domain.MovementTypeAdd, domain.ReasonPurchase)
	createTestMovement(t, repo, restaurantID, ingredient1.ID, domain.MovementTypeReduce, domain.ReasonWaste)
	createTestMovement(t, repo, restaurantID, ingredient2.ID, domain.MovementTypeAdd, domain.ReasonPurchase)

	t.Run("retrieves movements for specific item", func(t *testing.T) {
		movements, err := repo.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredient1.ID, 10)
		require.NoError(t, err)
		assert.GreaterOrEqual(t, len(movements), 2)
		for _, m := range movements {
			assert.Equal(t, ingredient1.ID, m.ItemID)
		}
	})

	t.Run("respects limit", func(t *testing.T) {
		movements, err := repo.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredient1.ID, 1)
		require.NoError(t, err)
		assert.LessOrEqual(t, len(movements), 1)
	})

	t.Run("returns empty for non-existent item", func(t *testing.T) {
		movements, err := repo.GetByItem(context.Background(), domain.ItemTypeIngredient, uuid.New(), 10)
		require.NoError(t, err)
		assert.Empty(t, movements)
	})
}

// TestStockMovementRepository_GetByReference tests retrieval by reference
func TestStockMovementRepository_GetByReference(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	ingredient := createTestIngredient(t, ingredientRepo, restaurantID)

	// Create test order ID
	orderID := uuid.New()
	refType := "ORDER"

	t.Run("retrieves movements by reference", func(t *testing.T) {
		// Create multiple movements for the same order
		portions1 := 5
		movement1 := &domain.StockMovement{
			RestaurantID:     restaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: &portions1,
			Reason:           domain.ReasonOrder,
			ReferenceType:    &refType,
			ReferenceID:      &orderID,
			Notes:            "Order test 1",
		}
		err := repo.Create(context.Background(), movement1)
		require.NoError(t, err)

		portions2 := 3
		movement2 := &domain.StockMovement{
			RestaurantID:     restaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAutoDeduct,
			QuantityPortions: &portions2,
			Reason:           domain.ReasonOrder,
			ReferenceType:    &refType,
			ReferenceID:      &orderID,
			Notes:            "Order test 2",
		}
		err = repo.Create(context.Background(), movement2)
		require.NoError(t, err)

		// Retrieve movements by reference
		movements, err := repo.GetByReference(context.Background(), "ORDER", orderID)
		require.NoError(t, err)
		assert.Len(t, movements, 2)

		// Verify order (should be by created_at ASC)
		for _, m := range movements {
			assert.Equal(t, orderID, *m.ReferenceID)
			assert.Equal(t, "ORDER", *m.ReferenceType)
			assert.Equal(t, domain.MovementTypeAutoDeduct, m.MovementType)
		}
	})

	t.Run("returns empty for non-existent reference", func(t *testing.T) {
		movements, err := repo.GetByReference(context.Background(), "ORDER", uuid.New())
		require.NoError(t, err)
		assert.Empty(t, movements)
	})

	t.Run("filters by reference type", func(t *testing.T) {
		// Create movement with different reference type
		anotherID := uuid.New()
		refType2 := "PURCHASE_ORDER"
		portions := 10
		movement := &domain.StockMovement{
			RestaurantID:     restaurantID,
			ItemType:         domain.ItemTypeIngredient,
			ItemID:           ingredient.ID,
			MovementType:     domain.MovementTypeAdd,
			QuantityPortions: &portions,
			Reason:           domain.ReasonPurchase,
			ReferenceType:    &refType2,
			ReferenceID:      &anotherID,
		}
		err := repo.Create(context.Background(), movement)
		require.NoError(t, err)

		// Should not find ORDER movements for PURCHASE_ORDER type
		movements, err := repo.GetByReference(context.Background(), "ORDER", anotherID)
		require.NoError(t, err)
		assert.Empty(t, movements)

		// Should find PURCHASE_ORDER movements
		movements, err = repo.GetByReference(context.Background(), "PURCHASE_ORDER", anotherID)
		require.NoError(t, err)
		assert.Len(t, movements, 1)
	})
}

// TestStockMovementRepository_WithTransaction tests transaction support
func TestStockMovementRepository_WithTransaction(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	repo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	ingredient := createTestIngredient(t, ingredientRepo, restaurantID)

	t.Run("commits transaction on success", func(t *testing.T) {
		var createdID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			portions := 100
			movement := &domain.StockMovement{
				RestaurantID:     restaurantID,
				ItemType:         domain.ItemTypeIngredient,
				ItemID:           ingredient.ID,
				MovementType:     domain.MovementTypeAdd,
				QuantityPortions: &portions,
				Reason:           domain.ReasonPurchase,
			}
			if err := txRepo.Create(context.Background(), movement); err != nil {
				return err
			}
			createdID = movement.ID
			return nil
		})
		require.NoError(t, err)

		// Verify movement exists
		movements, err := repo.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredient.ID, 100)
		require.NoError(t, err)
		found := false
		for _, m := range movements {
			if m.ID == createdID {
				found = true
				break
			}
		}
		assert.True(t, found, "movement should exist after commit")
	})

	t.Run("rolls back transaction on error", func(t *testing.T) {
		var attemptedID uuid.UUID

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txRepo := repo.WithTx(tx)
			portions := 50
			movement := &domain.StockMovement{
				RestaurantID:     restaurantID,
				ItemType:         domain.ItemTypeIngredient,
				ItemID:           ingredient.ID,
				MovementType:     domain.MovementTypeAdd,
				QuantityPortions: &portions,
				Reason:           domain.ReasonPurchase,
			}
			if err := txRepo.Create(context.Background(), movement); err != nil {
				return err
			}
			attemptedID = movement.ID
			return assert.AnError
		})
		require.Error(t, err)

		// Verify movement does not exist
		movements, err := repo.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredient.ID, 100)
		require.NoError(t, err)
		for _, m := range movements {
			assert.NotEqual(t, attemptedID, m.ID, "movement should not exist after rollback")
		}
	})
}

// TestStockMovementRepository_AtomicStockUpdateWithMovement tests atomic operations
func TestStockMovementRepository_AtomicStockUpdateWithMovement(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping integration test")
	}

	db := setupTestDB(t)
	movementRepo := NewStockMovementRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	restaurantID := createTestRestaurant(t, db)
	ingredient := createTestIngredient(t, ingredientRepo, restaurantID)

	initialPortions := ingredient.CurrentPortions

	t.Run("updates stock and creates movement atomically", func(t *testing.T) {
		addPortions := 100

		err := db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txIngredientRepo := ingredientRepo.WithTx(tx)
			txMovementRepo := movementRepo.WithTx(tx)

			// Update stock
			if err := txIngredientRepo.UpdateStock(context.Background(), ingredient.ID, addPortions); err != nil {
				return err
			}

			// Create movement record
			movement := &domain.StockMovement{
				RestaurantID:     restaurantID,
				ItemType:         domain.ItemTypeIngredient,
				ItemID:           ingredient.ID,
				MovementType:     domain.MovementTypeAdd,
				QuantityPortions: &addPortions,
				Reason:           domain.ReasonPurchase,
				Notes:            "Atomic update test",
			}
			return txMovementRepo.Create(context.Background(), movement)
		})
		require.NoError(t, err)

		// Verify both changes committed
		updatedIngredient, err := ingredientRepo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, initialPortions+addPortions, updatedIngredient.CurrentPortions)

		movements, err := movementRepo.GetByItem(context.Background(), domain.ItemTypeIngredient, ingredient.ID, 10)
		require.NoError(t, err)
		assert.NotEmpty(t, movements)
	})

	t.Run("rolls back both changes on failure", func(t *testing.T) {
		currentIngredient, err := ingredientRepo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		beforePortions := currentIngredient.CurrentPortions

		addPortions := 50

		err = db.InTransaction(context.Background(), func(tx *sqlx.Tx) error {
			txIngredientRepo := ingredientRepo.WithTx(tx)
			txMovementRepo := movementRepo.WithTx(tx)

			// Update stock
			if err := txIngredientRepo.UpdateStock(context.Background(), ingredient.ID, addPortions); err != nil {
				return err
			}

			// Create movement record
			movement := &domain.StockMovement{
				RestaurantID:     restaurantID,
				ItemType:         domain.ItemTypeIngredient,
				ItemID:           ingredient.ID,
				MovementType:     domain.MovementTypeAdd,
				QuantityPortions: &addPortions,
				Reason:           domain.ReasonPurchase,
			}
			if err := txMovementRepo.Create(context.Background(), movement); err != nil {
				return err
			}

			// Simulate failure
			return assert.AnError
		})
		require.Error(t, err)

		// Verify stock unchanged
		unchangedIngredient, err := ingredientRepo.GetByID(context.Background(), ingredient.ID)
		require.NoError(t, err)
		assert.Equal(t, beforePortions, unchangedIngredient.CurrentPortions)
	})
}

// Helper functions

func createTestMovement(t *testing.T, repo *StockMovementRepository, restaurantID, itemID uuid.UUID, movementType domain.MovementType, reason domain.MovementReason) *domain.StockMovement {
	t.Helper()

	portions := 10
	movement := &domain.StockMovement{
		RestaurantID:     restaurantID,
		ItemType:         domain.ItemTypeIngredient,
		ItemID:           itemID,
		MovementType:     movementType,
		QuantityPortions: &portions,
		Reason:           reason,
		Notes:            "Test movement",
	}
	err := repo.Create(context.Background(), movement)
	require.NoError(t, err)
	return movement
}
