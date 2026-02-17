package postgres

import (
	"context"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
)

// SignupRepository implements domain.SignupRepository.
type SignupRepository struct {
	db *DB
}

// NewSignupRepository creates a new SignupRepository.
func NewSignupRepository(db *DB) domain.SignupRepository {
	return &SignupRepository{db: db}
}

// CountRecentAttempts counts signup attempts from an IP within a time window.
func (r *SignupRepository) CountRecentAttempts(ctx context.Context, ipAddress string, window time.Duration) (int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var count int
	query := `SELECT COUNT(*) FROM signup_attempts WHERE ip_address = $1 AND attempted_at > $2`
	since := time.Now().Add(-window)

	if err := r.db.GetContext(ctx, &count, query, ipAddress, since); err != nil {
		return 0, errors.Wrap(err, "failed to count signup attempts", errors.CodeDBQuery)
	}

	return count, nil
}

// LogAttempt records a signup attempt.
func (r *SignupRepository) LogAttempt(ctx context.Context, ipAddress, email string, success bool) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `INSERT INTO signup_attempts (ip_address, email, success) VALUES ($1, $2, $3)`
	if _, err := r.db.ExecContext(ctx, query, ipAddress, email, success); err != nil {
		return errors.Wrap(err, "failed to log signup attempt", errors.CodeDBQuery)
	}

	return nil
}
