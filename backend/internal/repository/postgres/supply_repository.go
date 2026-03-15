package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// Error messages
const (
	errSupplyNotFound          = "supply not found"
	errFailedScanSupply        = "failed to scan supply: %w"
	errSupplyInsufficientStock = "supply not found or insufficient stock"
)

// SupplyRepositoryTx extends domain.SupplyRepository with transaction support.
type SupplyRepositoryTx interface {
	domain.SupplyRepository
	// WithTx returns a new repository that uses the given transaction.
	WithTx(tx *sqlx.Tx) domain.SupplyRepository
}

// SupplyRepository implements domain.SupplyRepository and SupplyRepositoryTx.
type SupplyRepository struct {
	db   *DB
	exec Executor // Either *sqlx.DB or *sqlx.Tx
}

// NewSupplyRepository creates a new SupplyRepository.
func NewSupplyRepository(db *DB) *SupplyRepository {
	return &SupplyRepository{db: db, exec: db.DB}
}

// WithTx returns a new repository that uses the given transaction.
func (r *SupplyRepository) WithTx(tx *sqlx.Tx) domain.SupplyRepository {
	return &SupplyRepository{db: r.db, exec: tx}
}

// Create creates a new supply.
func (r *SupplyRepository) Create(ctx context.Context, supply *domain.Supply) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if supply.ID == uuid.Nil {
		supply.ID = uuid.New()
	}

	query := `
		INSERT INTO supplies (
			id, restaurant_id, name, category, unit, items_per_unit,
			current_boxes, minimum_alert_boxes, cost_per_unit, is_active,
			created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
		)
	`

	now := time.Now()
	supply.CreatedAt = now
	supply.UpdatedAt = now

	_, err := r.exec.ExecContext(ctx, query,
		supply.ID,
		supply.RestaurantID,
		supply.Name,
		supply.Category,
		supply.Unit,
		supply.ItemsPerUnit,
		supply.CurrentBoxes,
		supply.MinimumAlertBoxes,
		supply.CostPerUnit,
		supply.IsActive,
		supply.CreatedAt,
		supply.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return fmt.Errorf("supply with name '%s' already exists", supply.Name)
		}
		return fmt.Errorf("failed to create supply: %w", err)
	}

	return nil
}

// GetByID retrieves a supply by ID.
func (r *SupplyRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Supply, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, unit, items_per_unit,
			   current_boxes, minimum_alert_boxes, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM supplies
		WHERE id = $1 AND deleted_at IS NULL
	`

	var supply domain.Supply
	err := r.exec.QueryRowxContext(ctx, query, id).StructScan(&supply)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf(errSupplyNotFound)
		}
		return nil, fmt.Errorf("failed to get supply: %w", err)
	}

	return &supply, nil
}

// GetByName retrieves a supply by name within a restaurant.
func (r *SupplyRepository) GetByName(ctx context.Context, restaurantID uuid.UUID, name string) (*domain.Supply, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, unit, items_per_unit,
			   current_boxes, minimum_alert_boxes, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM supplies
		WHERE restaurant_id = $1 AND LOWER(name) = LOWER($2) AND deleted_at IS NULL
	`

	var supply domain.Supply
	err := r.exec.QueryRowxContext(ctx, query, restaurantID, name).StructScan(&supply)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get supply by name: %w", err)
	}

	return &supply, nil
}

// List retrieves supplies based on filters.
func (r *SupplyRepository) List(ctx context.Context, restaurantID uuid.UUID, filters *domain.SupplyFilters) ([]*domain.Supply, error) {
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
			conditions = append(conditions, "current_boxes <= minimum_alert_boxes AND current_boxes > 0")
		}

		if filters.Search != "" {
			conditions = append(conditions, fmt.Sprintf("name ILIKE $%d", argNum))
			args = append(args, "%"+filters.Search+"%")
		}
	}

	whereClause := strings.Join(conditions, " AND ")

	query := fmt.Sprintf(`
		SELECT id, restaurant_id, name, category, unit, items_per_unit,
			   current_boxes, minimum_alert_boxes, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM supplies
		WHERE %s
		ORDER BY name ASC
	`, whereClause)

	rows, err := r.exec.QueryxContext(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list supplies: %w", err)
	}
	defer rows.Close()

	var supplies []*domain.Supply
	for rows.Next() {
		var supply domain.Supply
		if err := rows.StructScan(&supply); err != nil {
			return nil, fmt.Errorf(errFailedScanSupply, err)
		}
		supplies = append(supplies, &supply)
	}

	return supplies, nil
}

// Update updates a supply.
func (r *SupplyRepository) Update(ctx context.Context, supply *domain.Supply) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE supplies SET
			name = $2,
			category = $3,
			unit = $4,
			items_per_unit = $5,
			current_boxes = $6,
			minimum_alert_boxes = $7,
			cost_per_unit = $8,
			is_active = $9,
			updated_at = $10
		WHERE id = $1 AND deleted_at IS NULL
	`

	supply.UpdatedAt = time.Now()

	result, err := r.exec.ExecContext(ctx, query,
		supply.ID,
		supply.Name,
		supply.Category,
		supply.Unit,
		supply.ItemsPerUnit,
		supply.CurrentBoxes,
		supply.MinimumAlertBoxes,
		supply.CostPerUnit,
		supply.IsActive,
		supply.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return fmt.Errorf("supply with name '%s' already exists", supply.Name)
		}
		return fmt.Errorf("failed to update supply: %w", err)
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return fmt.Errorf(errSupplyNotFound)
	}

	return nil
}

// Delete soft-deletes a supply.
func (r *SupplyRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE supplies SET deleted_at = $2 WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.exec.ExecContext(ctx, query, id, time.Now())
	if err != nil {
		return fmt.Errorf("failed to delete supply: %w", err)
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return fmt.Errorf(errSupplyNotFound)
	}

	return nil
}

// UpdateStock updates the current boxes of a supply.
func (r *SupplyRepository) UpdateStock(ctx context.Context, id uuid.UUID, boxesDelta int) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE supplies 
		SET current_boxes = current_boxes + $2, updated_at = NOW()
		WHERE id = $1 AND deleted_at IS NULL
		  AND current_boxes + $2 >= 0
	`

	result, err := r.exec.ExecContext(ctx, query, id, boxesDelta)
	if err != nil {
		return fmt.Errorf("failed to update supply stock: %w", err)
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected == 0 {
		return fmt.Errorf(errSupplyInsufficientStock)
	}

	return nil
}

// GetLowStock retrieves all supplies below their alert threshold.
func (r *SupplyRepository) GetLowStock(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Supply, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, category, unit, items_per_unit,
			   current_boxes, minimum_alert_boxes, cost_per_unit, is_active,
			   created_at, updated_at, deleted_at
		FROM supplies
		WHERE restaurant_id = $1 
		  AND is_active = true 
		  AND deleted_at IS NULL
		  AND current_boxes <= minimum_alert_boxes
		ORDER BY current_boxes ASC
	`

	rows, err := r.exec.QueryxContext(ctx, query, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("failed to get low stock supplies: %w", err)
	}
	defer rows.Close()

	var supplies []*domain.Supply
	for rows.Next() {
		var supply domain.Supply
		if err := rows.StructScan(&supply); err != nil {
			return nil, fmt.Errorf(errFailedScanSupply, err)
		}
		supplies = append(supplies, &supply)
	}

	return supplies, nil
}

// Ensure SupplyRepository implements the required interfaces
var (
	_ domain.SupplyRepository = (*SupplyRepository)(nil)
	_ SupplyRepositoryTx      = (*SupplyRepository)(nil)
)
