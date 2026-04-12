package usecase

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// VisitSessionUseCase manages short-lived visit sessions that are created
// when a customer scans a table QR code and are required for placing orders.
type VisitSessionUseCase struct {
	repo domain.VisitSessionRepository
	log  *zap.Logger
}

// NewVisitSessionUseCase creates a new VisitSessionUseCase.
func NewVisitSessionUseCase(repo domain.VisitSessionRepository, log *zap.Logger) *VisitSessionUseCase {
	return &VisitSessionUseCase{repo: repo, log: log}
}

// Create generates a new visit session for a table QR scan.
// The returned session's Token should be delivered to the customer and kept in
// session storage (not localStorage) so that it disappears when the browser tab
// is closed.
func (uc *VisitSessionUseCase) Create(tableID, restaurantID uuid.UUID) (*domain.VisitSession, error) {
	token, err := generateToken()
	if err != nil {
		return nil, fmt.Errorf("failed to generate visit token: %w", err)
	}

	now := time.Now()
	session := &domain.VisitSession{
		TableID:      tableID,
		RestaurantID: restaurantID,
		Token:        token,
		ExpiresAt:    now.Add(domain.VisitSessionMaxDuration),
	}

	if err := session.Validate(); err != nil {
		return nil, fmt.Errorf("invalid visit session: %w", err)
	}

	if err := uc.repo.Create(session); err != nil {
		return nil, fmt.Errorf("failed to create visit session: %w", err)
	}

	uc.log.Info("visit session created",
		zap.String("sessionId", session.ID.String()),
		zap.String("tableId", tableID.String()),
		zap.Time("expiresAt", session.ExpiresAt),
	)

	return session, nil
}

// ValidateAndTouch validates that the given token belongs to a live (non-expired)
// visit session and updates its last_active_at timestamp.
//
// Returns domain.ErrVisitSessionNotFound if the token does not exist.
// Returns domain.ErrVisitSessionExpired if the session has timed out.
func (uc *VisitSessionUseCase) ValidateAndTouch(token string) (*domain.VisitSession, error) {
	if token == "" {
		return nil, domain.ErrVisitTokenRequired
	}

	session, err := uc.repo.GetByToken(token)
	if err != nil {
		return nil, err // propagates ErrVisitSessionNotFound
	}

	if session.IsExpired() {
		uc.log.Info("visit session expired",
			zap.String("sessionId", session.ID.String()),
			zap.String("tableId", session.TableID.String()),
		)
		return nil, domain.ErrVisitSessionExpired
	}

	if err := uc.repo.Touch(token); err != nil {
		// Non-fatal: log and continue — we already confirmed the session is active.
		uc.log.Warn("failed to touch visit session",
			zap.String("token", token[:8]+"…"), // log prefix only for safety
			zap.Error(err),
		)
	}

	return session, nil
}

// CleanupExpired removes stale sessions. Call periodically (e.g. hourly).
func (uc *VisitSessionUseCase) CleanupExpired() error {
	if err := uc.repo.CleanupExpired(); err != nil {
		return fmt.Errorf("failed to clean up expired visit sessions: %w", err)
	}
	return nil
}

// generateToken produces a cryptographically random 64-character hex token.
func generateToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
