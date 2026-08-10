package postgres

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// Error messages
const (
	errIngredientNotFound          = "ingredient not found"
	errFailedScanIngredient        = "failed to scan ingredient: %w"
	errIngredientInsufficientStock = "ingredient not found or insufficient stock"
)

// IngredientRepositoryTx extends domain.IngredientRepository with transaction support.
type IngredientRepositoryTx interface {
	domain.IngredientRepository
	// WithTx returns a new repository that uses the given transaction.
	WithTx(tx *sqlx.Tx) domain.IngredientRepository
}

// IngredientRepository implements domain.IngredientRepository and IngredientRepositoryTx.
type IngredientRepository struct {
	db   *DB
	exec Executor // Either *sqlx.DB or *sqlx.Tx
}

// NewIngredientRepository creates a new IngredientRepository.
func NewIngredientRepository(db *DB) *IngredientRepository {
	return &IngredientRepository{db: db, exec: db.DB}
}

// WithTx returns a new repository that uses the given transaction.
func (r *IngredientRepository) WithTx(tx *sqlx.Tx) domain.IngredientRepository {
	return &IngredientRepository{db: r.db, exec: tx}
}

// Create creates a new ingredient.
func (r *IngredientRepository) Create(ctx context.Context, ingredient *domain.Ingredient) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if ingredient.ID == uuid.Nil {
		ingredient.ID = uuid.New()
	}

	query := `
		INSERT INTO ingredients (
			id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
		)
	`

	now := time.Now()
	ingredient.CreatedAt = now
	ingredient.UpdatedAt = now

	_, err := r.exec.ExecContext(ctx, query,
		ingredient.ID,
		ingredient.RestaurantID,
		ingredient.Name,
		ingredient.Category,
		ingredient.PurchaseUnit,
		ingredient.PortionsPerUnit,
		ingredient.CurrentPortions,
		ingredient.MinimumAlertPortions,
		ingredient.MaxPortions,
		ingredient.CostPerUnit,
		ingredient.IsActive,
		ingredient.CreatedAt,
		ingredient.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return fmt.Errorf("ingredient with name '%s' already exists", ingredient.Name)
		}
		return fmt.Errorf("failed to create ingredient: %w", err)
	}

	return nil
}

// GetByID retrieves an ingredient by ID.
func (r *IngredientRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Ingredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			   current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM ingredients
		WHERE id = $1 AND deleted_at IS NULL
	`

	var ingredient domain.Ingredient
	err := r.exec.QueryRowxContext(ctx, query, id).StructScan(&ingredient)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf(errIngredientNotFound)
		}
		return nil, fmt.Errorf("failed to get ingredient: %w", err)
	}

	return &ingredient, nil
}

// GetByName retrieves an ingredient by name within a restaurant.
func (r *IngredientRepository) GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*domain.Ingredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			   current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM ingredients
		WHERE restaurant_id = $1 AND LOWER(name) = LOWER($2) AND deleted_at IS NULL
	`

	var ingredient domain.Ingredient
	err := r.exec.QueryRowxContext(ctx, query, restaurantID, name).StructScan(&ingredient)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get ingredient by name: %w", err)
	}

	return &ingredient, nil
}

// List retrieves ingredients based on filters.
func (r *IngredientRepository) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.IngredientFilters) ([]*domain.Ingredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

	conditions = append(conditions, fmt.Sprintf("restaurant_id = $%d", argNum))
	args = append(args, restaurantID)
	argNum++

	conditions = append(conditions, "deleted_at IS NULL")

	if filters != nil {
		if filters.Category != nil {
			conditions = append(conditions, fmt.Sprintf("category = $%d", argNum))
			args = append(args, *filters.Category)
			argNum++
		}

		if filters.IsActive != nil {
			conditions = append(conditions, fmt.Sprintf("is_active = $%d", argNum))
			args = append(args, *filters.IsActive)
			argNum++
		}

		if filters.LowStock {
			conditions = append(conditions, "current_portions <= minimum_alert_portions AND current_portions > 0")
		}

		if filters.OutOfStock {
			conditions = append(conditions, "current_portions = 0")
		}

		if filters.Search != "" {
			conditions = append(conditions, fmt.Sprintf("name ILIKE $%d", argNum))
			args = append(args, "%"+filters.Search+"%")
		}
	}

	whereClause := strings.Join(conditions, " AND ")

	query := fmt.Sprintf(`
		SELECT id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			   current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM ingredients
		WHERE %s
		ORDER BY name ASC
	`, whereClause)

	rows, err := r.exec.QueryxContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list ingredients: %w", err)
	}
	defer rows.Close()

	var ingredients []*domain.Ingredient
	for rows.Next() {
		var ingredient domain.Ingredient
		if err := rows.StructScan(&ingredient); err != nil {
			return nil, fmt.Errorf(errFailedScanIngredient, err)
		}
		ingredients = append(ingredients, &ingredient)
	}

	return ingredients, nil
}

// Update updates an ingredient.
func (r *IngredientRepository) Update(ctx context.Context, ingredient *domain.Ingredient) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE ingredients SET
			name = $2,
			category = $3,
			purchase_unit = $4,
			portions_per_unit = $5,
			current_portions = $6,
			minimum_alert_portions = $7,
			cost_per_unit = $8,
			is_active = $9,
			updated_at = $10
		WHERE id = $1 AND deleted_at IS NULL
	`

	ingredient.UpdatedAt = time.Now()

	result, err := r.exec.ExecContext(ctx, query,
		ingredient.ID,
		ingredient.Name,
		ingredient.Category,
		ingredient.PurchaseUnit,
		ingredient.PortionsPerUnit,
		ingredient.CurrentPortions,
		ingredient.MinimumAlertPortions,
		ingredient.CostPerUnit,
		ingredient.IsActive,
		ingredient.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return fmt.Errorf("ingredient with name '%s' already exists", ingredient.Name)
		}
		return fmt.Errorf("failed to update ingredient: %w", err)
	}

	rowsAffected, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rowsAffected == 0 {
		return fmt.Errorf(errIngredientNotFound)
	}

	return nil
}

// Delete soft-deletes an ingredient.
func (r *IngredientRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE ingredients SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.exec.ExecContext(ctx, query, id, time.Now())
	if err != nil {
		return fmt.Errorf("failed to delete ingredient: %w", err)
	}

	rowsAffected, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rowsAffected == 0 {
		return fmt.Errorf(errIngredientNotFound)
	}

	return nil
}

// UpdateStock updates the current portions of an ingredient.
func (r *IngredientRepository) UpdateStock(ctx context.Context, id uuid.UUID, portionsDelta int) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE ingredients 
		SET current_portions = current_portions + $2, updated_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL
		  AND current_portions + $2 >= 0
	`

	result, err := r.exec.ExecContext(ctx, query, id, portionsDelta)
	if err != nil {
		return fmt.Errorf("failed to update ingredient stock: %w", err)
	}

	rowsAffected, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rowsAffected == 0 {
		return fmt.Errorf(errIngredientInsufficientStock)
	}

	return nil
}

// UpdateMaxPortions sets max_portions when the new value exceeds the current recorded max.
func (r *IngredientRepository) UpdateMaxPortions(ctx context.Context, id uuid.UUID, newMax int) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()
	_, err := r.exec.ExecContext(ctx,
		`UPDATE ingredients SET max_portions = $2, updated_at = NOW() WHERE id = $1 AND max_portions < $2`,
		id, newMax)
	return err
}

// GetLowStock retrieves all ingredients below their alert threshold.
func (r *IngredientRepository) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			   current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM ingredients
		WHERE restaurant_id = $1 
		  AND is_active = true 
		  AND deleted_at IS NULL
		  AND current_portions <= minimum_alert_portions
		  AND current_portions > 0
		ORDER BY current_portions ASC
	`

	rows, err := r.exec.QueryxContext(ctx, query, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get low stock ingredients: %w", err)
	}
	defer rows.Close()

	var ingredients []*domain.Ingredient
	for rows.Next() {
		var ingredient domain.Ingredient
		if err := rows.StructScan(&ingredient); err != nil {
			return nil, fmt.Errorf(errFailedScanIngredient, err)
		}
		ingredients = append(ingredients, &ingredient)
	}

	return ingredients, nil
}

// GetOutOfStock retrieves all ingredients with zero stock.
func (r *IngredientRepository) GetOutOfStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, purchase_unit, portions_per_unit,
			   current_portions, minimum_alert_portions, max_portions, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM ingredients
		WHERE restaurant_id = $1 
		  AND is_active = true 
		  AND deleted_at IS NULL
		  AND current_portions = 0
		ORDER BY name ASC
	`

	rows, err := r.exec.QueryxContext(ctx, query, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get out of stock ingredients: %w", err)
	}
	defer rows.Close()

	var ingredients []*domain.Ingredient
	for rows.Next() {
		var ingredient domain.Ingredient
		if err := rows.StructScan(&ingredient); err != nil {
			return nil, fmt.Errorf(errFailedScanIngredient, err)
		}
		ingredients = append(ingredients, &ingredient)
	}

	return ingredients, nil
}

// Ensure IngredientRepository implements the required interfaces
var (
	_ domain.IngredientRepository = (*IngredientRepository)(nil)
	_ IngredientRepositoryTx      = (*IngredientRepository)(nil)
)
