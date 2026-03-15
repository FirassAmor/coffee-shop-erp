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

// UserRepository implements domain.UserRepository using PostgreSQL.
type UserRepository struct {
	db *DB
}

// NewUserRepository creates a new UserRepository.
func NewUserRepository(db *DB) *UserRepository {
	return &UserRepository{db: db}
}

// Create inserts a new user into the database.
func (r *UserRepository) Create(ctx context.Context, user *domain.User) error {
	query := `
		INSERT INTO users (
			id, email, password_hash, first_name, last_name, phone, avatar,
			role, status, is_email_verified, failed_login_attempts,
			restaurant_id, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
		)
	`

	now := time.Now()
	if user.ID == uuid.Nil {
		user.ID = uuid.New()
	}
	user.CreatedAt = now
	user.UpdatedAt = now

	_, err := r.db.ExecContext(ctx, query,
		user.ID,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.Phone,
		user.Avatar,
		user.Role,
		user.Status,
		user.IsEmailVerified,
		user.FailedLoginAttempts,
		user.RestaurantID,
		user.CreatedAt,
		user.UpdatedAt,
	)

	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			return errors.UserExists()
		}
		return errors.Wrap(err, "failed to create user", errors.CodeDBQuery)
	}

	return nil
}

// GetByID retrieves a user by their ID.
func (r *UserRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	query := `
		SELECT id, email, password_hash, first_name, last_name, phone, avatar,
			   role, status, is_email_verified, email_verified_at,
			   failed_login_attempts, locked_until, restaurant_id, last_login_at,
			   created_at, updated_at, deleted_at
		FROM users
		WHERE id = $1 AND deleted_at IS NULL
	`

	var user domain.User
	err := r.db.GetContext(ctx, &user, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.UserNotFound()
		}
		return nil, errors.Wrap(err, "failed to get user by ID", errors.CodeDBQuery)
	}

	// Set IsActive based on status
	user.IsActive = user.Status == domain.UserStatusActive

	return &user, nil
}

// GetByEmail retrieves a user by their email address.
func (r *UserRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	query := `
		SELECT id, email, password_hash, first_name, last_name, phone, avatar,
			   role, status, is_email_verified, email_verified_at,
			   failed_login_attempts, locked_until, restaurant_id, last_login_at,
			   created_at, updated_at, deleted_at
		FROM users
		WHERE email = $1 AND deleted_at IS NULL
	`

	var user domain.User
	err := r.db.GetContext(ctx, &user, query, strings.ToLower(email))
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.UserNotFound()
		}
		return nil, errors.Wrap(err, "failed to get user by email", errors.CodeDBQuery)
	}

	// Set IsActive based on status
	user.IsActive = user.Status == domain.UserStatusActive

	return &user, nil
}

// Update updates a user's information.
func (r *UserRepository) Update(ctx context.Context, user *domain.User) error {
	query := `
		UPDATE users SET
			email = $2,
			password_hash = $3,
			first_name = $4,
			last_name = $5,
			phone = $6,
			avatar = $7,
			role = $8,
			status = $9,
			is_email_verified = $10,
			email_verified_at = $11,
			failed_login_attempts = $12,
			locked_until = $13,
			restaurant_id = $14,
			last_login_at = $15,
			updated_at = $16
		WHERE id = $1 AND deleted_at IS NULL
	`

	user.UpdatedAt = time.Now()

	result, err := r.db.ExecContext(ctx, query,
		user.ID,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.Phone,
		user.Avatar,
		user.Role,
		user.Status,
		user.IsEmailVerified,
		user.EmailVerifiedAt,
		user.FailedLoginAttempts,
		user.LockedUntil,
		user.RestaurantID,
		user.LastLoginAt,
		user.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update user", errors.CodeDBQuery)
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.UserNotFound()
	}

	return nil
}

// Delete soft-deletes a user.
func (r *UserRepository) Delete(ctx context.Context, id uuid.UUID) error {
	query := `
		UPDATE users SET deleted_at = $2, updated_at = $2
		WHERE id = $1 AND deleted_at IS NULL
	`

	now := time.Now()
	result, err := r.db.ExecContext(ctx, query, id, now)
	if err != nil {
		return errors.Wrap(err, "failed to delete user", errors.CodeDBQuery)
	}

	rows, _ := result.RowsAffected()
	if rows == 0 {
		return errors.UserNotFound()
	}

	return nil
}

// List retrieves users based on filters.
func (r *UserRepository) List(ctx context.Context, filter domain.UserFilter) ([]*domain.User, int, error) {
	var conditions []string
	var args []interface{}
	argNum := 1

	conditions = append(conditions, "deleted_at IS NULL")

	if filter.Role != nil {
		conditions = append(conditions, fmt.Sprintf("role = $%d", argNum))
		args = append(args, *filter.Role)
		argNum++
	}

	if filter.Status != nil {
		conditions = append(conditions, fmt.Sprintf("status = $%d", argNum))
		args = append(args, *filter.Status)
		argNum++
	}

	if filter.RestaurantID != nil {
		conditions = append(conditions, fmt.Sprintf("restaurant_id = $%d", argNum))
		args = append(args, *filter.RestaurantID)
		argNum++
	}

	if filter.Search != nil && *filter.Search != "" {
		conditions = append(conditions, fmt.Sprintf("(first_name ILIKE $%d OR last_name ILIKE $%d OR email ILIKE $%d)", argNum, argNum, argNum))
		args = append(args, "%"+*filter.Search+"%")
		argNum++
	}

	whereClause := strings.Join(conditions, " AND ")

	// Count total
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM users WHERE %s", whereClause)
	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to count users", errors.CodeDBQuery)
	}

	// Get users
	query := fmt.Sprintf(`
		SELECT id, email, password_hash, first_name, last_name, phone, avatar,
			   role, status, is_email_verified, email_verified_at,
			   failed_login_attempts, locked_until, restaurant_id, last_login_at,
			   created_at, updated_at, deleted_at
		FROM users
		WHERE %s
		ORDER BY created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argNum, argNum+1)

	limit := filter.Limit
	if limit <= 0 {
		limit = 20
	}
	args = append(args, limit, filter.Offset)

	var users []*domain.User
	if err := r.db.SelectContext(ctx, &users, query, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to list users", errors.CodeDBQuery)
	}

	// Set IsActive based on status for each user
	for _, u := range users {
		u.IsActive = u.Status == domain.UserStatusActive
	}

	return users, total, nil
}

// ExistsByEmail checks if a user with the given email exists.
func (r *UserRepository) ExistsByEmail(ctx context.Context, email string) (bool, error) {
	query := `SELECT EXISTS(SELECT 1 FROM users WHERE email = $1 AND deleted_at IS NULL)`

	var exists bool
	err := r.db.GetContext(ctx, &exists, query, strings.ToLower(email))
	if err != nil {
		return false, errors.Wrap(err, "failed to check email existence", errors.CodeDBQuery)
	}

	return exists, nil
}

// UpdateLastLogin updates the user's last login timestamp.
func (r *UserRepository) UpdateLastLogin(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE users SET last_login_at = $2, updated_at = $2 WHERE id = $1`

	_, err := r.db.ExecContext(ctx, query, id, time.Now())
	if err != nil {
		return errors.Wrap(err, "failed to update last login", errors.CodeDBQuery)
	}

	return nil
}

// CreateWithTx inserts a new user within a transaction.
func (r *UserRepository) CreateWithTx(ctx context.Context, tx *sqlx.Tx, user *domain.User) error {
	query := `
		INSERT INTO users (
			id, email, password_hash, first_name, last_name, phone, avatar,
			role, status, is_email_verified, failed_login_attempts,
			restaurant_id, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
		)
	`

	now := time.Now()
	if user.ID == uuid.Nil {
		user.ID = uuid.New()
	}
	user.CreatedAt = now
	user.UpdatedAt = now

	_, err := tx.ExecContext(ctx, query,
		user.ID,
		user.Email,
		user.PasswordHash,
		user.FirstName,
		user.LastName,
		user.Phone,
		user.Avatar,
		user.Role,
		user.Status,
		user.IsEmailVerified,
		user.FailedLoginAttempts,
		user.RestaurantID,
		user.CreatedAt,
		user.UpdatedAt,
	)

	if err != nil {
		if strings.Contains(err.Error(), "unique constraint") {
			return errors.UserExists()
		}
		return errors.Wrap(err, "failed to create user", errors.CodeDBQuery)
	}

	return nil
}

// IncrementFailedAttempts increments the failed login attempt counter and optionally locks the account.
func (r *UserRepository) IncrementFailedAttempts(ctx context.Context, id uuid.UUID, lockUntil *time.Time) error {
	var query string
	var args []interface{}

	if lockUntil != nil {
		query = `UPDATE users SET failed_login_attempts = failed_login_attempts + 1, locked_until = $2, updated_at = NOW() WHERE id = $1`
		args = []interface{}{id, lockUntil}
	} else {
		query = `UPDATE users SET failed_login_attempts = failed_login_attempts + 1, updated_at = NOW() WHERE id = $1`
		args = []interface{}{id}
	}

	if _, err := r.db.ExecContext(ctx, query, args...); err != nil {
		return errors.Wrap(err, "failed to increment failed attempts", errors.CodeDBQuery)
	}

	return nil
}

// ResetFailedAttempts resets the failed login attempts counter.
func (r *UserRepository) ResetFailedAttempts(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW() WHERE id = $1`

	if _, err := r.db.ExecContext(ctx, query, id); err != nil {
		return errors.Wrap(err, "failed to reset failed attempts", errors.CodeDBQuery)
	}

	return nil
}
