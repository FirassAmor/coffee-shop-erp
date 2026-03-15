package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// RecipeRepositoryTx extends domain.RecipeRepository with transaction support.
type RecipeRepositoryTx interface {
	domain.RecipeRepository
	WithTx(tx *sqlx.Tx) domain.RecipeRepository
}

// RecipeRepository implements domain.RecipeRepository.
type RecipeRepository struct {
	db   *DB
	exec Executor
}

// NewRecipeRepository creates a new RecipeRepository.
func NewRecipeRepository(db *DB) *RecipeRepository {
	return &RecipeRepository{db: db, exec: db.DB}
}

// WithTx returns a new repository that uses the given transaction.
func (r *RecipeRepository) WithTx(tx *sqlx.Tx) domain.RecipeRepository {
	return &RecipeRepository{db: r.db, exec: tx}
}

// AssignIngredients assigns ingredients to a menu item, replacing any existing recipe.
func (r *RecipeRepository) AssignIngredients(ctx context.Context, menuItemID uuid.UUID, ingredients []*domain.MenuItemIngredient) error { //nolint:gocognit
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// Start transaction if not already in one
	tx, isTx := r.exec.(*sqlx.Tx)
	if !isTx {
		var err error
		tx, err = r.db.DB.BeginTxx(ctx, nil)
		if err != nil {
			return fmt.Errorf("failed to begin transaction: %w", err)
		}
		defer func() {
			if err != nil {
				if rbErr := tx.Rollback(); rbErr != nil {
					// rollback failed; original error takes precedence
					_ = rbErr
				}
			}
		}()
	}

	// Delete existing ingredients
	_, err := tx.ExecContext(ctx, `DELETE FROM menu_item_ingredients WHERE menu_item_id = $1`, menuItemID)
	if err != nil {
		return fmt.Errorf("failed to delete existing ingredients: %w", err)
	}

	// Insert new ingredients
	if len(ingredients) > 0 {
		query := `
			INSERT INTO menu_item_ingredients (id, menu_item_id, ingredient_id, portions_required, is_optional, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
		`
		now := time.Now()
		for _, ing := range ingredients {
			if ing.ID == uuid.Nil {
				ing.ID = uuid.New()
			}
			ing.CreatedAt = now
			ing.UpdatedAt = now

			_, err = tx.ExecContext(ctx, query,
				ing.ID,
				menuItemID,
				ing.IngredientID,
				ing.PortionsRequired,
				ing.IsOptional,
				ing.CreatedAt,
				ing.UpdatedAt,
			)
			if err != nil {
				return fmt.Errorf("failed to insert ingredient: %w", err)
			}
		}
	}

	// Commit if we started the transaction
	if !isTx {
		if err = tx.Commit(); err != nil {
			return fmt.Errorf("failed to commit transaction: %w", err)
		}
	}

	return nil
}

// AddIngredient adds a single ingredient to a menu item recipe.
func (r *RecipeRepository) AddIngredient(ctx context.Context, ingredient *domain.MenuItemIngredient) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if ingredient.ID == uuid.Nil {
		ingredient.ID = uuid.New()
	}

	query := `
		INSERT INTO menu_item_ingredients (id, menu_item_id, ingredient_id, portions_required, is_optional, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (menu_item_id, ingredient_id) DO UPDATE SET
			portions_required = EXCLUDED.portions_required,
			is_optional = EXCLUDED.is_optional,
			updated_at = EXCLUDED.updated_at
	`

	now := time.Now()
	ingredient.CreatedAt = now
	ingredient.UpdatedAt = now

	_, err := r.exec.ExecContext(ctx, query,
		ingredient.ID,
		ingredient.MenuItemID,
		ingredient.IngredientID,
		ingredient.PortionsRequired,
		ingredient.IsOptional,
		ingredient.CreatedAt,
		ingredient.UpdatedAt,
	)
	if err != nil {
		return fmt.Errorf("failed to add ingredient: %w", err)
	}

	return nil
}

// UpdateIngredient updates the portions required for an ingredient in a recipe.
func (r *RecipeRepository) UpdateIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID, portionsRequired int, isOptional bool) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE menu_item_ingredients 
		SET portions_required = $1, is_optional = $2, updated_at = $3
		WHERE menu_item_id = $4 AND ingredient_id = $5
	`

	result, err := r.exec.ExecContext(ctx, query, portionsRequired, isOptional, time.Now(), menuItemID, ingredientID)
	if err != nil {
		return fmt.Errorf("failed to update ingredient: %w", err)
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("failed to check rows affected: %w", err)
	}
	if rows == 0 {
		return domain.ErrRecipeNotFound
	}

	return nil
}

// RemoveIngredient removes an ingredient from a menu item recipe.
func (r *RecipeRepository) RemoveIngredient(ctx context.Context, menuItemID, ingredientID uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	result, err := r.exec.ExecContext(ctx,
		`DELETE FROM menu_item_ingredients WHERE menu_item_id = $1 AND ingredient_id = $2`,
		menuItemID, ingredientID,
	)
	if err != nil {
		return fmt.Errorf("failed to remove ingredient: %w", err)
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return fmt.Errorf("failed to check rows affected: %w", err)
	}
	if rows == 0 {
		return domain.ErrRecipeNotFound
	}

	return nil
}

// GetRecipe retrieves the complete recipe for a menu item.
func (r *RecipeRepository) GetRecipe(ctx context.Context, menuItemID uuid.UUID) (*domain.Recipe, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// Get menu item name
	var menuItemName string
	err := r.exec.QueryRowxContext(ctx,
		`SELECT name FROM menu_items WHERE id = $1 AND deleted_at IS NULL`,
		menuItemID,
	).Scan(&menuItemName)
	if stderrors.Is(err, sql.ErrNoRows) {
		return nil, domain.ErrRecipeNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("failed to get menu item: %w", err)
	}

	// Get recipe ingredients with ingredient details
	query := `
		SELECT 
			mii.id, mii.menu_item_id, mii.ingredient_id, mii.portions_required, mii.is_optional,
			mii.created_at, mii.updated_at,
			i.id as "ingredient.id",
			i.restaurant_id as "ingredient.restaurant_id",
			i.name as "ingredient.name",
			i.category as "ingredient.category",
			i.purchase_unit as "ingredient.purchase_unit",
			i.portions_per_unit as "ingredient.portions_per_unit",
			i.current_portions as "ingredient.current_portions",
			i.minimum_alert_portions as "ingredient.minimum_alert_portions",
			i.cost_per_unit as "ingredient.cost_per_unit",
			i.is_active as "ingredient.is_active"
		FROM menu_item_ingredients mii
		JOIN ingredients i ON i.id = mii.ingredient_id AND i.deleted_at IS NULL
		WHERE mii.menu_item_id = $1
		ORDER BY mii.created_at
	`

	rows, err := r.exec.QueryxContext(ctx, query, menuItemID)
	if err != nil {
		return nil, fmt.Errorf("failed to get recipe: %w", err)
	}
	defer rows.Close()

	recipe := &domain.Recipe{
		MenuItemID:   menuItemID,
		MenuItemName: menuItemName,
		Ingredients:  []*domain.RecipeIngredient{},
	}

	for rows.Next() {
		var mii domain.MenuItemIngredient
		var ing domain.Ingredient

		err = rows.Scan(
			&mii.ID, &mii.MenuItemID, &mii.IngredientID, &mii.PortionsRequired, &mii.IsOptional,
			&mii.CreatedAt, &mii.UpdatedAt,
			&ing.ID, &ing.RestaurantID, &ing.Name, &ing.Category, &ing.PurchaseUnit,
			&ing.PortionsPerUnit, &ing.CurrentPortions, &ing.MinimumAlertPortions,
			&ing.CostPerUnit, &ing.IsActive,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan recipe ingredient: %w", err)
		}

		recipe.Ingredients = append(recipe.Ingredients, &domain.RecipeIngredient{
			Ingredient:       &ing,
			PortionsRequired: mii.PortionsRequired,
			IsOptional:       mii.IsOptional,
		})
	}

	if err = rows.Err(); err != nil {
		return nil, fmt.Errorf("error iterating recipe rows: %w", err)
	}

	return recipe, nil
}

// GetMenuItemIngredients retrieves the raw ingredient assignments for a menu item.
func (r *RecipeRepository) GetMenuItemIngredients(ctx context.Context, menuItemID uuid.UUID) ([]*domain.MenuItemIngredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var ingredients []*domain.MenuItemIngredient
	err := r.exec.SelectContext(ctx, &ingredients,
		`SELECT id, menu_item_id, ingredient_id, portions_required, is_optional, created_at, updated_at
		 FROM menu_item_ingredients 
		 WHERE menu_item_id = $1
		 ORDER BY created_at`,
		menuItemID,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to get menu item ingredients: %w", err)
	}

	return ingredients, nil
}

// AssignOptionIngredients assigns ingredients to an option, replacing any existing.
func (r *RecipeRepository) AssignOptionIngredients(ctx context.Context, optionID uuid.UUID, ingredients []*domain.OptionIngredient) error { //nolint:gocognit
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	tx, isTx := r.exec.(*sqlx.Tx)
	if !isTx {
		var err error
		tx, err = r.db.DB.BeginTxx(ctx, nil)
		if err != nil {
			return fmt.Errorf("failed to begin transaction: %w", err)
		}
		defer func() {
			if err != nil {
				if rbErr := tx.Rollback(); rbErr != nil {
					// rollback failed; original error takes precedence
					_ = rbErr
				}
			}
		}()
	}

	// Delete existing
	_, err := tx.ExecContext(ctx, `DELETE FROM option_ingredients WHERE option_id = $1`, optionID)
	if err != nil {
		return fmt.Errorf("failed to delete existing option ingredients: %w", err)
	}

	// Insert new
	if len(ingredients) > 0 {
		query := `
			INSERT INTO option_ingredients (id, option_id, ingredient_id, portions_adjustment, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6)
		`
		now := time.Now()
		for _, ing := range ingredients {
			if ing.ID == uuid.Nil {
				ing.ID = uuid.New()
			}
			ing.CreatedAt = now
			ing.UpdatedAt = now

			_, err = tx.ExecContext(ctx, query,
				ing.ID, optionID, ing.IngredientID, ing.PortionsAdjustment, ing.CreatedAt, ing.UpdatedAt,
			)
			if err != nil {
				return fmt.Errorf("failed to insert option ingredient: %w", err)
			}
		}
	}

	if !isTx {
		if err = tx.Commit(); err != nil {
			return fmt.Errorf("failed to commit transaction: %w", err)
		}
	}

	return nil
}

// AddOptionIngredient adds a single ingredient adjustment to an option.
func (r *RecipeRepository) AddOptionIngredient(ctx context.Context, ingredient *domain.OptionIngredient) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if ingredient.ID == uuid.Nil {
		ingredient.ID = uuid.New()
	}

	query := `
		INSERT INTO option_ingredients (id, option_id, ingredient_id, portions_adjustment, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (option_id, ingredient_id) DO UPDATE SET
			portions_adjustment = EXCLUDED.portions_adjustment,
			updated_at = EXCLUDED.updated_at
	`

	now := time.Now()
	ingredient.CreatedAt = now
	ingredient.UpdatedAt = now

	_, err := r.exec.ExecContext(ctx, query,
		ingredient.ID, ingredient.OptionID, ingredient.IngredientID,
		ingredient.PortionsAdjustment, ingredient.CreatedAt, ingredient.UpdatedAt,
	)
	if err != nil {
		return fmt.Errorf("failed to add option ingredient: %w", err)
	}

	return nil
}

// RemoveOptionIngredient removes an ingredient adjustment from an option.
func (r *RecipeRepository) RemoveOptionIngredient(ctx context.Context, optionID, ingredientID uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	_, err := r.exec.ExecContext(ctx,
		`DELETE FROM option_ingredients WHERE option_id = $1 AND ingredient_id = $2`,
		optionID, ingredientID,
	)
	if err != nil {
		return fmt.Errorf("failed to remove option ingredient: %w", err)
	}

	return nil
}

// GetOptionIngredients retrieves the ingredient adjustments for an option.
func (r *RecipeRepository) GetOptionIngredients(ctx context.Context, optionID uuid.UUID) ([]*domain.OptionIngredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var ingredients []*domain.OptionIngredient
	err := r.exec.SelectContext(ctx, &ingredients,
		`SELECT id, option_id, ingredient_id, portions_adjustment, created_at, updated_at
		 FROM option_ingredients WHERE option_id = $1`,
		optionID,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to get option ingredients: %w", err)
	}

	return ingredients, nil
}

// CalculateCanMake calculates how many servings of a menu item can be made.
func (r *RecipeRepository) CalculateCanMake(ctx context.Context, menuItemID uuid.UUID) (*domain.CanMakeResult, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		WITH recipe AS (
			SELECT 
				mii.ingredient_id,
				mii.portions_required,
				mii.is_optional,
				i.name as ingredient_name,
				i.current_portions
			FROM menu_item_ingredients mii
			JOIN ingredients i ON i.id = mii.ingredient_id AND i.deleted_at IS NULL
			WHERE mii.menu_item_id = $1
			  AND mii.is_optional = false
		),
		can_make_per_ingredient AS (
			SELECT 
				ingredient_id,
				ingredient_name,
				portions_required,
				current_portions,
				CASE 
					WHEN portions_required > 0 THEN FLOOR(current_portions::NUMERIC / portions_required)
					ELSE 999999
				END as can_make
			FROM recipe
		)
		SELECT 
			ingredient_id,
			ingredient_name,
			portions_required,
			current_portions,
			can_make
		FROM can_make_per_ingredient
		ORDER BY can_make ASC
		LIMIT 1
	`

	type resultRow struct {
		IngredientID     uuid.UUID `db:"ingredient_id"`
		IngredientName   string    `db:"ingredient_name"`
		PortionsRequired int       `db:"portions_required"`
		CurrentPortions  int       `db:"current_portions"`
		CanMake          int       `db:"can_make"`
	}

	var row resultRow
	err := r.exec.QueryRowxContext(ctx, query, menuItemID).Scan(
		&row.IngredientID, &row.IngredientName, &row.PortionsRequired,
		&row.CurrentPortions, &row.CanMake,
	)

	if stderrors.Is(err, sql.ErrNoRows) {
		// No recipe defined - can make unlimited
		return &domain.CanMakeResult{
			MenuItemID:  menuItemID,
			CanMake:     999999,
			IsUnlimited: true,
		}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("failed to calculate can make: %w", err)
	}

	// Get all required portions for the response
	requiredPortions := make(map[uuid.UUID]int)
	rows, err := r.exec.QueryxContext(ctx,
		`SELECT ingredient_id, portions_required FROM menu_item_ingredients 
		 WHERE menu_item_id = $1 AND is_optional = false`,
		menuItemID,
	)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var ingID uuid.UUID
			var portions int
			if err := rows.Scan(&ingID, &portions); err == nil {
				requiredPortions[ingID] = portions
			}
		}
	}

	result := &domain.CanMakeResult{
		MenuItemID:       menuItemID,
		CanMake:          row.CanMake,
		RequiredPortions: requiredPortions,
		LimitingFactor: &domain.LimitingFactor{
			IngredientID:   row.IngredientID,
			IngredientName: row.IngredientName,
			Available:      row.CurrentPortions,
			RequiredPer:    row.PortionsRequired,
		},
	}

	return result, nil
}

// CalculateCanMakeAll calculates can-make for all menu items in a restaurant.
func (r *RecipeRepository) CalculateCanMakeAll(ctx context.Context, restaurantID uuid.UUID) (*domain.BulkCanMakeResult, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// Get all menu items for the restaurant
	query := `
		SELECT mi.id, mi.name
		FROM menu_items mi
		JOIN menu_categories mc ON mc.id = mi.category_id
		WHERE mc.restaurant_id = $1 
		  AND mi.deleted_at IS NULL 
		  AND mc.deleted_at IS NULL
	`

	type menuItemRow struct {
		ID   uuid.UUID `db:"id"`
		Name string    `db:"name"`
	}

	var menuItems []menuItemRow
	err := r.exec.SelectContext(ctx, &menuItems, query, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get menu items: %w", err)
	}

	results := make(map[uuid.UUID]*domain.CanMakeResult)
	outOfStockCount := 0
	lowStockCount := 0

	for _, item := range menuItems {
		canMake, err := r.CalculateCanMake(ctx, item.ID)
		if err != nil {
			// Log error but continue
			continue
		}
		canMake.MenuItemName = item.Name
		results[item.ID] = canMake

		if canMake.CanMake == 0 {
			outOfStockCount++
		} else if canMake.CanMake < 10 && !canMake.IsUnlimited {
			lowStockCount++
		}
	}

	return &domain.BulkCanMakeResult{
		Results:         results,
		OutOfStockCount: outOfStockCount,
		LowStockCount:   lowStockCount,
	}, nil
}

// CheckStockForOrder checks if all items in an order can be fulfilled.
func (r *RecipeRepository) CheckStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) (*domain.StockCheckResult, error) { //nolint:gocognit
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// Build map of total portions needed per ingredient
	totalNeeded := make(map[uuid.UUID]int)

	for _, item := range items {
		// Get base recipe
		recipe, err := r.GetRecipe(ctx, item.MenuItemID)
		if err != nil {
			continue // Skip items without recipes
		}

		for _, ing := range recipe.Ingredients {
			if !ing.IsOptional {
				totalNeeded[ing.Ingredient.ID] += ing.PortionsRequired * item.Quantity
			}
		}

		// Add option adjustments
		for _, optID := range item.OptionIDs {
			optIngs, err := r.GetOptionIngredients(ctx, optID)
			if err != nil {
				continue
			}
			for _, optIng := range optIngs {
				totalNeeded[optIng.IngredientID] += optIng.PortionsAdjustment * item.Quantity
			}
		}
	}

	// Check availability
	insufficient := []*domain.InsufficientIngredient{}

	for ingredientID, needed := range totalNeeded {
		if needed <= 0 {
			continue // Negative adjustments are fine
		}

		var ing struct {
			ID              uuid.UUID `db:"id"`
			Name            string    `db:"name"`
			CurrentPortions int       `db:"current_portions"`
		}

		err := r.exec.QueryRowxContext(ctx,
			`SELECT id, name, current_portions FROM ingredients WHERE id = $1 AND deleted_at IS NULL`,
			ingredientID,
		).Scan(&ing.ID, &ing.Name, &ing.CurrentPortions)

		if err != nil {
			return nil, fmt.Errorf("failed to get ingredient %s: %w", ingredientID, err)
		}

		if ing.CurrentPortions < needed {
			insufficient = append(insufficient, &domain.InsufficientIngredient{
				IngredientID:   ingredientID,
				IngredientName: ing.Name,
				Required:       needed,
				Available:      ing.CurrentPortions,
				Shortage:       needed - ing.CurrentPortions,
			})
		}
	}

	return &domain.StockCheckResult{
		CanFulfill:              len(insufficient) == 0,
		InsufficientIngredients: insufficient,
		TotalPortionsNeeded:     totalNeeded,
	}, nil
}

// DeductStockForOrder deducts ingredient portions for order items.
func (r *RecipeRepository) DeductStockForOrder(ctx context.Context, items []*domain.OrderItemCheck) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// First check if we can fulfill
	stockCheck, err := r.CheckStockForOrder(ctx, items)
	if err != nil {
		return err
	}
	if !stockCheck.CanFulfill {
		return domain.ErrInsufficientStock
	}

	// Deduct from each ingredient
	for ingredientID, portions := range stockCheck.TotalPortionsNeeded {
		if portions <= 0 {
			continue
		}

		_, err := r.exec.ExecContext(ctx,
			`UPDATE ingredients SET current_portions = current_portions - $1, updated_at = $2 
			 WHERE id = $3 AND deleted_at IS NULL`,
			portions, time.Now(), ingredientID,
		)
		if err != nil {
			return fmt.Errorf("failed to deduct stock for ingredient %s: %w", ingredientID, err)
		}
	}

	return nil
}

// UpdateMenuItemAvailability updates a menu item's availability status.
func (r *RecipeRepository) UpdateMenuItemAvailability(ctx context.Context, menuItemID uuid.UUID, isAvailable bool, reason domain.UnavailabilityReason) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var reasonStr *string
	if !isAvailable && reason != "" {
		s := string(reason)
		reasonStr = &s
	}

	_, err := r.exec.ExecContext(ctx,
		`UPDATE menu_items 
		 SET is_available = $1, unavailability_reason = $2, last_availability_check = $3, updated_at = $3
		 WHERE id = $4 AND deleted_at IS NULL`,
		isAvailable, reasonStr, time.Now(), menuItemID,
	)
	if err != nil {
		return fmt.Errorf("failed to update menu item availability: %w", err)
	}

	return nil
}

// UpdateAllMenuItemsAvailability recalculates and updates availability for all items.
func (r *RecipeRepository) UpdateAllMenuItemsAvailability(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	bulkResult, err := r.CalculateCanMakeAll(ctx, restaurantID)
	if err != nil {
		return 0, err
	}

	updated := 0
	for menuItemID, canMake := range bulkResult.Results {
		isAvailable := canMake.CanMake > 0 || canMake.IsUnlimited
		reason := domain.UnavailabilityReason("")
		if !isAvailable {
			reason = domain.UnavailableOutOfStock
		}

		err := r.UpdateMenuItemAvailability(ctx, menuItemID, isAvailable, reason)
		if err == nil {
			updated++
		}
	}

	return updated, nil
}

// GetMenuItemsNeedingUpdate returns menu items that need availability recalculation.
func (r *RecipeRepository) GetMenuItemsNeedingUpdate(ctx context.Context, restaurantID uuid.UUID) ([]uuid.UUID, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	// Get menu items that either:
	// 1. Have never been checked
	// 2. Were last checked more than 5 minutes ago
	// 3. Have a recipe with low-stock ingredients
	query := `
		SELECT DISTINCT mi.id
		FROM menu_items mi
		JOIN menu_categories mc ON mc.id = mi.category_id
		LEFT JOIN menu_item_ingredients mii ON mii.menu_item_id = mi.id
		LEFT JOIN ingredients i ON i.id = mii.ingredient_id
		WHERE mc.restaurant_id = $1
		  AND mi.deleted_at IS NULL
		  AND mc.deleted_at IS NULL
		  AND (
			mi.last_availability_check IS NULL
			OR mi.last_availability_check < NOW() - INTERVAL '5 minutes'
			OR (i.current_portions < i.minimum_alert_portions AND i.deleted_at IS NULL)
		  )
	`

	var ids []uuid.UUID
	err := r.exec.SelectContext(ctx, &ids, query, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get menu items needing update: %w", err)
	}

	return ids, nil
}
