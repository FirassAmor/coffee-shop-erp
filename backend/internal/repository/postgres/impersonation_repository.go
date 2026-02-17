package postgres

import (
	"context"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
)

// ImpersonationRepository implements domain.ImpersonationRepository.
type ImpersonationRepository struct {
	db *DB
}

// NewImpersonationRepository creates a new ImpersonationRepository.
func NewImpersonationRepository(db *DB) domain.ImpersonationRepository {
	return &ImpersonationRepository{db: db}
}

// Create stores a new impersonation token.
func (r *ImpersonationRepository) Create(ctx context.Context, token *domain.ImpersonationToken) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `INSERT INTO impersonation_tokens (id, admin_id, restaurant_id, target_user_id, token, expires_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)`

	_, err := r.db.ExecContext(ctx, query,
		token.ID,
		token.AdminID,
		token.RestaurantID,
		token.TargetUserID,
		token.Token,
		token.ExpiresAt,
		token.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create impersonation token", errors.CodeDBQuery)
	}

	return nil
}

// GetByToken retrieves an impersonation token by its value.
func (r *ImpersonationRepository) GetByToken(ctx context.Context, token string) (*domain.ImpersonationToken, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var it domain.ImpersonationToken
	query := `SELECT id, admin_id, restaurant_id, target_user_id, token, expires_at, used_at, created_at
		FROM impersonation_tokens WHERE token = $1 AND used_at IS NULL AND expires_at > NOW()`

	if err := r.db.GetContext(ctx, &it, query, token); err != nil {
		if IsNotFound(err) {
			return nil, errors.New(errors.CodeTokenInvalid, "impersonation token is invalid or expired")
		}
		return nil, errors.Wrap(err, "failed to get impersonation token", errors.CodeDBQuery)
	}

	return &it, nil
}

// MarkUsed marks an impersonation token as used.
func (r *ImpersonationRepository) MarkUsed(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE impersonation_tokens SET used_at = NOW() WHERE id = $1`
	if _, err := r.db.ExecContext(ctx, query, id); err != nil {
		return errors.Wrap(err, "failed to mark impersonation token as used", errors.CodeDBQuery)
	}

	return nil
}
