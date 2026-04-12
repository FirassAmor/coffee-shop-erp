package domain

import (
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
)

// Visit session timing constants.
const (
	// VisitSessionMaxDuration is the hard expiry after QR scan.
	VisitSessionMaxDuration = 45 * time.Minute

	// VisitSessionInactivityTimeout expires a session that has not had any
	// order activity for this long.
	VisitSessionInactivityTimeout = 20 * time.Minute
)

// Visit session errors.
var (
	ErrVisitSessionNotFound = errors.New("visit session not found")
	ErrVisitSessionExpired  = errors.New("visit session expired — please scan the QR code again")
	ErrVisitTokenRequired   = errors.New("visit token required for table orders")
)

// VisitSession represents a single customer visit that starts when the QR code
// is scanned. It acts as a short-lived gate: only requests that carry a valid,
// non-expired token are allowed to place orders.
type VisitSession struct {
	ID           uuid.UUID `db:"id"`
	TableID      uuid.UUID `db:"table_id"`
	RestaurantID uuid.UUID `db:"restaurant_id"`
	// Token is a 64-character lowercase hex string (32 random bytes).
	Token        string    `db:"token"`
	ExpiresAt    time.Time `db:"expires_at"`
	LastActiveAt time.Time `db:"last_active_at"`
	CreatedAt    time.Time `db:"created_at"`
}

// IsExpired returns true if either the hard deadline or the inactivity window
// has passed.
func (vs *VisitSession) IsExpired() bool {
	now := time.Now()
	return now.After(vs.ExpiresAt) ||
		now.After(vs.LastActiveAt.Add(VisitSessionInactivityTimeout))
}

// IsActive returns true when the session is still usable.
func (vs *VisitSession) IsActive() bool {
	return !vs.IsExpired()
}

// Validate checks that mandatory fields are set.
func (vs *VisitSession) Validate() error {
	if vs.TableID == uuid.Nil {
		return fmt.Errorf("table_id is required")
	}
	if vs.RestaurantID == uuid.Nil {
		return fmt.Errorf("restaurant_id is required")
	}
	if vs.Token == "" {
		return fmt.Errorf("token is required")
	}
	if vs.ExpiresAt.IsZero() {
		return fmt.Errorf("expires_at is required")
	}
	return nil
}

// VisitSessionRepository defines persistence operations for visit sessions.
type VisitSessionRepository interface {
	// Create inserts a new visit session record.
	Create(session *VisitSession) error

	// GetByToken loads a session by its bearer token.
	// Returns ErrVisitSessionNotFound when no row matches.
	GetByToken(token string) (*VisitSession, error)

	// Touch updates last_active_at to now, extending the inactivity window.
	Touch(token string) error

	// CleanupExpired deletes sessions that are past both their hard expiry and
	// inactivity window. Safe to call periodically.
	CleanupExpired() error
}
