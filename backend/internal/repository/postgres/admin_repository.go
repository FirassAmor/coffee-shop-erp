package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
)

// AdminRepository implements domain.AdminRepository.
type AdminRepository struct {
	db *DB
}

// NewAdminRepository creates a new AdminRepository.
func NewAdminRepository(db *DB) domain.AdminRepository {
	return &AdminRepository{db: db}
}

// GetByEmail retrieves an admin user by email.
func (r *AdminRepository) GetByEmail(ctx context.Context, email string) (*domain.AdminUser, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var admin domain.AdminUser
	query := `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at
		FROM admin_users WHERE email = $1 AND is_active = true`

	if err := r.db.GetContext(ctx, &admin, query, email); err != nil {
		if IsNotFound(err) {
			return nil, errors.New(errors.CodeInvalidCredentials, "invalid admin credentials")
		}
		return nil, errors.Wrap(err, "failed to get admin by email", errors.CodeDBQuery)
	}

	return &admin, nil
}

// GetByID retrieves an admin user by ID.
func (r *AdminRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.AdminUser, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var admin domain.AdminUser
	query := `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at
		FROM admin_users WHERE id = $1`

	if err := r.db.GetContext(ctx, &admin, query, id); err != nil {
		if IsNotFound(err) {
			return nil, errors.NotFound("admin", "id", id.String())
		}
		return nil, errors.Wrap(err, "failed to get admin by ID", errors.CodeDBQuery)
	}

	return &admin, nil
}

// UpdateLastLogin updates the admin's last login timestamp.
func (r *AdminRepository) UpdateLastLogin(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE admin_users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`
	if _, err := r.db.ExecContext(ctx, query, id); err != nil {
		return errors.Wrap(err, "failed to update admin last login", errors.CodeDBQuery)
	}

	return nil
}

// Create inserts a new admin user.
func (r *AdminRepository) Create(ctx context.Context, admin *domain.AdminUser) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	if admin.ID == uuid.Nil {
		admin.ID = uuid.New()
	}
	admin.CreatedAt = time.Now()
	admin.UpdatedAt = time.Now()

	query := `INSERT INTO admin_users (id, email, password_hash, full_name, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`

	if _, err := r.db.ExecContext(ctx, query,
		admin.ID, admin.Email, admin.PasswordHash, admin.FullName, admin.IsActive,
		admin.CreatedAt, admin.UpdatedAt,
	); err != nil {
		if isUniqueViolation(err) {
			return errors.Conflict("admin_user", "email", admin.Email)
		}
		return errors.Wrap(err, "failed to create admin user", errors.CodeDBQuery)
	}

	return nil
}

// List retrieves admin users with filters and pagination.
func (r *AdminRepository) List(ctx context.Context, filter *domain.AdminFilter) ([]*domain.AdminUser, int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	baseQuery := `FROM admin_users WHERE 1=1`
	args := []interface{}{}
	argIndex := 1

	if filter.Search != "" {
		baseQuery += fmt.Sprintf(" AND (email ILIKE $%d OR full_name ILIKE $%d)", argIndex, argIndex)
		args = append(args, "%"+filter.Search+"%")
		argIndex++
	}

	if filter.IsActive != nil {
		baseQuery += fmt.Sprintf(" AND is_active = $%d", argIndex)
		args = append(args, *filter.IsActive)
	}

	// Count total
	var total int
	countQuery := "SELECT COUNT(*) " + baseQuery
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to count admin users", errors.CodeDBQuery)
	}

	// Build select
	selectQuery := `SELECT id, email, password_hash, full_name, is_active, last_login_at, created_at, updated_at ` + baseQuery
	selectQuery += " ORDER BY created_at DESC"

	if filter.PageSize > 0 {
		selectQuery += fmt.Sprintf(" LIMIT %d", filter.PageSize)
		if filter.Page > 0 {
			selectQuery += fmt.Sprintf(" OFFSET %d", (filter.Page-1)*filter.PageSize)
		}
	}

	var admins []*domain.AdminUser
	if err := r.db.SelectContext(ctx, &admins, selectQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to list admin users", errors.CodeDBQuery)
	}

	return admins, total, nil
}

// Update updates an admin user.
func (r *AdminRepository) Update(ctx context.Context, admin *domain.AdminUser) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	admin.UpdatedAt = time.Now()

	query := `UPDATE admin_users SET email = $2, full_name = $3, is_active = $4, password_hash = $5, updated_at = $6
		WHERE id = $1`

	result, err := r.db.ExecContext(ctx, query,
		admin.ID, admin.Email, admin.FullName, admin.IsActive, admin.PasswordHash, admin.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return errors.Conflict("admin_user", "email", admin.Email)
		}
		return errors.Wrap(err, "failed to update admin user", errors.CodeDBQuery)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.NotFound("admin", "id", admin.ID.String())
	}

	return nil
}

// Delete soft-deletes an admin user (sets is_active = false).
func (r *AdminRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE admin_users SET is_active = false, updated_at = NOW() WHERE id = $1`
	result, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to delete admin user", errors.CodeDBQuery)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.NotFound("admin", "id", id.String())
	}

	return nil
}

// ExistsByEmail checks if an admin user with the given email exists.
func (r *AdminRepository) ExistsByEmail(ctx context.Context, email string) (bool, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var exists bool
	query := `SELECT EXISTS(SELECT 1 FROM admin_users WHERE email = $1)`
	if err := r.db.GetContext(ctx, &exists, query, email); err != nil {
		return false, errors.Wrap(err, "failed to check admin email existence", errors.CodeDBQuery)
	}

	return exists, nil
}
