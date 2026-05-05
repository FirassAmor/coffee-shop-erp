package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/lib/pq"
)

// NotificationRepository implements domain.NotificationRepository using PostgreSQL.
type NotificationRepository struct {
	db *DB
}

// NewNotificationRepository creates a new NotificationRepository.
func NewNotificationRepository(db *DB) *NotificationRepository {
	return &NotificationRepository{db: db}
}

// Create inserts a new notification.
func (r *NotificationRepository) Create(ctx context.Context, n *domain.Notification) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if n.ID == uuid.Nil {
		n.ID = uuid.New()
	}
	n.CreatedAt = time.Now()

	query := `
		INSERT INTO notifications (id, restaurant_id, user_id, type, title, message, severity,
			target_roles, reference_type, reference_id, metadata, is_read, created_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`

	_, err := r.db.ExecContext(ctx, query,
		n.ID, n.RestaurantID, n.UserID, n.Type, n.Title, n.Message, n.Severity,
		pq.Array(n.TargetRoles), n.ReferenceType, n.ReferenceID, n.Metadata,
		n.IsRead, n.CreatedAt, n.ExpiresAt,
	)
	return err
}

// GetByID retrieves a notification by ID.
func (r *NotificationRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Notification, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var n domain.Notification
	query := `SELECT id, restaurant_id, user_id, type, title, message, severity,
		target_roles, reference_type, reference_id, metadata, is_read, read_at, created_at, expires_at
		FROM notifications WHERE id = $1`

	err := r.db.QueryRowxContext(ctx, query, id).Scan(
		&n.ID, &n.RestaurantID, &n.UserID, &n.Type, &n.Title, &n.Message, &n.Severity,
		pq.Array(&n.TargetRoles), &n.ReferenceType, &n.ReferenceID, &n.Metadata,
		&n.IsRead, &n.ReadAt, &n.CreatedAt, &n.ExpiresAt,
	)
	if err != nil {
		return nil, err
	}
	return &n, nil
}

// List retrieves notifications matching the filter.
// Returns notifications visible to the given user: those targeted to them directly OR
// those with a matching role in target_roles (and no specific user_id).
func (r *NotificationRepository) List(ctx context.Context, filter domain.NotificationFilter) ([]*domain.Notification, int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var conditions []string
	var args []interface{}
	argIdx := 1

	conditions = append(conditions, fmt.Sprintf("n.restaurant_id = $%d", argIdx))
	args = append(args, filter.RestaurantID)
	argIdx++

	// Visibility: OWNER and MANAGER see all restaurant notifications.
	// Other roles see only notifications targeted to them directly (user_id) or their role.
	if filter.UserRole != "OWNER" && filter.UserRole != "MANAGER" {
		if filter.UserID != nil && filter.UserRole != "" {
			conditions = append(conditions, fmt.Sprintf(
				"(n.user_id = $%d OR (n.user_id IS NULL AND n.target_roles && ARRAY[$%d]::text[]))",
				argIdx, argIdx+1))
			args = append(args, *filter.UserID, filter.UserRole)
			argIdx += 2
		} else if filter.UserID != nil {
			conditions = append(conditions, fmt.Sprintf("n.user_id = $%d", argIdx))
			args = append(args, *filter.UserID)
			argIdx++
		} else if filter.UserRole != "" {
			conditions = append(conditions, fmt.Sprintf(
				"(n.user_id IS NULL AND n.target_roles && ARRAY[$%d]::text[])", argIdx))
			args = append(args, filter.UserRole)
			argIdx++
		}
	}

	if filter.Type != nil {
		conditions = append(conditions, fmt.Sprintf("n.type = $%d", argIdx))
		args = append(args, *filter.Type)
		argIdx++
	}

	if filter.IsRead != nil {
		conditions = append(conditions, fmt.Sprintf("n.is_read = $%d", argIdx))
		args = append(args, *filter.IsRead)
		argIdx++
	}

	where := strings.Join(conditions, " AND ")

	// Count
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM notifications n WHERE %s", where)
	var total int
	if err := r.db.QueryRowxContext(ctx, countQuery, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	// Fetch
	limit := filter.Limit
	if limit <= 0 {
		limit = 50
	}
	offset := filter.Offset
	if offset < 0 {
		offset = 0
	}

	query := fmt.Sprintf(`
		SELECT id, restaurant_id, user_id, type, title, message, severity,
			target_roles, reference_type, reference_id, metadata, is_read, read_at, created_at, expires_at
		FROM notifications n
		WHERE %s
		ORDER BY n.created_at DESC
		LIMIT $%d OFFSET $%d`, where, argIdx, argIdx+1)
	args = append(args, limit, offset)

	rows, err := r.db.QueryxContext(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var notifications []*domain.Notification
	for rows.Next() {
		var n domain.Notification
		if err := rows.Scan(
			&n.ID, &n.RestaurantID, &n.UserID, &n.Type, &n.Title, &n.Message, &n.Severity,
			pq.Array(&n.TargetRoles), &n.ReferenceType, &n.ReferenceID, &n.Metadata,
			&n.IsRead, &n.ReadAt, &n.CreatedAt, &n.ExpiresAt,
		); err != nil {
			return nil, 0, err
		}
		notifications = append(notifications, &n)
	}

	return notifications, total, nil
}

// MarkRead marks a single notification as read.
func (r *NotificationRepository) MarkRead(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	_, err := r.db.ExecContext(ctx,
		"UPDATE notifications SET is_read = true, read_at = NOW() WHERE id = $1", id)
	return err
}

// MarkAllRead marks all visible notifications as read for a user/role.
func (r *NotificationRepository) MarkAllRead(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE notifications SET is_read = true, read_at = NOW()
		WHERE restaurant_id = $1 AND is_read = false
		AND (user_id = $2 OR (user_id IS NULL AND target_roles && ARRAY[$3]::text[]))`

	_, err := r.db.ExecContext(ctx, query, restaurantID, userID, role)
	return err
}

// Delete deletes a notification.
func (r *NotificationRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	_, err := r.db.ExecContext(ctx, "DELETE FROM notifications WHERE id = $1", id)
	return err
}

// GetUnreadCount returns the number of unread notifications visible to a user/role.
func (r *NotificationRepository) GetUnreadCount(ctx context.Context, restaurantID uuid.UUID, userID *uuid.UUID, role string) (int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT COUNT(*) FROM notifications
		WHERE restaurant_id = $1 AND is_read = false
		AND (user_id = $2 OR (user_id IS NULL AND target_roles && ARRAY[$3]::text[]))`

	var count int
	err := r.db.QueryRowxContext(ctx, query, restaurantID, userID, role).Scan(&count)
	return count, err
}

// DeleteExpired deletes notifications past their expires_at.
func (r *NotificationRepository) DeleteExpired(ctx context.Context) (int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	result, err := r.db.ExecContext(ctx,
		"DELETE FROM notifications WHERE expires_at IS NOT NULL AND expires_at < NOW()")
	if err != nil {
		return 0, err
	}
	n, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return 0, rowsErr
	}
	return int(n), nil
}

// HasRecentUnread checks if there is a recent unread notification of the given type
// for the same reference (used for deduplication, e.g. stock alerts).
func (r *NotificationRepository) HasRecentUnread(ctx context.Context, restaurantID uuid.UUID, notifType string, referenceID uuid.UUID) (bool, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT EXISTS(
			SELECT 1 FROM notifications
			WHERE restaurant_id = $1 AND type = $2 AND reference_id = $3
			AND is_read = false AND created_at > NOW() - INTERVAL '1 hour'
		)`

	var exists bool
	err := r.db.QueryRowxContext(ctx, query, restaurantID, notifType, referenceID).Scan(&exists)
	return exists, err
}
