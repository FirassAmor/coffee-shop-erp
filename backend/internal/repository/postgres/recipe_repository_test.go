package postgres

import (
	"context"
	"testing"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRecipeRepository_AssignIngredients(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ingredientRepo := NewIngredientRepository(db)

	ctx := context.Background()

	// Setup: Create test restaurant, menu category, menu item, and ingredients
	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)
	ingredientID1 := createRecipeTestIngredient(t, db, restaurantID, "Espresso Beans")
	ingredientID2 := createRecipeTestIngredient(t, db, restaurantID, "Milk")

	t.Run("assigns ingredients to menu item", func(t *testing.T) {
		ingredients := []*domain.MenuItemIngredient{
			{
				MenuItemID:       menuItemID,
				IngredientID:     ingredientID1,
				PortionsRequired: 2,
				IsOptional:       false,
			},
			{
				MenuItemID:       menuItemID,
				IngredientID:     ingredientID2,
				PortionsRequired: 10,
				IsOptional:       false,
			},
		}

		err := repo.AssignIngredients(ctx, menuItemID, ingredients)
		require.NoError(t, err)

		// Verify
		recipe, err := repo.GetRecipe(ctx, menuItemID)
		require.NoError(t, err)
		assert.Len(t, recipe.Ingredients, 2)
	})

	t.Run("replaces existing ingredients", func(t *testing.T) {
		// Assign initial ingredients
		initial := []*domain.MenuItemIngredient{
			{MenuItemID: menuItemID, IngredientID: ingredientID1, PortionsRequired: 1},
		}
		err := repo.AssignIngredients(ctx, menuItemID, initial)
		require.NoError(t, err)

		// Replace with different ingredient
		replacement := []*domain.MenuItemIngredient{
			{MenuItemID: menuItemID, IngredientID: ingredientID2, PortionsRequired: 5},
		}
		err = repo.AssignIngredients(ctx, menuItemID, replacement)
		require.NoError(t, err)

		// Verify only new ingredient exists
		recipe, err := repo.GetRecipe(ctx, menuItemID)
		require.NoError(t, err)
		assert.Len(t, recipe.Ingredients, 1)
		assert.Equal(t, ingredientID2, recipe.Ingredients[0].Ingredient.ID)
	})

	_ = ingredientRepo // prevent unused variable warning
}

func TestRecipeRepository_AddIngredient(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ctx := context.Background()

	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)
	ingredientID := createRecipeTestIngredient(t, db, restaurantID, "Sugar")

	t.Run("adds ingredient to recipe", func(t *testing.T) {
		ingredient := &domain.MenuItemIngredient{
			MenuItemID:       menuItemID,
			IngredientID:     ingredientID,
			PortionsRequired: 1,
			IsOptional:       true,
		}

		err := repo.AddIngredient(ctx, ingredient)
		require.NoError(t, err)
		assert.NotEqual(t, uuid.Nil, ingredient.ID)

		// Verify
		recipe, err := repo.GetRecipe(ctx, menuItemID)
		require.NoError(t, err)
		assert.Len(t, recipe.Ingredients, 1)
		assert.True(t, recipe.Ingredients[0].IsOptional)
	})

	t.Run("updates existing ingredient on conflict", func(t *testing.T) {
		// Add with 1 portion
		ingredient := &domain.MenuItemIngredient{
			MenuItemID:       menuItemID,
			IngredientID:     ingredientID,
			PortionsRequired: 1,
		}
		err := repo.AddIngredient(ctx, ingredient)
		require.NoError(t, err)

		// Add again with 5 portions (upsert)
		ingredient.PortionsRequired = 5
		err = repo.AddIngredient(ctx, ingredient)
		require.NoError(t, err)

		// Verify updated
		recipe, err := repo.GetRecipe(ctx, menuItemID)
		require.NoError(t, err)
		assert.Equal(t, 5, recipe.Ingredients[0].PortionsRequired)
	})
}

func TestRecipeRepository_RemoveIngredient(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ctx := context.Background()

	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)
	ingredientID := createRecipeTestIngredient(t, db, restaurantID, "Chocolate")

	t.Run("removes ingredient from recipe", func(t *testing.T) {
		// First add
		ingredient := &domain.MenuItemIngredient{
			MenuItemID:       menuItemID,
			IngredientID:     ingredientID,
			PortionsRequired: 2,
		}
		err := repo.AddIngredient(ctx, ingredient)
		require.NoError(t, err)

		// Then remove
		err = repo.RemoveIngredient(ctx, menuItemID, ingredientID)
		require.NoError(t, err)

		// Verify removed
		recipe, err := repo.GetRecipe(ctx, menuItemID)
		require.NoError(t, err)
		assert.Len(t, recipe.Ingredients, 0)
	})

	t.Run("returns error for non-existent ingredient", func(t *testing.T) {
		err := repo.RemoveIngredient(ctx, menuItemID, uuid.New())
		assert.Equal(t, domain.ErrRecipeNotFound, err)
	})
}

func TestRecipeRepository_CalculateCanMake(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ingredientRepo := NewIngredientRepository(db)
	ctx := context.Background()

	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)

	t.Run("returns unlimited for items without recipe", func(t *testing.T) {
		result, err := repo.CalculateCanMake(ctx, menuItemID)
		require.NoError(t, err)
		assert.True(t, result.IsUnlimited)
		assert.Equal(t, 999999, result.CanMake)
	})

	t.Run("calculates can make based on limiting ingredient", func(t *testing.T) {
		// Create ingredients with different stock levels
		coffeeID := createRecipeTestIngredientWithStock(t, db, restaurantID, "Coffee", 100)
		milkID := createRecipeTestIngredientWithStock(t, db, restaurantID, "Milk", 50)

		// Assign recipe: 2 portions coffee, 10 portions milk
		ingredients := []*domain.MenuItemIngredient{
			{MenuItemID: menuItemID, IngredientID: coffeeID, PortionsRequired: 2},
			{MenuItemID: menuItemID, IngredientID: milkID, PortionsRequired: 10},
		}
		err := repo.AssignIngredients(ctx, menuItemID, ingredients)
		require.NoError(t, err)

		result, err := repo.CalculateCanMake(ctx, menuItemID)
		require.NoError(t, err)

		// Milk is limiting: 50 / 10 = 5 can make
		assert.Equal(t, 5, result.CanMake)
		assert.NotNil(t, result.LimitingFactor)
		assert.Equal(t, "Milk", result.LimitingFactor.IngredientName)
	})

	t.Run("ignores optional ingredients in calculation", func(t *testing.T) {
		newMenuItemID := createRecipeTestMenuItem(t, db, categoryID)
		coffeeID := createRecipeTestIngredientWithStock(t, db, restaurantID, "Coffee2", 100)
		optionalID := createRecipeTestIngredientWithStock(t, db, restaurantID, "Optional", 5)

		ingredients := []*domain.MenuItemIngredient{
			{MenuItemID: newMenuItemID, IngredientID: coffeeID, PortionsRequired: 10, IsOptional: false},
			{MenuItemID: newMenuItemID, IngredientID: optionalID, PortionsRequired: 10, IsOptional: true},
		}
		err := repo.AssignIngredients(ctx, newMenuItemID, ingredients)
		require.NoError(t, err)

		result, err := repo.CalculateCanMake(ctx, newMenuItemID)
		require.NoError(t, err)

		// Should be 10 (based on Coffee2: 100/10), not 0 (based on Optional: 5/10)
		assert.Equal(t, 10, result.CanMake)
	})

	_ = ingredientRepo
}

func TestRecipeRepository_CheckStockForOrder(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ctx := context.Background()

	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)
	ingredientID := createRecipeTestIngredientWithStock(t, db, restaurantID, "Ingredient", 100)

	// Setup recipe
	ingredients := []*domain.MenuItemIngredient{
		{MenuItemID: menuItemID, IngredientID: ingredientID, PortionsRequired: 10},
	}
	err := repo.AssignIngredients(ctx, menuItemID, ingredients)
	require.NoError(t, err)

	t.Run("can fulfill order with sufficient stock", func(t *testing.T) {
		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 5}, // needs 50 portions
		}

		result, err := repo.CheckStockForOrder(ctx, items)
		require.NoError(t, err)
		assert.True(t, result.CanFulfill)
		assert.Len(t, result.InsufficientIngredients, 0)
	})

	t.Run("cannot fulfill order with insufficient stock", func(t *testing.T) {
		items := []*domain.OrderItemCheck{
			{MenuItemID: menuItemID, Quantity: 20}, // needs 200 portions, only 100 available
		}

		result, err := repo.CheckStockForOrder(ctx, items)
		require.NoError(t, err)
		assert.False(t, result.CanFulfill)
		assert.Len(t, result.InsufficientIngredients, 1)
		assert.Equal(t, 100, result.InsufficientIngredients[0].Shortage)
	})
}

func TestRecipeRepository_OptionIngredients(t *testing.T) {
	db := setupTestDB(t)
	defer cleanupRecipeTestDB(t, db)

	repo := NewRecipeRepository(db)
	ctx := context.Background()

	restaurantID := createTestRestaurant(t, db)
	categoryID := createRecipeTestMenuCategory(t, db, restaurantID)
	menuItemID := createRecipeTestMenuItem(t, db, categoryID)
	optionID := createRecipeTestMenuOption(t, db, menuItemID)
	ingredientID := createRecipeTestIngredient(t, db, restaurantID, "Extra Milk")

	t.Run("assigns option ingredients", func(t *testing.T) {
		optionIngredients := []*domain.OptionIngredient{
			{
				OptionID:           optionID,
				IngredientID:       ingredientID,
				PortionsAdjustment: 5, // Add 5 more portions
			},
		}

		err := repo.AssignOptionIngredients(ctx, optionID, optionIngredients)
		require.NoError(t, err)

		// Verify
		retrieved, err := repo.GetOptionIngredients(ctx, optionID)
		require.NoError(t, err)
		assert.Len(t, retrieved, 1)
		assert.Equal(t, 5, retrieved[0].PortionsAdjustment)
	})

	t.Run("adds single option ingredient", func(t *testing.T) {
		newOptionID := createRecipeTestMenuOption(t, db, menuItemID)
		oi := &domain.OptionIngredient{
			OptionID:           newOptionID,
			IngredientID:       ingredientID,
			PortionsAdjustment: -2, // Reduce portions
		}

		err := repo.AddOptionIngredient(ctx, oi)
		require.NoError(t, err)

		retrieved, err := repo.GetOptionIngredients(ctx, newOptionID)
		require.NoError(t, err)
		assert.Len(t, retrieved, 1)
		assert.Equal(t, -2, retrieved[0].PortionsAdjustment)
	})
}

// Helper functions for recipe repository tests
// Note: createTestRestaurant is defined in test_helpers_test.go

func createRecipeTestMenuCategory(t *testing.T, db *DB, restaurantID uuid.UUID) uuid.UUID {
	t.Helper()
	id := uuid.New()
	_, err := db.DB.Exec(`
		INSERT INTO menu_categories (id, restaurant_id, name, sort_order, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, 1, true, NOW(), NOW())
	`, id, restaurantID, "Test Category "+id.String()[:8])
	require.NoError(t, err)
	return id
}

func createRecipeTestMenuItem(t *testing.T, db *DB, categoryID uuid.UUID) uuid.UUID {
	t.Helper()
	id := uuid.New()
	_, err := db.DB.Exec(`
		INSERT INTO menu_items (id, category_id, name, price, sort_order, is_available, is_featured, created_at, updated_at)
		VALUES ($1, $2, $3, 500, 1, true, false, NOW(), NOW())
	`, id, categoryID, "Test Item "+id.String()[:8])
	require.NoError(t, err)
	return id
}

func createRecipeTestMenuOption(t *testing.T, db *DB, menuItemID uuid.UUID) uuid.UUID {
	t.Helper()
	id := uuid.New()
	_, err := db.DB.Exec(`
		INSERT INTO menu_item_options (id, item_id, name, price, is_multiple, max_quantity, is_available, sort_order, created_at, updated_at)
		VALUES ($1, $2, $3, 100, false, 1, true, 1, NOW(), NOW())
	`, id, menuItemID, "Test Option "+id.String()[:8])
	require.NoError(t, err)
	return id
}

func createRecipeTestIngredient(t *testing.T, db *DB, restaurantID uuid.UUID, name string) uuid.UUID {
	t.Helper()
	return createRecipeTestIngredientWithStock(t, db, restaurantID, name, 1000)
}

func createRecipeTestIngredientWithStock(t *testing.T, db *DB, restaurantID uuid.UUID, name string, portions int) uuid.UUID {
	t.Helper()
	id := uuid.New()
	_, err := db.DB.Exec(`
		INSERT INTO ingredients (
			id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			current_portions, minimum_alert_portions, cost_per_unit, is_active, created_at, updated_at
		) VALUES ($1, $2, $3, 'OTHER', 'Piece', 100, $4, 10, 10.00, true, NOW(), NOW())
	`, id, restaurantID, name+"-"+id.String()[:8], portions)
	require.NoError(t, err)
	return id
}

func cleanupRecipeTestDB(t *testing.T, db *DB) {
	t.Helper()
	// Clean up in reverse order of dependencies
	tables := []string{
		"option_ingredients",
		"menu_item_ingredients",
		"menu_item_options",
		"menu_item_variants",
		"menu_items",
		"menu_categories",
		"ingredients",
		"restaurants",
	}
	for _, table := range tables {
		_, _ = db.DB.Exec("DELETE FROM " + table + " WHERE created_at > NOW() - INTERVAL '1 hour'")
	}
}
