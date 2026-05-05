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
)

// Column lists for DRY queries.
const (
	tableColumns = `id, restaurant_id, table_number, name, qr_code, capacity, status,
		section, location, qr_code_url, qr_code_data, current_order_id,
		occupied_at, occupied_by, is_active, notes, created_at, updated_at, deleted_at`

	sessionColumns = `id, table_id, restaurant_id, order_id, customer_name, party_size,
		started_at, ended_at, duration_minutes, customer_count, total_amount,
		status, notes, created_at`
)

// TableRepository implements domain.TableRepository using PostgreSQL.
type TableRepository struct {
	db *DB
}

// NewTableRepository creates a new TableRepository.
func NewTableRepository(db *DB) *TableRepository {
	return &TableRepository{db: db}
}

// Create inserts a new table.
func (r *TableRepository) Create(table *domain.Table) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		INSERT INTO tables (
			id, restaurant_id, table_number, name, qr_code, capacity, status,
			section, location, qr_code_url, qr_code_data, current_order_id,
			occupied_at, occupied_by, is_active, notes, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7,
			$8, $9, $10, $11, $12,
			$13, $14, $15, $16, $17, $18
		)
	`

	now := time.Now()
	table.ID = uuid.New()
	table.CreatedAt = now
	table.UpdatedAt = now

	_, err := r.db.ExecContext(ctx, query,
		table.ID,
		table.RestaurantID,
		table.TableNumber,
		table.Name,
		table.QRCode,
		table.Capacity,
		table.Status,
		table.Section,
		table.Location,
		table.QRCodeURL,
		table.QRCodeData,
		table.CurrentOrderID,
		table.OccupiedAt,
		table.OccupiedBy,
		table.IsActive,
		table.Notes,
		table.CreatedAt,
		table.UpdatedAt,
	)

	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			return errors.Conflict("table number or QR code already exists")
		}
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create table")
	}

	return nil
}

// GetByID retrieves a table by ID.
func (r *TableRepository) GetByID(id uuid.UUID) (*domain.Table, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := fmt.Sprintf(`SELECT %s FROM tables WHERE id = $1 AND deleted_at IS NULL`, tableColumns)

	var table domain.Table
	err := r.db.GetContext(ctx, &table, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeTableNotFound, "table not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get table")
	}

	return &table, nil
}

// GetByQRCode retrieves a table by its QR code.
func (r *TableRepository) GetByQRCode(qrCode string) (*domain.Table, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := fmt.Sprintf(`SELECT %s FROM tables WHERE qr_code = $1 AND deleted_at IS NULL`, tableColumns)

	var table domain.Table
	err := r.db.GetContext(ctx, &table, query, qrCode)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeInvalidQRCode, "invalid QR code")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get table by QR code")
	}

	return &table, nil
}

// GetByNumber retrieves a table by its number within a restaurant.
func (r *TableRepository) GetByNumber(restaurantID uuid.UUID, tableNumber int) (*domain.Table, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := fmt.Sprintf(`
		SELECT %s FROM tables
		WHERE restaurant_id = $1 AND table_number = $2 AND deleted_at IS NULL
	`, tableColumns)

	var table domain.Table
	err := r.db.GetContext(ctx, &table, query, restaurantID, tableNumber)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeTableNotFound, "table not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get table by number")
	}

	return &table, nil
}

// Update updates a table.
func (r *TableRepository) Update(table *domain.Table) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE tables SET
			table_number = $2, name = $3, qr_code = $4, capacity = $5,
			status = $6, section = $7, location = $8, qr_code_url = $9,
			qr_code_data = $10, current_order_id = $11, occupied_at = $12,
			occupied_by = $13, is_active = $14, notes = $15, updated_at = $16
		WHERE id = $1 AND deleted_at IS NULL
	`

	table.UpdatedAt = time.Now()

	result, err := r.db.ExecContext(ctx, query,
		table.ID,
		table.TableNumber,
		table.Name,
		table.QRCode,
		table.Capacity,
		table.Status,
		table.Section,
		table.Location,
		table.QRCodeURL,
		table.QRCodeData,
		table.CurrentOrderID,
		table.OccupiedAt,
		table.OccupiedBy,
		table.IsActive,
		table.Notes,
		table.UpdatedAt,
	)
	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			return errors.Conflict("table number or QR code already exists")
		}
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update table")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeTableNotFound, "table not found")
	}

	return nil
}

// UpdateStatus updates only the table status.
func (r *TableRepository) UpdateStatus(id uuid.UUID, status domain.TableStatus) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE tables SET status = $2, updated_at = $3 WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.db.ExecContext(ctx, query, id, status, time.Now())
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update table status")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeTableNotFound, "table not found")
	}

	return nil
}

// Delete hard-deletes a table from the database.
func (r *TableRepository) Delete(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `DELETE FROM tables WHERE id = $1`

	result, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to delete table")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeTableNotFound, "table not found")
	}

	return nil
}

// List retrieves tables based on filters.
func (r *TableRepository) List(filter domain.TableFilter) ([]*domain.Table, error) {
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

	if filter.Status != nil {
		conditions = append(conditions, fmt.Sprintf("status = $%d", argNum))
		args = append(args, *filter.Status)
		argNum++
	}

	if filter.Section != nil {
		conditions = append(conditions, fmt.Sprintf("section = $%d", argNum))
		args = append(args, *filter.Section)
		argNum++
	}

	if filter.Location != nil {
		conditions = append(conditions, fmt.Sprintf("location = $%d", argNum))
		args = append(args, *filter.Location)
		argNum++
	}

	if filter.MinCapacity != nil {
		conditions = append(conditions, fmt.Sprintf("capacity >= $%d", argNum))
		args = append(args, *filter.MinCapacity)
		argNum++
	}

	if filter.MaxCapacity != nil {
		conditions = append(conditions, fmt.Sprintf("capacity <= $%d", argNum))
		args = append(args, *filter.MaxCapacity)
		argNum++
	}

	if filter.IsActive != nil {
		conditions = append(conditions, fmt.Sprintf("is_active = $%d", argNum))
		args = append(args, *filter.IsActive)
	}

	whereClause := strings.Join(conditions, " AND ")

	query := fmt.Sprintf(`SELECT %s FROM tables WHERE %s ORDER BY table_number`, tableColumns, whereClause)

	if filter.Limit > 0 {
		query += fmt.Sprintf(" LIMIT %d", filter.Limit)
	}
	if filter.Offset > 0 {
		query += fmt.Sprintf(" OFFSET %d", filter.Offset)
	}

	var tables []*domain.Table
	if err := r.db.SelectContext(ctx, &tables, query, args...); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to list tables")
	}

	return tables, nil
}

// GetByRestaurant retrieves all tables for a restaurant.
func (r *TableRepository) GetByRestaurant(restaurantID uuid.UUID) ([]*domain.Table, error) {
	return r.List(domain.TableFilter{RestaurantID: &restaurantID})
}

// QRCodeExists checks if a QR code is already in use.
func (r *TableRepository) QRCodeExists(qrCode string, excludeID *uuid.UUID) (bool, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var query string
	var args []interface{}

	if excludeID != nil {
		query = `SELECT EXISTS(SELECT 1 FROM tables WHERE qr_code = $1 AND id != $2 AND deleted_at IS NULL)`
		args = []interface{}{qrCode, *excludeID}
	} else {
		query = `SELECT EXISTS(SELECT 1 FROM tables WHERE qr_code = $1 AND deleted_at IS NULL)`
		args = []interface{}{qrCode}
	}

	var exists bool
	if err := r.db.GetContext(ctx, &exists, query, args...); err != nil {
		return false, errors.Wrap(err, errors.CodeDBQuery, "failed to check QR code existence")
	}

	return exists, nil
}

// TableNumberExists checks if a table number exists in a restaurant.
func (r *TableRepository) TableNumberExists(restaurantID uuid.UUID, tableNumber int, excludeID *uuid.UUID) (bool, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var query string
	var args []interface{}

	if excludeID != nil {
		query = `SELECT EXISTS(SELECT 1 FROM tables WHERE restaurant_id = $1 AND table_number = $2 AND id != $3 AND deleted_at IS NULL)`
		args = []interface{}{restaurantID, tableNumber, *excludeID}
	} else {
		query = `SELECT EXISTS(SELECT 1 FROM tables WHERE restaurant_id = $1 AND table_number = $2 AND deleted_at IS NULL)`
		args = []interface{}{restaurantID, tableNumber}
	}

	var exists bool
	if err := r.db.GetContext(ctx, &exists, query, args...); err != nil {
		return false, errors.Wrap(err, errors.CodeDBQuery, "failed to check table number existence")
	}

	return exists, nil
}

// SetCurrentOrder links or unlinks the current order on a table.
func (r *TableRepository) SetCurrentOrder(tableID uuid.UUID, orderID *uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE tables SET current_order_id = $2, updated_at = $3 WHERE id = $1 AND deleted_at IS NULL`

	result, err := r.db.ExecContext(ctx, query, tableID, orderID, time.Now())
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to set current order")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeTableNotFound, "table not found")
	}

	return nil
}

// --- Session operations ---

// CreateSession creates a new table session.
func (r *TableRepository) CreateSession(session *domain.TableSession) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	session.ID = uuid.New()
	session.StartedAt = now
	session.CreatedAt = now
	if session.Status == "" {
		session.Status = domain.SessionStatusActive
	}

	query := `
		INSERT INTO table_sessions (
			id, table_id, restaurant_id, order_id, customer_name, party_size,
			started_at, ended_at, duration_minutes, customer_count, total_amount,
			status, notes, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
	`

	_, err := r.db.ExecContext(ctx, query,
		session.ID, session.TableID, session.RestaurantID, session.OrderID,
		session.CustomerName, session.PartySize,
		session.StartedAt, session.EndedAt, session.DurationMinutes,
		session.CustomerCount, session.TotalAmount,
		session.Status, session.Notes, session.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create table session")
	}

	return nil
}

// GetActiveSession retrieves the active session for a table.
func (r *TableRepository) GetActiveSession(tableID uuid.UUID) (*domain.TableSession, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := fmt.Sprintf(`
		SELECT %s FROM table_sessions
		WHERE table_id = $1 AND status = $2 AND ended_at IS NULL
		ORDER BY started_at DESC
		LIMIT 1
	`, sessionColumns)

	var session domain.TableSession
	err := r.db.GetContext(ctx, &session, query, tableID, domain.SessionStatusActive)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get active session")
	}

	return &session, nil
}

// GetSessionByID retrieves a session by ID.
func (r *TableRepository) GetSessionByID(sessionID uuid.UUID) (*domain.TableSession, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := fmt.Sprintf(`SELECT %s FROM table_sessions WHERE id = $1`, sessionColumns)

	var session domain.TableSession
	err := r.db.GetContext(ctx, &session, query, sessionID)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeNotFound, "session not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get session")
	}

	return &session, nil
}

// UpdateSession updates a table session.
func (r *TableRepository) UpdateSession(session *domain.TableSession) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE table_sessions SET
			order_id = $2, ended_at = $3, duration_minutes = $4,
			customer_count = $5, total_amount = $6, status = $7, notes = $8
		WHERE id = $1
	`

	result, err := r.db.ExecContext(ctx, query,
		session.ID,
		session.OrderID,
		session.EndedAt,
		session.DurationMinutes,
		session.CustomerCount,
		session.TotalAmount,
		session.Status,
		session.Notes,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update session")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeNotFound, "session not found")
	}

	return nil
}

// EndSession ends a table session by setting ended_at.
func (r *TableRepository) EndSession(sessionID uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	query := `
		UPDATE table_sessions
		SET ended_at = $2, status = $3
		WHERE id = $1 AND ended_at IS NULL
	`

	result, err := r.db.ExecContext(ctx, query, sessionID, now, domain.SessionStatusCompleted)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to end session")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeNotFound, "active session not found")
	}

	return nil
}

// ListSessions retrieves sessions based on filters.
func (r *TableRepository) ListSessions(filter domain.SessionFilter) ([]*domain.TableSession, int, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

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

	if filter.StartDate != nil {
		conditions = append(conditions, fmt.Sprintf("started_at >= $%d", argNum))
		args = append(args, *filter.StartDate)
		argNum++
	}

	if filter.EndDate != nil {
		conditions = append(conditions, fmt.Sprintf("started_at <= $%d", argNum))
		args = append(args, *filter.EndDate)
		argNum++
	}

	if filter.MinDuration != nil {
		conditions = append(conditions, fmt.Sprintf("duration_minutes >= $%d", argNum))
		args = append(args, *filter.MinDuration)
		argNum++
	}

	if filter.MaxDuration != nil {
		conditions = append(conditions, fmt.Sprintf("duration_minutes <= $%d", argNum))
		args = append(args, *filter.MaxDuration)
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	// Count total
	countQuery := fmt.Sprintf(`SELECT COUNT(*) FROM table_sessions %s`, whereClause)
	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to count sessions")
	}

	// Fetch rows
	query := fmt.Sprintf(`SELECT %s FROM table_sessions %s ORDER BY started_at DESC`, sessionColumns, whereClause)

	if filter.Limit > 0 {
		query += fmt.Sprintf(" LIMIT %d", filter.Limit)
	}
	if filter.Offset > 0 {
		query += fmt.Sprintf(" OFFSET %d", filter.Offset)
	}

	var sessions []*domain.TableSession
	if err := r.db.SelectContext(ctx, &sessions, query, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to list sessions")
	}

	return sessions, total, nil
}

// GetAverageSessionDuration returns the average session duration in minutes for a restaurant.
func (r *TableRepository) GetAverageSessionDuration(restaurantID uuid.UUID) (float64, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT COALESCE(AVG(duration_minutes), 0)
		FROM table_sessions
		WHERE restaurant_id = $1 AND duration_minutes IS NOT NULL
	`

	var avg float64
	if err := r.db.GetContext(ctx, &avg, query, restaurantID); err != nil {
		return 0, errors.Wrap(err, errors.CodeDBQuery, "failed to get average session duration")
	}

	return avg, nil
}

// GetTableSessionCount returns the total number of sessions for a table.
func (r *TableRepository) GetTableSessionCount(tableID uuid.UUID) (int, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `SELECT COUNT(*) FROM table_sessions WHERE table_id = $1`

	var count int
	if err := r.db.GetContext(ctx, &count, query, tableID); err != nil {
		return 0, errors.Wrap(err, errors.CodeDBQuery, "failed to count table sessions")
	}

	return count, nil
}

// --- Waiter request operations ---

// CreateWaiterRequest creates a new waiter request.
func (r *TableRepository) CreateWaiterRequest(request *domain.WaiterRequest) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	request.ID = uuid.New()
	request.RequestedAt = time.Now()
	request.CreatedAt = request.RequestedAt
	request.Status = domain.WaiterRequestStatusPending

	query := `
		INSERT INTO waiter_requests (id, table_id, restaurant_id, session_id, type, status, notes, requested_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`

	_, err := r.db.ExecContext(ctx, query,
		request.ID, request.TableID, request.RestaurantID, request.SessionID,
		request.Type, request.Status, request.Notes, request.RequestedAt, request.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create waiter request")
	}

	return nil
}

// GetWaiterRequest retrieves a waiter request by ID.
func (r *TableRepository) GetWaiterRequest(id uuid.UUID) (*domain.WaiterRequest, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, table_id, restaurant_id, session_id, type, status, notes,
			requested_at, acknowledged_at, acknowledged_by, completed_at, created_at
		FROM waiter_requests
		WHERE id = $1
	`

	var request domain.WaiterRequest
	err := r.db.GetContext(ctx, &request, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeNotFound, "waiter request not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get waiter request")
	}

	return &request, nil
}

// ListWaiterRequests retrieves waiter requests based on filters.
func (r *TableRepository) ListWaiterRequests(filter domain.WaiterRequestFilter) ([]*domain.WaiterRequest, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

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

	if filter.Type != nil {
		conditions = append(conditions, fmt.Sprintf("type = $%d", argNum))
		args = append(args, *filter.Type)
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	query := fmt.Sprintf(`
		SELECT id, table_id, restaurant_id, session_id, type, status, notes,
			requested_at, acknowledged_at, acknowledged_by, completed_at, created_at
		FROM waiter_requests
		%s
		ORDER BY requested_at DESC
	`, whereClause)

	if filter.Limit > 0 {
		query += fmt.Sprintf(" LIMIT %d", filter.Limit)
	}
	if filter.Offset > 0 {
		query += fmt.Sprintf(" OFFSET %d", filter.Offset)
	}

	var requests []*domain.WaiterRequest
	if err := r.db.SelectContext(ctx, &requests, query, args...); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to list waiter requests")
	}

	return requests, nil
}

// UpdateWaiterRequestStatus updates the status of a waiter request.
func (r *TableRepository) UpdateWaiterRequestStatus(id uuid.UUID, status domain.WaiterRequestStatus, acknowledgedBy *uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()
	var query string
	var args []interface{}

	switch status {
	case domain.WaiterRequestStatusAcknowledged:
		query = `UPDATE waiter_requests SET status = $2, acknowledged_at = $3, acknowledged_by = $4 WHERE id = $1`
		args = []interface{}{id, status, now, acknowledgedBy}
	case domain.WaiterRequestStatusCompleted:
		query = `UPDATE waiter_requests SET status = $2, completed_at = $3 WHERE id = $1`
		args = []interface{}{id, status, now}
	default:
		query = `UPDATE waiter_requests SET status = $2 WHERE id = $1`
		args = []interface{}{id, status}
	}

	result, err := r.db.ExecContext(ctx, query, args...)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update waiter request status")
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.New(errors.CodeNotFound, "waiter request not found")
	}

	return nil
}

// GetPendingWaiterRequest retrieves a pending waiter request for a table.
func (r *TableRepository) GetPendingWaiterRequest(tableID uuid.UUID) (*domain.WaiterRequest, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, table_id, restaurant_id, session_id, type, status, notes,
			requested_at, acknowledged_at, acknowledged_by, completed_at, created_at
		FROM waiter_requests
		WHERE table_id = $1 AND status = $2
		ORDER BY requested_at DESC
		LIMIT 1
	`

	var request domain.WaiterRequest
	err := r.db.GetContext(ctx, &request, query, tableID, domain.WaiterRequestStatusPending)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get pending waiter request")
	}

	return &request, nil
}
