package postgres

import (
	"context"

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
