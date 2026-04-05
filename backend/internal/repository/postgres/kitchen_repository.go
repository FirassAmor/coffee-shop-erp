package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// KitchenRepository implements domain.KitchenRepository using PostgreSQL.
type KitchenRepository struct {
	db *DB
}

// NewKitchenRepository creates a new KitchenRepository.
func NewKitchenRepository(db *DB) *KitchenRepository {
	return &KitchenRepository{db: db}
}

// CreateStation inserts a new kitchen station.
func (r *KitchenRepository) CreateStation(station *domain.KitchenStation) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	station.ID = uuid.New()
	station.CreatedAt = now
	station.UpdatedAt = now

	query := `
		INSERT INTO kitchen_stations (id, restaurant_id, name, display_order, color, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	_, err := r.db.ExecContext(ctx, query,
		station.ID, station.RestaurantID, station.Name,
		station.DisplayOrder, station.Color, station.IsActive,
		station.CreatedAt, station.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create kitchen station", errors.CodeDBQuery)
	}

	return nil
}

// GetStation retrieves a kitchen station by ID.
func (r *KitchenRepository) GetStation(id uuid.UUID) (*domain.KitchenStation, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, display_order, color, is_active, created_at, updated_at
		FROM kitchen_stations
		WHERE id = $1
	`

	var station domain.KitchenStation
	if err := r.db.GetContext(ctx, &station, query, id); err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeNotFound, "kitchen station not found")
		}
		return nil, errors.Wrap(err, "failed to get kitchen station", errors.CodeDBQuery)
	}

	// Load category IDs
	cats, err := r.GetStationCategories(id)
	if err != nil {
		return nil, err
	}
	station.CategoryIDs = cats

	return &station, nil
}

// ListStations retrieves all kitchen stations for a restaurant.
func (r *KitchenRepository) ListStations(restaurantID uuid.UUID) ([]*domain.KitchenStation, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, display_order, color, is_active, created_at, updated_at
		FROM kitchen_stations
		WHERE restaurant_id = $1
		ORDER BY display_order, name
	`

	var stations []*domain.KitchenStation
	if err := r.db.SelectContext(ctx, &stations, query, restaurantID); err != nil {
		return nil, errors.Wrap(err, "failed to list kitchen stations", errors.CodeDBQuery)
	}

	// Load category IDs for each station
	for _, station := range stations {
		cats, err := r.GetStationCategories(station.ID)
		if err != nil {
			return nil, err
		}
		station.CategoryIDs = cats
	}

	return stations, nil
}

// UpdateStation updates a kitchen station.
func (r *KitchenRepository) UpdateStation(station *domain.KitchenStation) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	station.UpdatedAt = time.Now()

	query := `
		UPDATE kitchen_stations
		SET name = $2, display_order = $3, color = $4, is_active = $5, updated_at = $6
		WHERE id = $1
	`

	result, err := r.db.ExecContext(ctx, query,
		station.ID, station.Name, station.DisplayOrder,
		station.Color, station.IsActive, station.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update kitchen station", errors.CodeDBQuery)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, "failed to get rows affected", errors.CodeDBQuery)
	}
	if rows == 0 {
		return errors.New(errors.CodeNotFound, "kitchen station not found")
	}

	return nil
}

// DeleteStation deletes a kitchen station.
func (r *KitchenRepository) DeleteStation(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	// Delete category assignments first (cascade should handle, but be explicit)
	if _, execErr := r.db.ExecContext(ctx, `DELETE FROM station_categories WHERE station_id = $1`, id); execErr != nil {
		return errors.Wrap(execErr, "failed to delete station categories", errors.CodeDBQuery)
	}

	result, err := r.db.ExecContext(ctx, `DELETE FROM kitchen_stations WHERE id = $1`, id)
	if err != nil {
		return errors.Wrap(err, "failed to delete kitchen station", errors.CodeDBQuery)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, "failed to get rows affected", errors.CodeDBQuery)
	}
	if rows == 0 {
		return errors.New(errors.CodeNotFound, "kitchen station not found")
	}

	return nil
}

// SetStationCategories replaces all category assignments for a station.
func (r *KitchenRepository) SetStationCategories(stationID uuid.UUID, categoryIDs []uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		// Delete existing assignments
		_, err := tx.ExecContext(ctx, `DELETE FROM station_categories WHERE station_id = $1`, stationID)
		if err != nil {
			return errors.Wrap(err, "failed to clear station categories", errors.CodeDBQuery)
		}

		// Insert new assignments
		for _, catID := range categoryIDs {
			_, err := tx.ExecContext(ctx,
				`INSERT INTO station_categories (station_id, category_id) VALUES ($1, $2)`,
				stationID, catID,
			)
			if err != nil {
				return errors.Wrap(err, "failed to assign station category", errors.CodeDBQuery)
			}
		}

		return nil
	})
}

// GetStationCategories retrieves category IDs assigned to a station.
func (r *KitchenRepository) GetStationCategories(stationID uuid.UUID) ([]uuid.UUID, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `SELECT category_id FROM station_categories WHERE station_id = $1`

	var ids []uuid.UUID
	if err := r.db.SelectContext(ctx, &ids, query, stationID); err != nil {
		return nil, errors.Wrap(err, "failed to get station categories", errors.CodeDBQuery)
	}

	if ids == nil {
		ids = []uuid.UUID{}
	}

	return ids, nil
}

// GetKitchenOrders retrieves active orders for the kitchen, optionally filtered by station.
func (r *KitchenRepository) GetKitchenOrders(restaurantID uuid.UUID, stationID *uuid.UUID) ([]*domain.Order, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT DISTINCT o.id, o.restaurant_id, o.table_id, o.customer_id, o.order_number,
			   o.type, o.status, o.payment_status, o.payment_method,
			   o.subtotal, o.tax, o.discount, o.total, o.notes,
			   o.customer_name, o.customer_phone, o.created_at, o.updated_at,
			   o.completed_at, o.deleted_at
		FROM orders o
		WHERE o.restaurant_id = $1
		  AND o.status IN ('pending', 'confirmed', 'preparing', 'ready')
		  AND o.deleted_at IS NULL
		ORDER BY o.created_at
	`

	var orders []*domain.Order
	if err := r.db.SelectContext(ctx, &orders, query, restaurantID); err != nil {
		return nil, errors.Wrap(err, "failed to get kitchen orders", errors.CodeDBQuery)
	}

	// Load items for each order (with started_at/completed_at)
	for _, order := range orders {
		items, err := r.getKitchenOrderItems(ctx, order.ID, stationID)
		if err != nil {
			return nil, err
		}
		order.Items = items
	}

	// Remove orders with no items (can happen with station filtering)
	if stationID != nil {
		var filtered []*domain.Order
		for _, order := range orders {
			if len(order.Items) > 0 {
				filtered = append(filtered, order)
			}
		}
		orders = filtered
	}

	return orders, nil
}

// getKitchenOrderItems retrieves items for a kitchen order, optionally filtered by station categories.
func (r *KitchenRepository) getKitchenOrderItems(ctx context.Context, orderID uuid.UUID, stationID *uuid.UUID) ([]domain.OrderItem, error) {
	var query string
	var args []interface{}

	if stationID != nil {
		query = `
			SELECT oi.id, oi.order_id, oi.menu_item_id, oi.variant_id, oi.name,
				   oi.quantity, oi.unit_price, oi.total_price, oi.notes, oi.status,
				   oi.created_at, oi.updated_at
			FROM order_items oi
			JOIN menu_items mi ON mi.id = oi.menu_item_id
			JOIN station_categories sc ON sc.category_id = mi.category_id
			WHERE oi.order_id = $1 AND sc.station_id = $2
			ORDER BY oi.created_at
		`
		args = []interface{}{orderID, *stationID}
	} else {
		query = `
			SELECT id, order_id, menu_item_id, variant_id, name,
				   quantity, unit_price, total_price, notes, status,
				   created_at, updated_at
			FROM order_items
			WHERE order_id = $1
			ORDER BY created_at
		`
		args = []interface{}{orderID}
	}

	var items []domain.OrderItem
	if err := r.db.SelectContext(ctx, &items, query, args...); err != nil {
		return nil, errors.Wrap(err, "failed to get kitchen order items", errors.CodeDBQuery)
	}

	// Load options for each item
	for i := range items {
		options, err := r.getItemOptions(ctx, items[i].ID)
		if err != nil {
			return nil, err
		}
		items[i].Options = options
	}

	return items, nil
}

// getItemOptions retrieves options for an order item.
func (r *KitchenRepository) getItemOptions(ctx context.Context, itemID uuid.UUID) ([]domain.OrderItemOption, error) {
	query := `
		SELECT id, order_item_id, option_id, name, quantity, price, created_at
		FROM order_item_options
		WHERE order_item_id = $1
	`

	var options []domain.OrderItemOption
	if err := r.db.SelectContext(ctx, &options, query, itemID); err != nil {
		return nil, errors.Wrap(err, "failed to get item options", errors.CodeDBQuery)
	}

	return options, nil
}

// SetItemStartedAt sets the started_at timestamp for an order item.
func (r *KitchenRepository) SetItemStartedAt(itemID uuid.UUID, startedAt time.Time) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE order_items SET started_at = $2, updated_at = $3 WHERE id = $1`
	_, err := r.db.ExecContext(ctx, query, itemID, startedAt, time.Now())
	if err != nil {
		return errors.Wrap(err, "failed to set item started_at", errors.CodeDBQuery)
	}

	return nil
}

// SetItemCompletedAt sets the completed_at timestamp for an order item.
func (r *KitchenRepository) SetItemCompletedAt(itemID uuid.UUID, completedAt time.Time) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE order_items SET completed_at = $2, updated_at = $3 WHERE id = $1`
	_, err := r.db.ExecContext(ctx, query, itemID, completedAt, time.Now())
	if err != nil {
		return errors.Wrap(err, "failed to set item completed_at", errors.CodeDBQuery)
	}

	return nil
}
