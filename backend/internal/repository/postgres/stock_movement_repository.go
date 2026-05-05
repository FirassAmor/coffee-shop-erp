package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// StockMovementRepositoryTx extends domain.StockMovementRepository with transaction support.
type StockMovementRepositoryTx interface {
	domain.StockMovementRepository
	// WithTx returns a new repository that uses the given transaction.
	WithTx(tx *sqlx.Tx) domain.StockMovementRepository
}

// StockMovementRepository implements domain.StockMovementRepository and StockMovementRepositoryTx.
type StockMovementRepository struct {
	db   *DB
	exec Executor // Either *sqlx.DB or *sqlx.Tx
}

// NewStockMovementRepository creates a new StockMovementRepository.
func NewStockMovementRepository(db *DB) *StockMovementRepository {
	return &StockMovementRepository{db: db, exec: db.DB}
}

// WithTx returns a new repository that uses the given transaction.
func (r *StockMovementRepository) WithTx(tx *sqlx.Tx) domain.StockMovementRepository {
	return &StockMovementRepository{db: r.db, exec: tx}
}

// Create creates a new stock movement.
func (r *StockMovementRepository) Create(ctx context.Context, movement *domain.StockMovement) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if movement.ID == uuid.Nil {
		movement.ID = uuid.New()
	}

	query := `
		INSERT INTO stock_movements (
			id, restaurant_id, item_type, item_id, movement_type,
			quantity_units, quantity_portions, quantity_boxes,
			reason, reference_type, reference_id, notes, cost,
			performed_by, created_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
		)
	`

	movement.CreatedAt = time.Now()

	_, err := r.exec.ExecContext(ctx, query,
		movement.ID,
		movement.RestaurantID,
		movement.ItemType,
		movement.ItemID,
		movement.MovementType,
		movement.QuantityUnits,
		movement.QuantityPortions,
		movement.QuantityBoxes,
		movement.Reason,
		movement.ReferenceType,
		movement.ReferenceID,
		movement.Notes,
		movement.Cost,
		movement.PerformedBy,
		movement.CreatedAt,
	)
	if err != nil {
		return fmt.Errorf("failed to create stock movement: %w", err)
	}

	return nil
}

// List retrieves stock movements based on filters.
func (r *StockMovementRepository) List(ctx context.Context, filters *domain.MovementFilters) ([]*domain.StockMovement, *domain.Pagination, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

	// Restaurant ID is required
	conditions = append(conditions, fmt.Sprintf("sm.restaurant_id = $%d", argNum))
	args = append(args, filters.RestaurantID)
	argNum++

	if filters.ItemType != nil {
		conditions = append(conditions, fmt.Sprintf("sm.item_type = $%d", argNum))
		args = append(args, *filters.ItemType)
		argNum++
	}

	if filters.ItemID != nil {
		conditions = append(conditions, fmt.Sprintf("sm.item_id = $%d", argNum))
		args = append(args, *filters.ItemID)
		argNum++
	}

	if filters.MovementType != nil {
		conditions = append(conditions, fmt.Sprintf("sm.movement_type = $%d", argNum))
		args = append(args, *filters.MovementType)
		argNum++
	}

	if filters.Reason != nil {
		conditions = append(conditions, fmt.Sprintf("sm.reason = $%d", argNum))
		args = append(args, *filters.Reason)
		argNum++
	}

	if filters.StartDate != nil {
		conditions = append(conditions, fmt.Sprintf("sm.created_at >= $%d", argNum))
		args = append(args, *filters.StartDate)
		argNum++
	}

	if filters.EndDate != nil {
		conditions = append(conditions, fmt.Sprintf("sm.created_at <= $%d", argNum))
		args = append(args, *filters.EndDate)
		argNum++
	}

	whereClause := strings.Join(conditions, " AND ")

	// Count total
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM stock_movements sm WHERE %s", whereClause)
	var total int
	if err := r.exec.QueryRowxContext(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, nil, fmt.Errorf("failed to count stock movements: %w", err)
	}

	// Set defaults for pagination
	page := filters.Page
	if page < 1 {
		page = 1
	}
	limit := filters.Limit
	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}
	offset := (page - 1) * limit

	// Fetch with pagination
	query := fmt.Sprintf(`
		SELECT sm.id, sm.restaurant_id, sm.item_type, sm.item_id, sm.movement_type,
			   sm.quantity_units, sm.quantity_portions, sm.quantity_boxes,
			   sm.reason, sm.reference_type, sm.reference_id, sm.notes, sm.cost,
			   sm.performed_by, sm.created_at,
			   COALESCE(
				   CASE WHEN sm.item_type = 'INGREDIENT' THEN i.name
				        WHEN sm.item_type = 'SUPPLY' THEN s.name
				   END, ''
			   ) AS item_name
		FROM stock_movements sm
		LEFT JOIN ingredients i ON sm.item_type = 'INGREDIENT' AND sm.item_id = i.id
		LEFT JOIN supplies s ON sm.item_type = 'SUPPLY' AND sm.item_id = s.id
		WHERE %s
		ORDER BY sm.created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argNum, argNum+1)

	args = append(args, limit, offset)

	rows, err := r.exec.QueryxContext(ctx, query, args...)
	if err != nil {
		return nil, nil, fmt.Errorf("failed to list stock movements: %w", err)
	}
	defer rows.Close()

	var movements []*domain.StockMovement
	for rows.Next() {
		var movement domain.StockMovement
		if err := rows.StructScan(&movement); err != nil {
			return nil, nil, fmt.Errorf("failed to scan stock movement: %w", err)
		}
		movements = append(movements, &movement)
	}

	totalPages := total / limit
	if total%limit > 0 {
		totalPages++
	}

	pagination := &domain.Pagination{
		Page:       page,
		Limit:      limit,
		Total:      total,
		TotalPages: totalPages,
	}

	return movements, pagination, nil
}

// GetByItem retrieves stock movements for a specific item.
func (r *StockMovementRepository) GetByItem(ctx context.Context, itemType domain.ItemType, itemID uuid.UUID, limit int) ([]*domain.StockMovement, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if limit < 1 {
		limit = 20
	}
	if limit > 100 {
		limit = 100
	}

	query := `
		SELECT sm.id, sm.restaurant_id, sm.item_type, sm.item_id, sm.movement_type,
			   sm.quantity_units, sm.quantity_portions, sm.quantity_boxes,
			   sm.reason, sm.reference_type, sm.reference_id, sm.notes, sm.cost,
			   sm.performed_by, sm.created_at,
			   COALESCE(
				   CASE WHEN sm.item_type = 'INGREDIENT' THEN i.name
				        WHEN sm.item_type = 'SUPPLY' THEN s.name
				   END, ''
			   ) AS item_name
		FROM stock_movements sm
		LEFT JOIN ingredients i ON sm.item_type = 'INGREDIENT' AND sm.item_id = i.id
		LEFT JOIN supplies s ON sm.item_type = 'SUPPLY' AND sm.item_id = s.id
		WHERE sm.item_type = $1 AND sm.item_id = $2
		ORDER BY sm.created_at DESC
		LIMIT $3
	`

	rows, err := r.exec.QueryxContext(ctx, query, itemType, itemID, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to get stock movements by item: %w", err)
	}
	defer rows.Close()

	var movements []*domain.StockMovement
	for rows.Next() {
		var movement domain.StockMovement
		if err := rows.StructScan(&movement); err != nil {
			return nil, fmt.Errorf("failed to scan stock movement: %w", err)
		}
		movements = append(movements, &movement)
	}

	return movements, nil
}

// GetByReference retrieves all movements for a reference (e.g., order ID).
func (r *StockMovementRepository) GetByReference(ctx context.Context, referenceType string, referenceID uuid.UUID) ([]*domain.StockMovement, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT sm.id, sm.restaurant_id, sm.item_type, sm.item_id, sm.movement_type,
			   sm.quantity_units, sm.quantity_portions, sm.quantity_boxes,
			   sm.reason, sm.reference_type, sm.reference_id, sm.notes, sm.cost,
			   sm.performed_by, sm.created_at,
			   COALESCE(
				   CASE WHEN sm.item_type = 'INGREDIENT' THEN i.name
				        WHEN sm.item_type = 'SUPPLY' THEN s.name
				   END, ''
			   ) AS item_name
		FROM stock_movements sm
		LEFT JOIN ingredients i ON sm.item_type = 'INGREDIENT' AND sm.item_id = i.id
		LEFT JOIN supplies s ON sm.item_type = 'SUPPLY' AND sm.item_id = s.id
		WHERE sm.reference_type = $1 AND sm.reference_id = $2
		ORDER BY sm.created_at ASC
	`

	rows, err := r.exec.QueryxContext(ctx, query, referenceType, referenceID)
	if err != nil {
		return nil, fmt.Errorf("failed to get stock movements by reference: %w", err)
	}
	defer rows.Close()

	var movements []*domain.StockMovement
	for rows.Next() {
		var movement domain.StockMovement
		if err := rows.StructScan(&movement); err != nil {
			return nil, fmt.Errorf("failed to scan stock movement: %w", err)
		}
		movements = append(movements, &movement)
	}

	return movements, nil
}

// Ensure StockMovementRepository implements the required interfaces
var (
	_ domain.StockMovementRepository = (*StockMovementRepository)(nil)
	_ StockMovementRepositoryTx      = (*StockMovementRepository)(nil)
)
