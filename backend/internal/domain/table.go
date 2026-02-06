package domain

import (
	"time"

	"github.com/google/uuid"
)

// TableStatus represents the current status of a table.
type TableStatus string

const (
	TableStatusAvailable TableStatus = "available"
	TableStatusOccupied  TableStatus = "occupied"
	TableStatusReserved  TableStatus = "reserved"
	TableStatusCleaning  TableStatus = "cleaning"
)

// Table represents a table in a restaurant.
type Table struct {
	ID           uuid.UUID   `db:"id" json:"id"`
	RestaurantID uuid.UUID   `db:"restaurant_id" json:"restaurant_id"`
	TableNumber  int         `db:"table_number" json:"table_number"`
	Name         *string     `db:"name" json:"name,omitempty"` // Optional name (e.g., "Window Seat")
	QRCode       string      `db:"qr_code" json:"qr_code"`
	Capacity     int         `db:"capacity" json:"capacity"`
	Status       TableStatus `db:"status" json:"status"`
	Section      *string     `db:"section" json:"section,omitempty"` // e.g., "Patio", "Main Floor"
	Notes        *string     `db:"notes" json:"notes,omitempty"`
	CreatedAt    time.Time   `db:"created_at" json:"created_at"`
	UpdatedAt    time.Time   `db:"updated_at" json:"updated_at"`
	DeletedAt    *time.Time  `db:"deleted_at" json:"deleted_at,omitempty"`

	// Current session info (loaded via joins)
	CurrentOrder *Order `db:"-" json:"current_order,omitempty"`
}

// IsAvailable returns true if the table is available for seating.
func (t *Table) IsAvailable() bool {
	return t.Status == TableStatusAvailable
}

// TableSession represents a dining session at a table.
type TableSession struct {
	ID           uuid.UUID  `db:"id" json:"id"`
	TableID      uuid.UUID  `db:"table_id" json:"table_id"`
	CustomerName *string    `db:"customer_name" json:"customer_name,omitempty"`
	PartySize    int        `db:"party_size" json:"party_size"`
	StartedAt    time.Time  `db:"started_at" json:"started_at"`
	EndedAt      *time.Time `db:"ended_at" json:"ended_at,omitempty"`
	Notes        *string    `db:"notes" json:"notes,omitempty"`
	CreatedAt    time.Time  `db:"created_at" json:"created_at"`
}

// IsActive returns true if the session is still active.
func (s *TableSession) IsActive() bool {
	return s.EndedAt == nil
}

// TableFilter contains filters for querying tables.
type TableFilter struct {
	RestaurantID *uuid.UUID
	Status       *TableStatus
	Section      *string
	MinCapacity  *int
	Limit        int
	Offset       int
}

// WaiterRequestStatus represents the status of a waiter request.
type WaiterRequestStatus string

const (
	WaiterRequestStatusPending      WaiterRequestStatus = "pending"
	WaiterRequestStatusAcknowledged WaiterRequestStatus = "acknowledged"
	WaiterRequestStatusCompleted    WaiterRequestStatus = "completed"
	WaiterRequestStatusCancelled    WaiterRequestStatus = "cancelled"
)

// WaiterRequestType represents the type of waiter request.
type WaiterRequestType string

const (
	WaiterRequestTypeAssistance WaiterRequestType = "assistance"
	WaiterRequestTypeBill       WaiterRequestType = "bill"
	WaiterRequestTypeOrder      WaiterRequestType = "order"
	WaiterRequestTypeOther      WaiterRequestType = "other"
)

// WaiterRequest represents a request for waiter assistance from a table.
type WaiterRequest struct {
	ID             uuid.UUID           `db:"id" json:"id"`
	TableID        uuid.UUID           `db:"table_id" json:"tableId"`
	RestaurantID   uuid.UUID           `db:"restaurant_id" json:"restaurantId"`
	SessionID      *uuid.UUID          `db:"session_id" json:"sessionId,omitempty"`
	Type           WaiterRequestType   `db:"type" json:"type"`
	Status         WaiterRequestStatus `db:"status" json:"status"`
	Notes          *string             `db:"notes" json:"notes,omitempty"`
	RequestedAt    time.Time           `db:"requested_at" json:"requestedAt"`
	AcknowledgedAt *time.Time          `db:"acknowledged_at" json:"acknowledgedAt,omitempty"`
	AcknowledgedBy *uuid.UUID          `db:"acknowledged_by" json:"acknowledgedBy,omitempty"`
	CompletedAt    *time.Time          `db:"completed_at" json:"completedAt,omitempty"`
	CreatedAt      time.Time           `db:"created_at" json:"createdAt"`

	// Loaded via joins
	Table *Table `db:"-" json:"table,omitempty"`
}

// IsPending returns true if the request is still pending.
func (r *WaiterRequest) IsPending() bool {
	return r.Status == WaiterRequestStatusPending
}

// WaiterRequestFilter contains filters for querying waiter requests.
type WaiterRequestFilter struct {
	RestaurantID *uuid.UUID
	TableID      *uuid.UUID
	Status       *WaiterRequestStatus
	Type         *WaiterRequestType
	Limit        int
	Offset       int
}

// TableRepository defines the interface for table data access.
type TableRepository interface {
	// Create inserts a new table.
	Create(table *Table) error

	// GetByID retrieves a table by ID.
	GetByID(id uuid.UUID) (*Table, error)

	// GetByQRCode retrieves a table by its QR code.
	GetByQRCode(qrCode string) (*Table, error)

	// GetByNumber retrieves a table by its number within a restaurant.
	GetByNumber(restaurantID uuid.UUID, tableNumber int) (*Table, error)

	// Update updates a table.
	Update(table *Table) error

	// UpdateStatus updates only the table status.
	UpdateStatus(id uuid.UUID, status TableStatus) error

	// Delete soft-deletes a table.
	Delete(id uuid.UUID) error

	// List retrieves tables based on filters.
	List(filter TableFilter) ([]*Table, error)

	// GetByRestaurant retrieves all tables for a restaurant.
	GetByRestaurant(restaurantID uuid.UUID) ([]*Table, error)

	// QRCodeExists checks if a QR code is already in use.
	QRCodeExists(qrCode string, excludeID *uuid.UUID) (bool, error)

	// TableNumberExists checks if a table number exists in a restaurant.
	TableNumberExists(restaurantID uuid.UUID, tableNumber int, excludeID *uuid.UUID) (bool, error)

	// Session operations
	CreateSession(session *TableSession) error
	GetActiveSession(tableID uuid.UUID) (*TableSession, error)
	EndSession(sessionID uuid.UUID) error

	// Waiter request operations
	CreateWaiterRequest(request *WaiterRequest) error
	GetWaiterRequest(id uuid.UUID) (*WaiterRequest, error)
	ListWaiterRequests(filter WaiterRequestFilter) ([]*WaiterRequest, error)
	UpdateWaiterRequestStatus(id uuid.UUID, status WaiterRequestStatus, acknowledgedBy *uuid.UUID) error
	GetPendingWaiterRequest(tableID uuid.UUID) (*WaiterRequest, error)
}
