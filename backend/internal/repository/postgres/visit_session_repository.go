package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
)

const visitSessionColumns = `id, table_id, restaurant_id, token, expires_at, last_active_at, created_at`

// VisitSessionRepository implements domain.VisitSessionRepository using PostgreSQL.
type VisitSessionRepository struct {
	db *DB
}

// NewVisitSessionRepository creates a new VisitSessionRepository.
func NewVisitSessionRepository(db *DB) *VisitSessionRepository {
	return &VisitSessionRepository{db: db}
}

// Create inserts a new visit session.
func (r *VisitSessionRepository) Create(session *domain.VisitSession) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	if session.ID == uuid.Nil {
		session.ID = uuid.New()
	}
	now := time.Now()
	session.LastActiveAt = now
	session.CreatedAt = now

	_, err := r.db.ExecContext(ctx, `
		INSERT INTO visit_sessions (id, table_id, restaurant_id, token, expires_at, last_active_at, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`,
		session.ID,
		session.TableID,
		session.RestaurantID,
		session.Token,
		session.ExpiresAt,
		session.LastActiveAt,
		session.CreatedAt,
	)
	if err != nil {
		return err
	}
	return nil
}

// GetByToken loads a visit session by its bearer token.
func (r *VisitSessionRepository) GetByToken(token string) (*domain.VisitSession, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var vs domain.VisitSession
	err := r.db.GetContext(ctx, &vs, `
		SELECT `+visitSessionColumns+`
		FROM visit_sessions
		WHERE token = $1
	`, token)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, domain.ErrVisitSessionNotFound
		}
		return nil, err
	}
	return &vs, nil
}

// Touch updates last_active_at to the current time.
func (r *VisitSessionRepository) Touch(token string) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	_, err := r.db.ExecContext(ctx, `
		UPDATE visit_sessions
		SET last_active_at = NOW()
		WHERE token = $1
	`, token)
	return err
}

// CleanupExpired deletes sessions that have passed both their hard expiry and
// the inactivity window.
func (r *VisitSessionRepository) CleanupExpired() error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	inactivityCutoff := time.Now().Add(-domain.VisitSessionInactivityTimeout)
	_, err := r.db.ExecContext(ctx, `
		DELETE FROM visit_sessions
		WHERE expires_at < NOW()
		   OR last_active_at < $1
	`, inactivityCutoff)
	return err
}
