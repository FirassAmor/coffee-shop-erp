package domain

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

// Table errors.
var (
	ErrTableNotFound      = errors.New("table not found")
	ErrInvalidTableNumber = errors.New("table number is required")
	ErrInvalidCapacity    = errors.New("capacity must be greater than 0")
	ErrInvalidTableStatus = errors.New("invalid table status")
	ErrMissingQRCode      = errors.New("qr_code is required")
	ErrTableNotAvailable  = errors.New("table is not available")
	ErrTableNotOccupied   = errors.New("table is not occupied")
	ErrSessionNotFound    = errors.New("table session not found")
	ErrSessionStillActive = errors.New("table already has an active session")
	ErrDuplicateTable     = errors.New("table number already exists in this restaurant")
	ErrDuplicateQRCode    = errors.New("qr code already in use")
)

// TableStatus represents the current status of a table.
type TableStatus string

const (
	TableStatusAvailable    TableStatus = "available"
	TableStatusOccupied     TableStatus = "occupied"
	TableStatusReserved     TableStatus = "reserved"
	TableStatusCleaning     TableStatus = "cleaning"
	TableStatusOutOfService TableStatus = "out_of_service"
)

// IsValid checks if the table status is valid.
func (s TableStatus) IsValid() bool {
	switch s {
	case TableStatusAvailable, TableStatusOccupied, TableStatusReserved,
		TableStatusCleaning, TableStatusOutOfService:
		return true
	}
	return false
}

// validTableTransitions defines allowed status transitions.
var validTableTransitions = map[TableStatus][]TableStatus{
	TableStatusAvailable: {
		TableStatusOccupied,
		TableStatusReserved,
		TableStatusOutOfService,
	},
	TableStatusOccupied: {
		TableStatusCleaning,
		TableStatusAvailable, // Direct release if no cleaning needed
		TableStatusOutOfService,
	},
	TableStatusReserved: {
		TableStatusOccupied,
		TableStatusAvailable,
		TableStatusOutOfService,
	},
	TableStatusCleaning: {
		TableStatusAvailable,
		TableStatusOutOfService,
	},
	TableStatusOutOfService: {
		TableStatusAvailable,
	},
}

// SessionStatus represents the status of a table session.
type SessionStatus string

const (
	SessionStatusActive    SessionStatus = "active"
	SessionStatusCompleted SessionStatus = "completed"
	SessionStatusCancelled SessionStatus = "cancelled" //nolint:misspell // DB value
)

// OrderSource represents the origin of an order.
type OrderSource string

const (
	OrderSourceQRScan     OrderSource = "QR_SCAN"
	OrderSourceCounter    OrderSource = "COUNTER"
	OrderSourcePhone      OrderSource = "PHONE"
	OrderSourceOnline     OrderSource = "ONLINE"
	OrderSourceThirdParty OrderSource = "THIRD_PARTY"
)

// Table represents a physical table in a restaurant.
type Table struct {
	ID             uuid.UUID   `db:"id" json:"id"`
	RestaurantID   uuid.UUID   `db:"restaurant_id" json:"restaurant_id"`
	TableNumber    int         `db:"table_number" json:"table_number"`
	Name           *string     `db:"name" json:"name,omitempty"`
	QRCode         string      `db:"qr_code" json:"qr_code"`
	QRCodeURL      *string     `db:"qr_code_url" json:"qr_code_url,omitempty"`
	QRCodeData     *string     `db:"qr_code_data" json:"qr_code_data,omitempty"`
	Capacity       int         `db:"capacity" json:"capacity"`
	Status         TableStatus `db:"status" json:"status"`
	Section        *string     `db:"section" json:"section,omitempty"`
	Location       *string     `db:"location" json:"location,omitempty"`
	CurrentOrderID *uuid.UUID  `db:"current_order_id" json:"current_order_id,omitempty"`
	OccupiedAt     *time.Time  `db:"occupied_at" json:"occupied_at,omitempty"`
	OccupiedBy     *string     `db:"occupied_by" json:"occupied_by,omitempty"`
	IsActive       bool        `db:"is_active" json:"is_active"`
	Notes          *string     `db:"notes" json:"notes,omitempty"`
	CreatedAt      time.Time   `db:"created_at" json:"created_at"`
	UpdatedAt      time.Time   `db:"updated_at" json:"updated_at"`
	DeletedAt      *time.Time  `db:"deleted_at" json:"deleted_at,omitempty"`

	// Loaded via joins
	CurrentOrder  *Order        `db:"-" json:"current_order,omitempty"`
	ActiveSession *TableSession `db:"-" json:"active_session,omitempty"`
}

// Validate validates the table fields.
func (t *Table) Validate() error {
	if t.RestaurantID == uuid.Nil {
		return fmt.Errorf("restaurant_id is required")
	}
	if t.TableNumber <= 0 {
		return ErrInvalidTableNumber
	}
	if t.Capacity <= 0 {
		return ErrInvalidCapacity
	}
	if t.QRCode == "" {
		return ErrMissingQRCode
	}
	if !t.Status.IsValid() {
		return ErrInvalidTableStatus
	}
	return nil
}

// IsAvailable returns true if the table is available for seating.
func (t *Table) IsAvailable() bool {
	return t.Status == TableStatusAvailable
}

// IsOccupied returns true if the table is currently occupied.
func (t *Table) IsOccupied() bool {
	return t.Status == TableStatusOccupied
}

// CanTransitionTo checks if a status transition is allowed.
func (t *Table) CanTransitionTo(newStatus TableStatus) bool {
	allowed, exists := validTableTransitions[t.Status]
	if !exists {
		return false
	}
	for _, s := range allowed {
		if newStatus == s {
			return true
		}
	}
	return false
}

// SetOccupied transitions the table to occupied status.
func (t *Table) SetOccupied(orderID *uuid.UUID, occupiedBy string) error {
	if !t.CanTransitionTo(TableStatusOccupied) {
		return fmt.Errorf("cannot occupy table: current status is %s", t.Status)
	}
	now := time.Now()
	t.Status = TableStatusOccupied
	t.CurrentOrderID = orderID
	t.OccupiedAt = &now
	if occupiedBy != "" {
		t.OccupiedBy = &occupiedBy
	}
	t.UpdatedAt = now
	return nil
}

// SetCleaning transitions the table to cleaning status.
func (t *Table) SetCleaning() error {
	if !t.CanTransitionTo(TableStatusCleaning) {
		return fmt.Errorf("cannot set cleaning: current status is %s", t.Status)
	}
	t.Status = TableStatusCleaning
	t.CurrentOrderID = nil
	t.UpdatedAt = time.Now()
	return nil
}

// SetAvailable transitions the table to available status and clears occupancy data.
func (t *Table) SetAvailable() error {
	if !t.CanTransitionTo(TableStatusAvailable) {
		return fmt.Errorf("cannot set available: current status is %s", t.Status)
	}
	t.Status = TableStatusAvailable
	t.CurrentOrderID = nil
	t.OccupiedAt = nil
	t.OccupiedBy = nil
	t.UpdatedAt = time.Now()
	return nil
}

// SetReserved transitions the table to reserved status.
func (t *Table) SetReserved() error {
	if !t.CanTransitionTo(TableStatusReserved) {
		return fmt.Errorf("cannot set reserved: current status is %s", t.Status)
	}
	t.Status = TableStatusReserved
	t.UpdatedAt = time.Now()
	return nil
}

// SetOutOfService transitions the table to out-of-service status.
func (t *Table) SetOutOfService() error {
	if !t.CanTransitionTo(TableStatusOutOfService) {
		return fmt.Errorf("cannot set out of service: current status is %s", t.Status)
	}
	t.Status = TableStatusOutOfService
	t.CurrentOrderID = nil
	t.OccupiedAt = nil
	t.OccupiedBy = nil
	t.UpdatedAt = time.Now()
	return nil
}

// GetOccupancyDuration returns how long the table has been occupied.
// Returns 0 if the table is not occupied.
func (t *Table) GetOccupancyDuration() time.Duration {
	if t.OccupiedAt == nil {
		return 0
	}
	return time.Since(*t.OccupiedAt)
}

// TableSession represents a dining session at a table, used for occupancy tracking and analytics.
type TableSession struct {
	ID              uuid.UUID     `db:"id" json:"id"`
	TableID         uuid.UUID     `db:"table_id" json:"table_id"`
	RestaurantID    *uuid.UUID    `db:"restaurant_id" json:"restaurant_id,omitempty"`
	OrderID         *uuid.UUID    `db:"order_id" json:"order_id,omitempty"`
	CustomerName    *string       `db:"customer_name" json:"customer_name,omitempty"`
	PartySize       int           `db:"party_size" json:"party_size"`
	StartedAt       time.Time     `db:"started_at" json:"started_at"`
	EndedAt         *time.Time    `db:"ended_at" json:"ended_at,omitempty"`
	DurationMinutes *int          `db:"duration_minutes" json:"duration_minutes,omitempty"`
	CustomerCount   *int          `db:"customer_count" json:"customer_count,omitempty"`
	TotalAmount     *int64        `db:"total_amount" json:"total_amount,omitempty"` // In cents
	Status          SessionStatus `db:"status" json:"status"`
	Notes           *string       `db:"notes" json:"notes,omitempty"`
	CreatedAt       time.Time     `db:"created_at" json:"created_at"`
}

// Validate validates the table session fields.
func (s *TableSession) Validate() error {
	if s.TableID == uuid.Nil {
		return fmt.Errorf("table_id is required")
	}
	if s.PartySize <= 0 {
		return fmt.Errorf("party_size must be greater than 0")
	}
	if s.EndedAt != nil && s.EndedAt.Before(s.StartedAt) {
		return fmt.Errorf("ended_at cannot be before started_at")
	}
	return nil
}

// IsActive returns true if the session is still active.
func (s *TableSession) IsActive() bool {
	return s.EndedAt == nil && s.Status == SessionStatusActive
}

// End ends the session, calculates duration, and records the total amount.
func (s *TableSession) End(totalAmount int64) {
	now := time.Now()
	s.EndedAt = &now
	duration := int(now.Sub(s.StartedAt).Minutes())
	s.DurationMinutes = &duration
	s.TotalAmount = &totalAmount
	s.Status = SessionStatusCompleted
}

// Cancel cancels the session.
func (s *TableSession) Cancel() {
	now := time.Now()
	s.EndedAt = &now
	duration := int(now.Sub(s.StartedAt).Minutes())
	s.DurationMinutes = &duration
	s.Status = SessionStatusCancelled
}

// TableFilter contains filters for querying tables.
type TableFilter struct {
	RestaurantID *uuid.UUID
	Status       *TableStatus
	Section      *string
	Location     *string
	MinCapacity  *int
	MaxCapacity  *int
	IsActive     *bool
	Limit        int
	Offset       int
}

// SessionFilter contains filters for querying table sessions.
type SessionFilter struct {
	RestaurantID *uuid.UUID
	TableID      *uuid.UUID
	Status       *SessionStatus
	StartDate    *time.Time
	EndDate      *time.Time
	MinDuration  *int
	MaxDuration  *int
	Limit        int
	Offset       int
}

// WaiterRequestStatus represents the status of a waiter request.
type WaiterRequestStatus string

const (
	WaiterRequestStatusPending      WaiterRequestStatus = "pending"
	WaiterRequestStatusAcknowledged WaiterRequestStatus = "acknowledged"
	WaiterRequestStatusCompleted    WaiterRequestStatus = "completed"
	WaiterRequestStatusCancelled    WaiterRequestStatus = "cancelled" //nolint:misspell // DB value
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

	// SetCurrentOrder links a table to its current order.
	SetCurrentOrder(tableID uuid.UUID, orderID *uuid.UUID) error

	// Session operations
	CreateSession(session *TableSession) error
	GetActiveSession(tableID uuid.UUID) (*TableSession, error)
	GetSessionByID(sessionID uuid.UUID) (*TableSession, error)
	UpdateSession(session *TableSession) error
	EndSession(sessionID uuid.UUID) error
	ListSessions(filter SessionFilter) ([]*TableSession, int, error)

	// Session analytics
	GetAverageSessionDuration(restaurantID uuid.UUID) (float64, error)
	GetTableSessionCount(tableID uuid.UUID) (int, error)

	// Waiter request operations
	CreateWaiterRequest(request *WaiterRequest) error
	GetWaiterRequest(id uuid.UUID) (*WaiterRequest, error)
	ListWaiterRequests(filter WaiterRequestFilter) ([]*WaiterRequest, error)
	UpdateWaiterRequestStatus(id uuid.UUID, status WaiterRequestStatus, acknowledgedBy *uuid.UUID) error
	GetPendingWaiterRequest(tableID uuid.UUID) (*WaiterRequest, error)
}
