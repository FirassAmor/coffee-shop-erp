package domain

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
)

// Order errors
var (
	ErrOrderNotFound          = errors.New("order not found")
	ErrOrderCannotBeCancelled = errors.New("order cannot be cancelled in current status") //nolint:misspell // public API
)

// OrderStatus represents the current status of an order.
type OrderStatus string

const (
	OrderStatusPending   OrderStatus = "pending"
	OrderStatusConfirmed OrderStatus = "confirmed"
	OrderStatusPreparing OrderStatus = "preparing"
	OrderStatusReady     OrderStatus = "ready"
	OrderStatusServed    OrderStatus = "served"
	OrderStatusCompleted OrderStatus = "completed"
	OrderStatusCancelled OrderStatus = "cancelled" //nolint:misspell // DB value
)

// OrderType represents the type of order.
type OrderType string

const (
	OrderTypeDineIn   OrderType = "dine_in"
	OrderTypeTakeout  OrderType = "takeout"
	OrderTypeDelivery OrderType = "delivery"
)

// PaymentStatus represents the payment status of an order.
type PaymentStatus string

const (
	PaymentStatusPending  PaymentStatus = "pending"
	PaymentStatusPaid     PaymentStatus = "paid"
	PaymentStatusFailed   PaymentStatus = "failed"
	PaymentStatusRefunded PaymentStatus = "refunded"
)

// PaymentMethod represents the method of payment.
type PaymentMethod string

const (
	PaymentMethodCash   PaymentMethod = "cash"
	PaymentMethodCard   PaymentMethod = "card"
	PaymentMethodMobile PaymentMethod = "mobile"
	PaymentMethodCheck  PaymentMethod = "check"
	PaymentMethodOther  PaymentMethod = "other"
)

// Order represents a customer order.
type Order struct {
	ID            uuid.UUID      `db:"id" json:"id"`
	RestaurantID  uuid.UUID      `db:"restaurant_id" json:"restaurant_id"`
	TableID       *uuid.UUID     `db:"table_id" json:"table_id,omitempty"`
	CustomerID    *uuid.UUID     `db:"customer_id" json:"customer_id,omitempty"`
	OrderNumber   string         `db:"order_number" json:"order_number"`
	Type          OrderType      `db:"type" json:"type"`
	Status        OrderStatus    `db:"status" json:"status"`
	PaymentStatus PaymentStatus  `db:"payment_status" json:"payment_status"`
	PaymentMethod *PaymentMethod `db:"payment_method" json:"payment_method,omitempty"`
	Subtotal      int64          `db:"subtotal" json:"subtotal"` // In cents
	Tax           int64          `db:"tax" json:"tax"`           // In cents
	Discount      int64          `db:"discount" json:"discount"` // In cents
	Total         int64          `db:"total" json:"total"`       // In cents
	Notes         *string        `db:"notes" json:"notes,omitempty"`
	CustomerName  *string        `db:"customer_name" json:"customer_name,omitempty"`
	CustomerPhone *string        `db:"customer_phone" json:"customer_phone,omitempty"`
	CreatedAt     time.Time      `db:"created_at" json:"created_at"`
	UpdatedAt     time.Time      `db:"updated_at" json:"updated_at"`
	CompletedAt   *time.Time     `db:"completed_at" json:"completed_at,omitempty"`
	DeletedAt     *time.Time     `db:"deleted_at" json:"deleted_at,omitempty"`

	// Payment tracking
	PaidAt        *time.Time `db:"paid_at" json:"paid_at,omitempty"`
	PaidByID      *uuid.UUID `db:"paid_by_id" json:"paid_by_id,omitempty"`
	PaymentAmount *int64     `db:"payment_amount" json:"payment_amount,omitempty"`

	// Bill request tracking
	BillRequestedAt      *time.Time `db:"bill_requested_at" json:"bill_requested_at,omitempty"`
	BillAcknowledgedAt   *time.Time `db:"bill_acknowledged_at" json:"bill_acknowledged_at,omitempty"`
	BillAcknowledgedByID *uuid.UUID `db:"bill_acknowledged_by_id" json:"bill_acknowledged_by_id,omitempty"`

	// Loaded via joins
	Items []OrderItem `db:"-" json:"items,omitempty"`
	Table *Table      `db:"-" json:"table,omitempty"`
}

// CalculateTotal recalculates the order total.
func (o *Order) CalculateTotal() {
	o.Total = o.Subtotal + o.Tax - o.Discount
}

// IsActive returns true if the order is still being processed.
func (o *Order) IsActive() bool {
	return o.Status != OrderStatusCompleted && o.Status != OrderStatusCancelled
}

// CanBeCancelled returns true if the order can still be canceled by a customer.
// Pending and confirmed orders are self-cancellable (kitchen acknowledged but not started).
//
//nolint:misspell // public API method name
func (o *Order) CanBeCancelled() bool {
	return o.Status == OrderStatusPending || o.Status == OrderStatusConfirmed
}

// CanBeCancelledByStaff returns true if staff (owner/manager/staff/kitchen) can cancel the order.
// Any non-terminal order can be cancelled by staff.
//
//nolint:misspell // public API method name
func (o *Order) CanBeCancelledByStaff() bool {
	return o.Status != OrderStatusCompleted && o.Status != OrderStatusCancelled
}

// HasPendingBillRequest checks if bill was requested but not acknowledged.
func (o *Order) HasPendingBillRequest() bool {
	return o.BillRequestedAt != nil && o.BillAcknowledgedAt == nil
}

// CanBePaidFor returns true if the order is in a status that allows payment processing.
func (o *Order) CanBePaidFor() bool {
	return o.Status == OrderStatusReady || o.Status == OrderStatusServed
}

// PaymentInput represents the input for processing a payment on an order.
type PaymentInput struct {
	OrderID       uuid.UUID
	PaymentMethod PaymentMethod
	PaymentAmount int64
	PaidByID      uuid.UUID
}

// CleaningRequest represents a table that needs cleaning after order completion.
type CleaningRequest struct {
	TableID        uuid.UUID
	TableNumber    string
	Location       string
	OrderID        uuid.UUID
	OrderTotal     int64
	CompletedAt    time.Time
	ElapsedMinutes int
}

// BillRequest represents a bill request notification for staff.
type BillRequest struct {
	OrderID        uuid.UUID
	OrderNumber    string
	TableNumber    string
	TableID        *uuid.UUID
	TotalAmount    int64
	RequestedAt    time.Time
	ElapsedMinutes int
}

// OrderItem represents a single item in an order.
type OrderItem struct {
	ID         uuid.UUID       `db:"id" json:"id"`
	OrderID    uuid.UUID       `db:"order_id" json:"order_id"`
	MenuItemID uuid.UUID       `db:"menu_item_id" json:"menu_item_id"`
	VariantID  *uuid.UUID      `db:"variant_id" json:"variant_id,omitempty"`
	Name       string          `db:"name" json:"name"`
	Quantity   int             `db:"quantity" json:"quantity"`
	UnitPrice  int64           `db:"unit_price" json:"unit_price"`   // In cents
	TotalPrice int64           `db:"total_price" json:"total_price"` // In cents
	Notes      *string         `db:"notes" json:"notes,omitempty"`
	Status     OrderItemStatus `db:"status" json:"status"`
	CreatedAt  time.Time       `db:"created_at" json:"created_at"`
	UpdatedAt  time.Time       `db:"updated_at" json:"updated_at"`

	// Loaded via joins
	Options []OrderItemOption `db:"-" json:"options,omitempty"`
}

// OrderItemStatus represents the status of an individual item.
type OrderItemStatus string

const (
	OrderItemStatusPending   OrderItemStatus = "pending"
	OrderItemStatusPreparing OrderItemStatus = "preparing"
	OrderItemStatusReady     OrderItemStatus = "ready"
	OrderItemStatusServed    OrderItemStatus = "served"
)

// OrderItemOption represents a selected option for an order item.
type OrderItemOption struct {
	ID          uuid.UUID `db:"id" json:"id"`
	OrderItemID uuid.UUID `db:"order_item_id" json:"order_item_id"`
	OptionID    uuid.UUID `db:"option_id" json:"option_id"`
	Name        string    `db:"name" json:"name"`
	Quantity    int       `db:"quantity" json:"quantity"`
	Price       int64     `db:"price" json:"price"` // In cents
	CreatedAt   time.Time `db:"created_at" json:"created_at"`
}

// OrderFilter contains filters for querying orders.
type OrderFilter struct {
	RestaurantID  *uuid.UUID
	TableID       *uuid.UUID
	CustomerID    *uuid.UUID
	Status        *OrderStatus
	PaymentStatus *PaymentStatus
	Type          *OrderType
	DateFrom      *time.Time
	DateTo        *time.Time
	Limit         int
	Offset        int
}

// OrderStats contains order statistics.
type OrderStats struct {
	TotalOrders     int   `json:"total_orders"`
	PendingOrders   int   `json:"pending_orders"`
	CompletedOrders int   `json:"completed_orders"`
	TotalRevenue    int64 `json:"total_revenue"`
	AverageOrder    int64 `json:"average_order"`
}

// PopularItem represents a menu item's sales aggregate for a period.
type PopularItem struct {
	MenuItemID uuid.UUID `db:"menu_item_id" json:"menu_item_id"`
	Name       string    `db:"name" json:"name"`
	Quantity   int       `db:"quantity" json:"quantity"`
	Revenue    int64     `db:"revenue" json:"revenue"` // cents
}

// OrderRepository defines the interface for order data access.
type OrderRepository interface {
	// Create inserts a new order with its items.
	Create(order *Order) error

	// GetByID retrieves an order by ID with items.
	GetByID(id uuid.UUID) (*Order, error)

	// GetByOrderNumber retrieves an order by its order number.
	GetByOrderNumber(restaurantID uuid.UUID, orderNumber string) (*Order, error)

	// Update updates an order.
	Update(order *Order) error

	// UpdateStatus updates only the order status.
	UpdateStatus(id uuid.UUID, status OrderStatus) error

	// UpdatePaymentStatus updates only the payment status.
	UpdatePaymentStatus(id uuid.UUID, status PaymentStatus, method *PaymentMethod) error

	// Delete soft-deletes an order.
	Delete(id uuid.UUID) error

	// List retrieves orders based on filters.
	List(filter OrderFilter) ([]*Order, int, error)

	// GetActiveOrders retrieves all active orders for a restaurant.
	GetActiveOrders(restaurantID uuid.UUID) ([]*Order, error)

	// GetOrdersByTable retrieves orders for a specific table.
	GetOrdersByTable(tableID uuid.UUID, activeOnly bool) ([]*Order, error)

	// GenerateOrderNumber generates a unique order number.
	GenerateOrderNumber(restaurantID uuid.UUID) (string, error)

	// GetStats retrieves order statistics for a restaurant.
	GetStats(restaurantID uuid.UUID, dateFrom, dateTo time.Time) (*OrderStats, error)

	// GetPopularItems returns top-selling menu items for completed orders in a date range.
	GetPopularItems(restaurantID uuid.UUID, dateFrom, dateTo time.Time, limit int) ([]PopularItem, error)

	// Item operations
	UpdateItemStatus(itemID uuid.UUID, status OrderItemStatus) error
	AddItem(item *OrderItem) error
	RemoveItem(itemID uuid.UUID) error

	// PromoteOrderToPreparing sets the order status to "preparing" if it is
	// currently "pending" or "confirmed". It resolves the order from itemID.
	// Returns the promoted order UUID, or nil when the order was already in a
	// later state (no-op).
	PromoteOrderToPreparing(itemID uuid.UUID) (*uuid.UUID, error)

	// PromoteOrderToReadyIfAllItemsDone transitions the parent order to "ready"
	// when every non-canceled item has reached "ready" or "served".
	// Returns the promoted order UUID, or nil when the condition is not met.
	PromoteOrderToReadyIfAllItemsDone(itemID uuid.UUID) (*uuid.UUID, error)

	// PromoteOrderToServedIfAllItemsServed transitions the parent order to "served"
	// when every non-canceled item has reached "served".
	// Returns the promoted order UUID, or nil when the condition is not met.
	PromoteOrderToServedIfAllItemsServed(itemID uuid.UUID) (*uuid.UUID, error)

	// UpdateAllOrderItemsToStatus bulk-updates items in an order that are
	// currently in one of fromStatuses, setting them to toStatus.
	UpdateAllOrderItemsToStatus(orderID uuid.UUID, fromStatuses []OrderItemStatus, toStatus OrderItemStatus) error

	// ConfirmOrders transitions a batch of "pending" orders to "confirmed" so
	// customers can no longer self-cancel them. IDs not in "pending" state are
	// silently skipped.
	ConfirmOrders(ids []uuid.UUID) error

	// Bill request operations
	RequestBill(ctx context.Context, orderID uuid.UUID) error
	AcknowledgeBillRequest(ctx context.Context, orderID, acknowledgedByID uuid.UUID) error
	GetPendingBillRequests(ctx context.Context, restaurantID uuid.UUID) ([]*BillRequest, error)

	// Payment operations
	ProcessPayment(ctx context.Context, input *PaymentInput) error
	GetPendingCleaningTables(ctx context.Context, restaurantID uuid.UUID) ([]*CleaningRequest, error)
}
