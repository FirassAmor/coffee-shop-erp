package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// OrderRepository implements domain.OrderRepository using PostgreSQL.
type OrderRepository struct {
	db *DB
}

// NewOrderRepository creates a new OrderRepository.
func NewOrderRepository(db *DB) *OrderRepository {
	return &OrderRepository{db: db}
}

// Create inserts a new order with its items.
func (r *OrderRepository) Create(order *domain.Order) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		return r.createInserts(ctx, tx, order)
	})
}

// CreateTx inserts a new order with its items using an existing transaction.
// Use this when the order insert must be part of a larger atomic operation.
func (r *OrderRepository) CreateTx(ctx context.Context, tx *sqlx.Tx, order *domain.Order) error {
	return r.createInserts(ctx, tx, order)
}

// createInserts performs the actual order + items + options inserts using the given executor.
func (r *OrderRepository) createInserts(ctx context.Context, exec Executor, order *domain.Order) error {
	now := time.Now()
	order.ID = uuid.New()
	order.CreatedAt = now
	order.UpdatedAt = now

	// Generate order number if not set
	if order.OrderNumber == "" {
		// Order number generation requires counting existing rows in the same tx
		if tx, ok := exec.(*sqlx.Tx); ok {
			orderNum, err := r.generateOrderNumberTx(tx, order.RestaurantID)
			if err != nil {
				return err
			}
			order.OrderNumber = orderNum
		} else {
			orderNum, err := r.generateOrderNumberCtx(ctx, order.RestaurantID)
			if err != nil {
				return err
			}
			order.OrderNumber = orderNum
		}
	}

	// Insert order
	query := `
		INSERT INTO orders (
			id, restaurant_id, table_id, customer_id, order_number, type, status,
			payment_status, payment_method, subtotal, tax, discount, total, notes,
			customer_name, customer_phone, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
		)
	`

	_, err := exec.ExecContext(ctx, query,
		order.ID,
		order.RestaurantID,
		order.TableID,
		order.CustomerID,
		order.OrderNumber,
		order.Type,
		order.Status,
		order.PaymentStatus,
		order.PaymentMethod,
		order.Subtotal,
		order.Tax,
		order.Discount,
		order.Total,
		order.Notes,
		order.CustomerName,
		order.CustomerPhone,
		order.CreatedAt,
		order.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create order")
	}

	// Insert order items
	for i := range order.Items {
		item := &order.Items[i]
		item.ID = uuid.New()
		item.OrderID = order.ID
		item.CreatedAt = now
		item.UpdatedAt = now

		itemQuery := `
			INSERT INTO order_items (
				id, order_id, menu_item_id, variant_id, name, quantity,
				unit_price, total_price, notes, status, created_at, updated_at
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
		`

		_, err := exec.ExecContext(ctx, itemQuery,
			item.ID,
			item.OrderID,
			item.MenuItemID,
			item.VariantID,
			item.Name,
			item.Quantity,
			item.UnitPrice,
			item.TotalPrice,
			item.Notes,
			item.Status,
			item.CreatedAt,
			item.UpdatedAt,
		)
		if err != nil {
			return errors.Wrap(err, errors.CodeDBQuery, "failed to create order item")
		}

		// Insert item options
		for j := range item.Options {
			opt := &item.Options[j]
			opt.ID = uuid.New()
			opt.OrderItemID = item.ID
			opt.CreatedAt = now

			optQuery := `
				INSERT INTO order_item_options (id, order_item_id, option_id, name, quantity, price, created_at)
				VALUES ($1, $2, $3, $4, $5, $6, $7)
			`

			_, err := exec.ExecContext(ctx, optQuery,
				opt.ID, opt.OrderItemID, opt.OptionID, opt.Name, opt.Quantity, opt.Price, opt.CreatedAt,
			)
			if err != nil {
				return errors.Wrap(err, errors.CodeDBQuery, "failed to create order item option")
			}
		}
	}

	return nil
}

// GetByID retrieves an order by ID with items.
func (r *OrderRepository) GetByID(id uuid.UUID) (*domain.Order, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, restaurant_id, table_id, customer_id, order_number, type, status,
			   payment_status, payment_method, subtotal, tax, discount, total, notes,
			   customer_name, customer_phone, created_at, updated_at, completed_at, deleted_at,
			   paid_at, paid_by_id, payment_amount
		FROM orders
		WHERE id = $1 AND deleted_at IS NULL
	`

	var order domain.Order
	err := r.db.GetContext(ctx, &order, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeOrderNotFound, "order not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get order")
	}

	// Load items
	items, err := r.getOrderItems(ctx, id)
	if err != nil {
		return nil, err
	}
	order.Items = items

	return &order, nil
}

// getOrderItems retrieves all items for an order.
func (r *OrderRepository) getOrderItems(ctx context.Context, orderID uuid.UUID) ([]domain.OrderItem, error) {
	query := `
		SELECT id, order_id, menu_item_id, variant_id, name, quantity,
			   unit_price, total_price, notes, status, created_at, updated_at
		FROM order_items
		WHERE order_id = $1
		ORDER BY created_at
	`

	var items []domain.OrderItem
	if err := r.db.SelectContext(ctx, &items, query, orderID); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get order items")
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
func (r *OrderRepository) getItemOptions(ctx context.Context, itemID uuid.UUID) ([]domain.OrderItemOption, error) {
	query := `
		SELECT id, order_item_id, option_id, name, quantity, price, created_at
		FROM order_item_options
		WHERE order_item_id = $1
	`

	var options []domain.OrderItemOption
	if err := r.db.SelectContext(ctx, &options, query, itemID); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get item options")
	}

	return options, nil
}

// GetByOrderNumber retrieves an order by its order number.
func (r *OrderRepository) GetByOrderNumber(restaurantID uuid.UUID, orderNumber string) (*domain.Order, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id FROM orders
		WHERE restaurant_id = $1 AND order_number = $2 AND deleted_at IS NULL
	`

	var orderID uuid.UUID
	err := r.db.GetContext(ctx, &orderID, query, restaurantID, orderNumber)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeOrderNotFound, "order not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get order by number")
	}

	return r.GetByID(orderID)
}

// Update updates an order.
func (r *OrderRepository) Update(order *domain.Order) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	order.UpdatedAt = time.Now()

	query := `
		UPDATE orders SET
			status = $2, payment_status = $3, payment_method = $4, subtotal = $5,
			tax = $6, discount = $7, total = $8, notes = $9, updated_at = $10
		WHERE id = $1 AND deleted_at IS NULL
	`

	result, err := r.db.ExecContext(ctx, query,
		order.ID,
		order.Status,
		order.PaymentStatus,
		order.PaymentMethod,
		order.Subtotal,
		order.Tax,
		order.Discount,
		order.Total,
		order.Notes,
		order.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update order")
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeOrderNotFound, "order not found")
	}

	return nil
}

// UpdateStatus updates only the order status.
func (r *OrderRepository) UpdateStatus(id uuid.UUID, status domain.OrderStatus) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	var completedAt interface{}
	if status == domain.OrderStatusCompleted {
		completedAt = now
	}

	query := `UPDATE orders SET status = $2, updated_at = $3, completed_at = $4 WHERE id = $1 AND deleted_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, id, status, now, completedAt)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update order status")
	}

	return nil
}

// UpdatePaymentStatus updates only the payment status.
func (r *OrderRepository) UpdatePaymentStatus(id uuid.UUID, status domain.PaymentStatus, method *domain.PaymentMethod) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE orders SET payment_status = $2, payment_method = $3, updated_at = $4 WHERE id = $1 AND deleted_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, id, status, method, time.Now())
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update payment status")
	}

	return nil
}

// Delete soft-deletes an order.
func (r *OrderRepository) Delete(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	query := `UPDATE orders SET deleted_at = $2, updated_at = $2 WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.db.ExecContext(ctx, query, id, now)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to delete order")
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeOrderNotFound, "order not found")
	}

	return nil
}

// List retrieves orders based on filters.
func (r *OrderRepository) List(filter domain.OrderFilter) ([]*domain.Order, int, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

	conditions = append(conditions, "deleted_at IS NULL")

	if filter.RestaurantID != nil {
		conditions = append(conditions, fmt.Sprintf("restaurant_id = $%d", argNum))
		args = append(args, *filter.RestaurantID)
		argNum++
	}

	if filter.TableID != nil {
		conditions = append(conditions, fmt.Sprintf("table_id = $%d", argNum))
		args = append(args, *filter.TableID)
		argNum++
	}

	if filter.Status != nil {
		conditions = append(conditions, fmt.Sprintf("status = $%d", argNum))
		args = append(args, *filter.Status)
		argNum++
	}

	if filter.PaymentStatus != nil {
		conditions = append(conditions, fmt.Sprintf("payment_status = $%d", argNum))
		args = append(args, *filter.PaymentStatus)
		argNum++
	}

	if filter.Type != nil {
		conditions = append(conditions, fmt.Sprintf("type = $%d", argNum))
		args = append(args, *filter.Type)
		argNum++
	}

	if filter.DateFrom != nil {
		conditions = append(conditions, fmt.Sprintf("created_at >= $%d", argNum))
		args = append(args, *filter.DateFrom)
		argNum++
	}

	if filter.DateTo != nil {
		conditions = append(conditions, fmt.Sprintf("created_at <= $%d", argNum))
		args = append(args, *filter.DateTo)
		argNum++
	}

	whereClause := strings.Join(conditions, " AND ")

	// Count total
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM orders WHERE %s", whereClause)
	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to count orders")
	}

	// Get orders
	query := fmt.Sprintf(`
		SELECT id, restaurant_id, table_id, customer_id, order_number, type, status,
			   payment_status, payment_method, subtotal, tax, discount, total, notes,
			   customer_name, customer_phone, created_at, updated_at, completed_at, deleted_at
		FROM orders
		WHERE %s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argNum, argNum+1)

	limit := filter.Limit
	if limit <= 0 {
		limit = 20
	}
	args = append(args, limit, filter.Offset)

	var orders []*domain.Order
	if err := r.db.SelectContext(ctx, &orders, query, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to list orders")
	}

	// Load items for each order
	for _, order := range orders {
		items, err := r.getOrderItems(ctx, order.ID)
		if err != nil {
			return nil, 0, err
		}
		order.Items = items
	}

	return orders, total, nil
}

// GetActiveOrders retrieves all active orders for a restaurant.
func (r *OrderRepository) GetActiveOrders(restaurantID uuid.UUID) ([]*domain.Order, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, restaurant_id, table_id, customer_id, order_number, type, status,
			   payment_status, payment_method, subtotal, tax, discount, total, notes,
			   customer_name, customer_phone, created_at, updated_at, completed_at, deleted_at
		FROM orders
		WHERE restaurant_id = $1 AND status NOT IN ('completed', 'cancelled') AND deleted_at IS NULL
		ORDER BY created_at
	`

	var orders []*domain.Order
	if err := r.db.SelectContext(ctx, &orders, query, restaurantID); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get active orders")
	}

	// Load items for each order
	for _, order := range orders {
		items, err := r.getOrderItems(ctx, order.ID)
		if err != nil {
			return nil, err
		}
		order.Items = items
	}

	return orders, nil
}

// GetOrdersByTable retrieves orders for a specific table.
func (r *OrderRepository) GetOrdersByTable(tableID uuid.UUID, activeOnly bool) ([]*domain.Order, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var query string
	if activeOnly {
		query = `
			SELECT id, restaurant_id, table_id, customer_id, order_number, type, status,
				   payment_status, payment_method, subtotal, tax, discount, total, notes,
				   customer_name, customer_phone, created_at, updated_at, completed_at, deleted_at
			FROM orders
			WHERE table_id = $1 AND status NOT IN ('completed', 'cancelled') AND deleted_at IS NULL
			ORDER BY created_at DESC
		`
	} else {
		query = `
			SELECT id, restaurant_id, table_id, customer_id, order_number, type, status,
				   payment_status, payment_method, subtotal, tax, discount, total, notes,
				   customer_name, customer_phone, created_at, updated_at, completed_at, deleted_at
			FROM orders
			WHERE table_id = $1 AND deleted_at IS NULL
			ORDER BY created_at DESC
		`
	}

	var orders []*domain.Order
	if err := r.db.SelectContext(ctx, &orders, query, tableID); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get table orders")
	}

	return orders, nil
}

// GenerateOrderNumber generates a unique order number.
func (r *OrderRepository) GenerateOrderNumber(restaurantID uuid.UUID) (string, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	return r.generateOrderNumberCtx(ctx, restaurantID)
}

func (r *OrderRepository) generateOrderNumberCtx(ctx context.Context, restaurantID uuid.UUID) (string, error) {
	// Get today's date prefix
	today := time.Now().Format("20060102")

	// Count today's orders for this restaurant
	query := `
		SELECT COUNT(*) FROM orders
		WHERE restaurant_id = $1 AND created_at >= $2::date AND created_at < ($2::date + interval '1 day')
	`

	var count int
	if err := r.db.GetContext(ctx, &count, query, restaurantID, today); err != nil {
		return "", err
	}

	// Format: YYYYMMDD-XXXX
	return fmt.Sprintf("%s-%04d", today, count+1), nil
}

func (r *OrderRepository) generateOrderNumberTx(tx *sqlx.Tx, restaurantID uuid.UUID) (string, error) {
	today := time.Now().Format("20060102")

	query := `
		SELECT COUNT(*) FROM orders
		WHERE restaurant_id = $1 AND created_at >= $2::date AND created_at < ($2::date + interval '1 day')
	`

	var count int
	if err := tx.Get(&count, query, restaurantID, today); err != nil {
		return "", err
	}

	return fmt.Sprintf("%s-%04d", today, count+1), nil
}

// GetStats retrieves order statistics for a restaurant.
func (r *OrderRepository) GetStats(restaurantID uuid.UUID, dateFrom, dateTo time.Time) (*domain.OrderStats, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT
			COUNT(*) as total_orders,
			COUNT(*) FILTER (WHERE status IN ('pending', 'confirmed', 'preparing')) as pending_orders,
			COUNT(*) FILTER (WHERE status IN ('served', 'completed')) as completed_orders,
			COALESCE(SUM(total) FILTER (WHERE status IN ('served', 'completed')), 0) as total_revenue,
			COALESCE(AVG(total) FILTER (WHERE status IN ('served', 'completed')), 0) as average_order
		FROM orders
		WHERE restaurant_id = $1 AND created_at >= $2 AND created_at <= $3 AND deleted_at IS NULL
	`

	var stats domain.OrderStats
	if err := r.db.GetContext(ctx, &stats, query, restaurantID, dateFrom, dateTo); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get order stats")
	}

	return &stats, nil
}

// GetPopularItems returns top-selling menu items for fulfilled orders in a date range.
func (r *OrderRepository) GetPopularItems(restaurantID uuid.UUID, dateFrom, dateTo time.Time, limit int) ([]domain.PopularItem, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	if limit <= 0 {
		limit = 10
	}

	query := `
		SELECT oi.menu_item_id, oi.name,
			COALESCE(SUM(oi.quantity), 0)::int AS quantity,
			COALESCE(SUM(oi.total_price), 0) AS revenue
		FROM order_items oi
		INNER JOIN orders o ON o.id = oi.order_id
		WHERE o.restaurant_id = $1 AND o.created_at >= $2 AND o.created_at <= $3
		  AND o.status IN ('served', 'completed') AND o.deleted_at IS NULL
		GROUP BY oi.menu_item_id, oi.name
		ORDER BY quantity DESC
		LIMIT $4
	`

	var items []domain.PopularItem
	if err := r.db.SelectContext(ctx, &items, query, restaurantID, dateFrom, dateTo, limit); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get popular items")
	}
	return items, nil
}

// UpdateItemStatus updates the status of an order item.
func (r *OrderRepository) UpdateItemStatus(itemID uuid.UUID, status domain.OrderItemStatus) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE order_items SET status = $2, updated_at = $3 WHERE id = $1`
	_, err := r.db.ExecContext(ctx, query, itemID, status, time.Now())
	return err
}

// ConfirmOrders transitions a batch of "pending" orders to "confirmed".
func (r *OrderRepository) ConfirmOrders(ids []uuid.UUID) error {
	if len(ids) == 0 {
		return nil
	}
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	// Build a parameterised ANY($1) using a UUID array.
	query := `UPDATE orders SET status = 'confirmed', updated_at = $2
			  WHERE id = ANY($1) AND status = 'pending'`
	_, err := r.db.ExecContext(ctx, query, ids, time.Now())
	return err
}

// PromoteOrderToPreparing sets the parent order's status to "preparing" when an item
// begins preparation, but only if the order is still in an early state (pending/confirmed).
// Returns the order UUID if the promotion actually happened, nil otherwise.
func (r *OrderRepository) PromoteOrderToPreparing(itemID uuid.UUID) (*uuid.UUID, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE orders SET status = 'preparing', updated_at = $2
		WHERE id = (SELECT order_id FROM order_items WHERE id = $1)
		  AND status IN ('pending', 'confirmed')
		RETURNING id
	`

	var orderID uuid.UUID
	err := r.db.GetContext(ctx, &orderID, query, itemID, time.Now())
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			// Order already in preparing/ready/served — no promotion needed.
			return nil, nil
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to promote order to preparing")
	}
	return &orderID, nil
}

// PromoteOrderToReadyIfAllItemsDone transitions the parent order to "ready" when
// every non-canceled item has reached "ready" or "served".
// Returns the order UUID if the promotion actually happened, nil otherwise.
func (r *OrderRepository) PromoteOrderToReadyIfAllItemsDone(itemID uuid.UUID) (*uuid.UUID, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	// Atomically update + return the affected order ID in one round-trip.
	query := `
		UPDATE orders SET status = 'ready', updated_at = $2
		WHERE id = (SELECT order_id FROM order_items WHERE id = $1)
		  AND status IN ('pending', 'confirmed', 'preparing')
		  AND NOT EXISTS (
			SELECT 1 FROM order_items
			WHERE order_id = (SELECT order_id FROM order_items WHERE id = $1)
			  AND status NOT IN ('ready', 'served', 'cancelled')
		  )
		RETURNING id
	`

	var orderID uuid.UUID
	err := r.db.GetContext(ctx, &orderID, query, itemID, time.Now())
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			// Condition not met — order not promoted (some items still in progress)
			return nil, nil
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to promote order to ready")
	}
	return &orderID, nil
}

// PromoteOrderToServedIfAllItemsServed transitions the parent order to "served" when
// every non-canceled item has reached "served".
// Returns the order UUID if the promotion actually happened, nil otherwise.
func (r *OrderRepository) PromoteOrderToServedIfAllItemsServed(itemID uuid.UUID) (*uuid.UUID, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE orders SET status = 'served', updated_at = $2
		WHERE id = (SELECT order_id FROM order_items WHERE id = $1)
		  AND status IN ('pending', 'confirmed', 'preparing', 'ready')
		  AND NOT EXISTS (
			SELECT 1 FROM order_items
			WHERE order_id = (SELECT order_id FROM order_items WHERE id = $1)
			  AND status NOT IN ('served', 'cancelled')
		  )
		RETURNING id
	`

	var orderID uuid.UUID
	err := r.db.GetContext(ctx, &orderID, query, itemID, time.Now())
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to promote order to served")
	}
	return &orderID, nil
}

// UpdateAllOrderItemsToStatus bulk-updates items within an order that are currently
// in one of fromStatuses, setting them to toStatus.  Used when a staff member
// advances the order-level status and needs the item list to stay consistent.
func (r *OrderRepository) UpdateAllOrderItemsToStatus(
	orderID uuid.UUID,
	fromStatuses []domain.OrderItemStatus,
	toStatus domain.OrderItemStatus,
) error {
	if len(fromStatuses) == 0 {
		return nil
	}

	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	// Build the IN-clause placeholders dynamically.
	placeholders := make([]string, len(fromStatuses))
	args := []interface{}{orderID, toStatus, time.Now()}
	for i, s := range fromStatuses {
		placeholders[i] = fmt.Sprintf("$%d", i+4)
		args = append(args, string(s))
	}

	query := fmt.Sprintf(
		`UPDATE order_items SET status = $2, updated_at = $3
		 WHERE order_id = $1 AND status IN (%s)`,
		strings.Join(placeholders, ", "),
	)

	_, err := r.db.ExecContext(ctx, query, args...)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to bulk-update order item statuses")
	}
	return nil
}

func (r *OrderRepository) AddItem(item *domain.OrderItem) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	item.ID = uuid.New()
	now := time.Now()
	item.CreatedAt = now
	item.UpdatedAt = now

	query := `
		INSERT INTO order_items (id, order_id, menu_item_id, variant_id, name, quantity, unit_price, total_price, notes, status, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
	`

	_, err := r.db.ExecContext(ctx, query,
		item.ID, item.OrderID, item.MenuItemID, item.VariantID, item.Name,
		item.Quantity, item.UnitPrice, item.TotalPrice, item.Notes, item.Status,
		item.CreatedAt, item.UpdatedAt,
	)
	return err
}

// RemoveItem removes an item from an order.
func (r *OrderRepository) RemoveItem(itemID uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	_, err := r.db.ExecContext(ctx, "DELETE FROM order_items WHERE id = $1", itemID)
	return err
}

// RequestBill sets the bill_requested_at timestamp on an order.
func (r *OrderRepository) RequestBill(ctx context.Context, orderID uuid.UUID) error {
	queryCtx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE orders
		SET    bill_requested_at = NOW(),
		       updated_at        = NOW()
		WHERE  id = $1
		  AND  deleted_at IS NULL
		  AND  bill_requested_at IS NULL
	`

	result, err := r.db.ExecContext(queryCtx, query, orderID)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to request bill")
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to check rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeOrderNotFound, "order not found or bill already requested")
	}

	return nil
}

// AcknowledgeBillRequest marks a bill request as acknowledged by a staff member.
func (r *OrderRepository) AcknowledgeBillRequest(ctx context.Context, orderID, acknowledgedByID uuid.UUID) error {
	queryCtx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE orders
		SET    bill_acknowledged_at    = NOW(),
		       bill_acknowledged_by_id = $1,
		       updated_at              = NOW()
		WHERE  id = $2
		  AND  deleted_at IS NULL
		  AND  bill_requested_at IS NOT NULL
		  AND  bill_acknowledged_at IS NULL
	`

	result, err := r.db.ExecContext(queryCtx, query, acknowledgedByID, orderID)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to acknowledge bill request")
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to check rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeOrderNotFound, "order not found or bill request already acknowledged")
	}

	return nil
}

// ProcessPayment atomically marks an order as paid and completed.
func (r *OrderRepository) ProcessPayment(ctx context.Context, input *domain.PaymentInput) error {
	queryCtx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE orders
		SET    status          = 'completed',
		       payment_status  = 'paid',
		       payment_method  = $1,
		       payment_amount  = $2,
		       paid_at         = NOW(),
		       paid_by_id      = $3,
		       completed_at    = NOW(),
		       updated_at      = NOW()
		WHERE  id = $4
		  AND  deleted_at IS NULL
		  AND  paid_at IS NULL
	`

	result, err := r.db.ExecContext(queryCtx, query,
		input.PaymentMethod,
		input.PaymentAmount,
		input.PaidByID,
		input.OrderID,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to process payment")
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to check rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeOrderNotFound, "order not found or already paid")
	}

	return nil
}

// GetPendingCleaningTables returns tables in cleaning status with their last completed order info.
func (r *OrderRepository) GetPendingCleaningTables(ctx context.Context, restaurantID uuid.UUID) ([]*domain.CleaningRequest, error) {
	queryCtx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT
			t.id                                                    AS table_id,
			CAST(t.table_number AS TEXT)                            AS table_number,
			COALESCE(t.location, '')                                AS location,
			COALESCE(lo.id, '00000000-0000-0000-0000-000000000000') AS order_id,
			COALESCE(lo.total, 0)                                   AS order_total,
			COALESCE(lo.completed_at, t.updated_at)                 AS completed_at,
			EXTRACT(EPOCH FROM (NOW() - COALESCE(lo.completed_at, t.updated_at)))/60 AS elapsed_minutes
		FROM tables t
		LEFT JOIN LATERAL (
			SELECT o.id, o.total, o.completed_at
			FROM orders o
			WHERE o.table_id = t.id
			  AND o.status = 'completed'
			  AND o.deleted_at IS NULL
			ORDER BY o.completed_at DESC NULLS LAST
			LIMIT 1
		) lo ON true
		WHERE t.restaurant_id = $1
		  AND t.status = 'cleaning'
		  AND t.deleted_at IS NULL
		ORDER BY COALESCE(lo.completed_at, t.updated_at) ASC
	`

	type cleaningRow struct {
		TableID        uuid.UUID `db:"table_id"`
		TableNumber    string    `db:"table_number"`
		Location       string    `db:"location"`
		OrderID        uuid.UUID `db:"order_id"`
		OrderTotal     int64     `db:"order_total"`
		CompletedAt    time.Time `db:"completed_at"`
		ElapsedMinutes float64   `db:"elapsed_minutes"`
	}

	var rows []cleaningRow
	err := r.db.SelectContext(queryCtx, &rows, query, restaurantID)
	if err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get pending cleaning tables")
	}

	requests := make([]*domain.CleaningRequest, len(rows))
	for i, row := range rows {
		requests[i] = &domain.CleaningRequest{
			TableID:        row.TableID,
			TableNumber:    row.TableNumber,
			Location:       row.Location,
			OrderID:        row.OrderID,
			OrderTotal:     row.OrderTotal,
			CompletedAt:    row.CompletedAt,
			ElapsedMinutes: int(row.ElapsedMinutes),
		}
	}

	return requests, nil
}

// GetPendingBillRequests returns all pending (unacknowledged) bill requests for a restaurant.
func (r *OrderRepository) GetPendingBillRequests(ctx context.Context, restaurantID uuid.UUID) ([]*domain.BillRequest, error) {
	queryCtx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT
			o.id                                                  AS order_id,
			o.order_number                                        AS order_number,
			COALESCE(CAST(t.table_number AS TEXT), '')             AS table_number,
			o.table_id                                            AS table_id,
			o.total                                               AS total_amount,
			o.bill_requested_at                                   AS requested_at,
			EXTRACT(EPOCH FROM (NOW() - o.bill_requested_at))/60  AS elapsed_minutes
		FROM orders o
		LEFT JOIN tables t ON t.id = o.table_id
		WHERE o.restaurant_id        = $1
		  AND o.bill_requested_at   IS NOT NULL
		  AND o.bill_acknowledged_at IS NULL
		  AND o.deleted_at          IS NULL
		ORDER BY o.bill_requested_at ASC
	`

	type billRequestRow struct {
		OrderID        uuid.UUID  `db:"order_id"`
		OrderNumber    string     `db:"order_number"`
		TableNumber    string     `db:"table_number"`
		TableID        *uuid.UUID `db:"table_id"`
		TotalAmount    int64      `db:"total_amount"`
		RequestedAt    time.Time  `db:"requested_at"`
		ElapsedMinutes float64    `db:"elapsed_minutes"`
	}

	var rows []billRequestRow
	err := r.db.SelectContext(queryCtx, &rows, query, restaurantID)
	if err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get pending bill requests")
	}

	requests := make([]*domain.BillRequest, len(rows))
	for i, row := range rows {
		requests[i] = &domain.BillRequest{
			OrderID:        row.OrderID,
			OrderNumber:    row.OrderNumber,
			TableNumber:    row.TableNumber,
			TableID:        row.TableID,
			TotalAmount:    row.TotalAmount,
			RequestedAt:    row.RequestedAt,
			ElapsedMinutes: int(row.ElapsedMinutes),
		}
	}

	return requests, nil
}
