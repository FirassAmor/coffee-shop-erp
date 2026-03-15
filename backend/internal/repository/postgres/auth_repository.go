// Package postgres provides PostgreSQL implementations of domain repositories.
package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
)

// RefreshTokenRepository implements domain.RefreshTokenRepository.
type RefreshTokenRepository struct {
	db *DB
}

// NewRefreshTokenRepository creates a new RefreshTokenRepository.
func NewRefreshTokenRepository(db *DB) *RefreshTokenRepository {
	return &RefreshTokenRepository{db: db}
}

// Create stores a new refresh token.
func (r *RefreshTokenRepository) Create(ctx context.Context, token *domain.RefreshToken) error {
	query := `
		INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, ip_address, user_agent, device_info, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	if token.ID == uuid.Nil {
		token.ID = uuid.New()
	}
	if token.CreatedAt.IsZero() {
		token.CreatedAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		token.ID,
		token.UserID,
		token.TokenHash,
		token.ExpiresAt,
		token.IPAddress,
		token.UserAgent,
		token.DeviceInfo,
		token.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create refresh token")
	}

	return nil
}

// GetByHash retrieves a refresh token by its hash.
func (r *RefreshTokenRepository) GetByHash(ctx context.Context, tokenHash string) (*domain.RefreshToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, revoked_at, created_at, ip_address, user_agent, device_info
		FROM refresh_tokens
		WHERE token_hash = $1
	`

	var token domain.RefreshToken
	err := r.db.GetContext(ctx, &token, query, tokenHash)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.NotFound("refresh token", "hash", tokenHash)
		}
		return nil, errors.Wrap(err, "failed to get refresh token")
	}

	return &token, nil
}

// GetByUserID retrieves all refresh tokens for a user.
func (r *RefreshTokenRepository) GetByUserID(ctx context.Context, userID uuid.UUID) ([]*domain.RefreshToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, revoked_at, created_at, ip_address, user_agent, device_info
		FROM refresh_tokens
		WHERE user_id = $1
		ORDER BY created_at DESC
	`

	var tokens []*domain.RefreshToken
	err := r.db.SelectContext(ctx, &tokens, query, userID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get refresh tokens")
	}

	return tokens, nil
}

// GetActiveByUserID retrieves all active (non-revoked, non-expired) tokens for a user.
func (r *RefreshTokenRepository) GetActiveByUserID(ctx context.Context, userID uuid.UUID) ([]*domain.RefreshToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, revoked_at, created_at, ip_address, user_agent, device_info
		FROM refresh_tokens
		WHERE user_id = $1
		  AND revoked_at IS NULL
		  AND expires_at > NOW()
		ORDER BY created_at DESC
	`

	var tokens []*domain.RefreshToken
	err := r.db.SelectContext(ctx, &tokens, query, userID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get active refresh tokens")
	}

	return tokens, nil
}

// Revoke marks a refresh token as revoked.
func (r *RefreshTokenRepository) Revoke(ctx context.Context, tokenHash string) error {
	query := `
		UPDATE refresh_tokens
		SET revoked_at = NOW()
		WHERE token_hash = $1 AND revoked_at IS NULL
	`

	result, err := r.db.ExecContext(ctx, query, tokenHash)
	if err != nil {
		return errors.Wrap(err, "failed to revoke refresh token")
	}

	rowsAffected, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, "failed to get rows affected")
	}
	if rowsAffected == 0 {
		return errors.NotFound("refresh token", "hash", tokenHash)
	}

	return nil
}

// RevokeAllForUser revokes all refresh tokens for a user.
func (r *RefreshTokenRepository) RevokeAllForUser(ctx context.Context, userID uuid.UUID) error {
	query := `
		UPDATE refresh_tokens
		SET revoked_at = NOW()
		WHERE user_id = $1 AND revoked_at IS NULL
	`

	_, err := r.db.ExecContext(ctx, query, userID)
	if err != nil {
		return errors.Wrap(err, "failed to revoke all refresh tokens")
	}

	return nil
}

// DeleteExpired removes all expired tokens.
func (r *RefreshTokenRepository) DeleteExpired(ctx context.Context) (int64, error) {
	query := `
		DELETE FROM refresh_tokens
		WHERE expires_at < NOW() - INTERVAL '7 days'
		   OR (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '30 days')
	`

	result, err := r.db.ExecContext(ctx, query)
	if err != nil {
		return 0, errors.Wrap(err, "failed to delete expired tokens")
	}

	return result.RowsAffected()
}

// CountActiveForUser returns the count of active tokens for a user.
func (r *RefreshTokenRepository) CountActiveForUser(ctx context.Context, userID uuid.UUID) (int, error) {
	query := `
		SELECT COUNT(*)
		FROM refresh_tokens
		WHERE user_id = $1
		  AND revoked_at IS NULL
		  AND expires_at > NOW()
	`

	var count int
	err := r.db.GetContext(ctx, &count, query, userID)
	if err != nil {
		return 0, errors.Wrap(err, "failed to count active tokens")
	}

	return count, nil
}

// ============================================================================
// LoginAttemptRepository
// ============================================================================

// LoginAttemptRepository implements domain.LoginAttemptRepository.
type LoginAttemptRepository struct {
	db *DB
}

// NewLoginAttemptRepository creates a new LoginAttemptRepository.
func NewLoginAttemptRepository(db *DB) *LoginAttemptRepository {
	return &LoginAttemptRepository{db: db}
}

// Create records a new login attempt.
func (r *LoginAttemptRepository) Create(ctx context.Context, attempt *domain.LoginAttempt) error {
	query := `
		INSERT INTO login_attempts (id, email, ip_address, success, attempted_at, failure_reason, user_agent, country_code, city)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`

	if attempt.ID == uuid.Nil {
		attempt.ID = uuid.New()
	}
	if attempt.AttemptedAt.IsZero() {
		attempt.AttemptedAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		attempt.ID,
		attempt.Email,
		attempt.IPAddress,
		attempt.Success,
		attempt.AttemptedAt,
		attempt.FailureReason,
		attempt.UserAgent,
		attempt.CountryCode,
		attempt.City,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create login attempt")
	}

	return nil
}

// GetRecentByIP retrieves recent login attempts from an IP address.
func (r *LoginAttemptRepository) GetRecentByIP(ctx context.Context, ip string, since time.Time) ([]*domain.LoginAttempt, error) {
	query := `
		SELECT id, email, ip_address, success, attempted_at, failure_reason, user_agent, country_code, city
		FROM login_attempts
		WHERE ip_address = $1 AND attempted_at >= $2
		ORDER BY attempted_at DESC
	`

	var attempts []*domain.LoginAttempt
	err := r.db.SelectContext(ctx, &attempts, query, ip, since)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get recent login attempts by IP")
	}

	return attempts, nil
}

// GetRecentByEmail retrieves recent login attempts for an email.
func (r *LoginAttemptRepository) GetRecentByEmail(ctx context.Context, email string, since time.Time) ([]*domain.LoginAttempt, error) {
	query := `
		SELECT id, email, ip_address, success, attempted_at, failure_reason, user_agent, country_code, city
		FROM login_attempts
		WHERE LOWER(email) = LOWER($1) AND attempted_at >= $2
		ORDER BY attempted_at DESC
	`

	var attempts []*domain.LoginAttempt
	err := r.db.SelectContext(ctx, &attempts, query, email, since)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get recent login attempts by email")
	}

	return attempts, nil
}

// CountFailedByIP counts failed attempts from an IP in a time window.
func (r *LoginAttemptRepository) CountFailedByIP(ctx context.Context, ip string, since time.Time) (int, error) {
	query := `
		SELECT COUNT(*)
		FROM login_attempts
		WHERE ip_address = $1 AND attempted_at >= $2 AND success = false
	`

	var count int
	err := r.db.GetContext(ctx, &count, query, ip, since)
	if err != nil {
		return 0, errors.Wrap(err, "failed to count failed attempts by IP")
	}

	return count, nil
}

// CountFailedByEmail counts failed attempts for an email in a time window.
func (r *LoginAttemptRepository) CountFailedByEmail(ctx context.Context, email string, since time.Time) (int, error) {
	query := `
		SELECT COUNT(*)
		FROM login_attempts
		WHERE LOWER(email) = LOWER($1) AND attempted_at >= $2 AND success = false
	`

	var count int
	err := r.db.GetContext(ctx, &count, query, email, since)
	if err != nil {
		return 0, errors.Wrap(err, "failed to count failed attempts by email")
	}

	return count, nil
}

// DeleteOld removes login attempts older than a given time.
func (r *LoginAttemptRepository) DeleteOld(ctx context.Context, before time.Time) (int64, error) {
	query := `DELETE FROM login_attempts WHERE attempted_at < $1`

	result, err := r.db.ExecContext(ctx, query, before)
	if err != nil {
		return 0, errors.Wrap(err, "failed to delete old login attempts")
	}

	return result.RowsAffected()
}

// ============================================================================
// PasswordResetRepository
// ============================================================================

// PasswordResetRepository implements domain.PasswordResetRepository.
type PasswordResetRepository struct {
	db *DB
}

// NewPasswordResetRepository creates a new PasswordResetRepository.
func NewPasswordResetRepository(db *DB) *PasswordResetRepository {
	return &PasswordResetRepository{db: db}
}

// Create stores a new password reset token.
func (r *PasswordResetRepository) Create(ctx context.Context, token *domain.PasswordResetToken) error {
	query := `
		INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, ip_address, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`

	if token.ID == uuid.Nil {
		token.ID = uuid.New()
	}
	if token.CreatedAt.IsZero() {
		token.CreatedAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		token.ID,
		token.UserID,
		token.TokenHash,
		token.ExpiresAt,
		token.IPAddress,
		token.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create password reset token")
	}

	return nil
}

// GetByHash retrieves a password reset token by its hash.
func (r *PasswordResetRepository) GetByHash(ctx context.Context, tokenHash string) (*domain.PasswordResetToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, used_at, created_at, ip_address
		FROM password_reset_tokens
		WHERE token_hash = $1
	`

	var token domain.PasswordResetToken
	err := r.db.GetContext(ctx, &token, query, tokenHash)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.NotFound("password reset token", "hash", tokenHash)
		}
		return nil, errors.Wrap(err, "failed to get password reset token")
	}

	return &token, nil
}

// GetLatestByUserID retrieves the latest password reset token for a user.
func (r *PasswordResetRepository) GetLatestByUserID(ctx context.Context, userID uuid.UUID) (*domain.PasswordResetToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, used_at, created_at, ip_address
		FROM password_reset_tokens
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT 1
	`

	var token domain.PasswordResetToken
	err := r.db.GetContext(ctx, &token, query, userID)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, nil // No token found is not an error
		}
		return nil, errors.Wrap(err, "failed to get latest password reset token")
	}

	return &token, nil
}

// MarkUsed marks a password reset token as used.
func (r *PasswordResetRepository) MarkUsed(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`

	_, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to mark password reset token as used")
	}

	return nil
}

// InvalidateAllForUser invalidates all pending reset tokens for a user.
func (r *PasswordResetRepository) InvalidateAllForUser(ctx context.Context, userID uuid.UUID) error {
	query := `UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, userID)
	if err != nil {
		return errors.Wrap(err, "failed to invalidate password reset tokens")
	}

	return nil
}

// CountRecentByUserID counts recent reset requests for rate limiting.
func (r *PasswordResetRepository) CountRecentByUserID(ctx context.Context, userID uuid.UUID, since time.Time) (int, error) {
	query := `
		SELECT COUNT(*)
		FROM password_reset_tokens
		WHERE user_id = $1 AND created_at >= $2
	`

	var count int
	err := r.db.GetContext(ctx, &count, query, userID, since)
	if err != nil {
		return 0, errors.Wrap(err, "failed to count recent reset requests")
	}

	return count, nil
}

// DeleteExpired removes all expired tokens.
func (r *PasswordResetRepository) DeleteExpired(ctx context.Context) (int64, error) {
	query := `
		DELETE FROM password_reset_tokens
		WHERE expires_at < NOW() - INTERVAL '1 day'
		   OR (used_at IS NOT NULL AND used_at < NOW() - INTERVAL '30 days')
	`

	result, err := r.db.ExecContext(ctx, query)
	if err != nil {
		return 0, errors.Wrap(err, "failed to delete expired password reset tokens")
	}

	return result.RowsAffected()
}

// ============================================================================
// EmailVerificationRepository
// ============================================================================

// EmailVerificationRepository implements domain.EmailVerificationRepository.
type EmailVerificationRepository struct {
	db *DB
}

// NewEmailVerificationRepository creates a new EmailVerificationRepository.
func NewEmailVerificationRepository(db *DB) *EmailVerificationRepository {
	return &EmailVerificationRepository{db: db}
}

// Create stores a new email verification token.
func (r *EmailVerificationRepository) Create(ctx context.Context, token *domain.EmailVerificationToken) error {
	query := `
		INSERT INTO email_verification_tokens (id, user_id, token_hash, expires_at, created_at)
		VALUES ($1, $2, $3, $4, $5)
	`

	if token.ID == uuid.Nil {
		token.ID = uuid.New()
	}
	if token.CreatedAt.IsZero() {
		token.CreatedAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		token.ID,
		token.UserID,
		token.TokenHash,
		token.ExpiresAt,
		token.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create email verification token")
	}

	return nil
}

// GetByHash retrieves an email verification token by its hash.
func (r *EmailVerificationRepository) GetByHash(ctx context.Context, tokenHash string) (*domain.EmailVerificationToken, error) {
	query := `
		SELECT id, user_id, token_hash, expires_at, used_at, created_at
		FROM email_verification_tokens
		WHERE token_hash = $1
	`

	var token domain.EmailVerificationToken
	err := r.db.GetContext(ctx, &token, query, tokenHash)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.NotFound("email verification token", "hash", tokenHash)
		}
		return nil, errors.Wrap(err, "failed to get email verification token")
	}

	return &token, nil
}

// MarkUsed marks an email verification token as used.
func (r *EmailVerificationRepository) MarkUsed(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE email_verification_tokens SET used_at = NOW() WHERE id = $1`

	_, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to mark email verification token as used")
	}

	return nil
}

// InvalidateAllForUser invalidates all pending verification tokens for a user.
func (r *EmailVerificationRepository) InvalidateAllForUser(ctx context.Context, userID uuid.UUID) error {
	query := `UPDATE email_verification_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, userID)
	if err != nil {
		return errors.Wrap(err, "failed to invalidate email verification tokens")
	}

	return nil
}

// DeleteExpired removes all expired tokens.
func (r *EmailVerificationRepository) DeleteExpired(ctx context.Context) (int64, error) {
	query := `DELETE FROM email_verification_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`

	result, err := r.db.ExecContext(ctx, query)
	if err != nil {
		return 0, errors.Wrap(err, "failed to delete expired email verification tokens")
	}

	return result.RowsAffected()
}

// ============================================================================
// UserSessionRepository
// ============================================================================

// UserSessionRepository implements domain.UserSessionRepository.
type UserSessionRepository struct {
	db *DB
}

// NewUserSessionRepository creates a new UserSessionRepository.
func NewUserSessionRepository(db *DB) *UserSessionRepository {
	return &UserSessionRepository{db: db}
}

// Create creates a new user session.
func (r *UserSessionRepository) Create(ctx context.Context, session *domain.UserSession) error {
	query := `
		INSERT INTO user_sessions (id, user_id, refresh_token_id, ip_address, user_agent, device_name, last_active_at, created_at, is_mobile, browser, os)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
	`

	if session.ID == uuid.Nil {
		session.ID = uuid.New()
	}
	if session.CreatedAt.IsZero() {
		session.CreatedAt = time.Now()
	}
	if session.LastActiveAt.IsZero() {
		session.LastActiveAt = time.Now()
	}

	_, err := r.db.ExecContext(ctx, query,
		session.ID,
		session.UserID,
		session.RefreshTokenID,
		session.IPAddress,
		session.UserAgent,
		session.DeviceName,
		session.LastActiveAt,
		session.CreatedAt,
		session.IsMobile,
		session.Browser,
		session.OS,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create user session")
	}

	return nil
}

// GetByID retrieves a session by ID.
func (r *UserSessionRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.UserSession, error) {
	query := `
		SELECT id, user_id, refresh_token_id, ip_address, user_agent, device_name, last_active_at, created_at, ended_at, is_mobile, browser, os
		FROM user_sessions
		WHERE id = $1
	`

	var session domain.UserSession
	err := r.db.GetContext(ctx, &session, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.NotFound("user session", "id", id.String())
		}
		return nil, errors.Wrap(err, "failed to get user session")
	}

	return &session, nil
}

// GetActiveByUserID retrieves all active sessions for a user.
func (r *UserSessionRepository) GetActiveByUserID(ctx context.Context, userID uuid.UUID) ([]*domain.UserSession, error) {
	query := `
		SELECT id, user_id, refresh_token_id, ip_address, user_agent, device_name, last_active_at, created_at, ended_at, is_mobile, browser, os
		FROM user_sessions
		WHERE user_id = $1 AND ended_at IS NULL
		ORDER BY last_active_at DESC
	`

	var sessions []*domain.UserSession
	err := r.db.SelectContext(ctx, &sessions, query, userID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get active user sessions")
	}

	return sessions, nil
}

// UpdateLastActive updates the last active time for a session.
func (r *UserSessionRepository) UpdateLastActive(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE user_sessions SET last_active_at = NOW() WHERE id = $1`

	_, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to update session last active time")
	}

	return nil
}

// End marks a session as ended.
func (r *UserSessionRepository) End(ctx context.Context, id uuid.UUID) error {
	query := `UPDATE user_sessions SET ended_at = NOW() WHERE id = $1`

	_, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return errors.Wrap(err, "failed to end user session")
	}

	return nil
}

// EndAllForUser ends all sessions for a user.
func (r *UserSessionRepository) EndAllForUser(ctx context.Context, userID uuid.UUID) error {
	query := `UPDATE user_sessions SET ended_at = NOW() WHERE user_id = $1 AND ended_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, userID)
	if err != nil {
		return errors.Wrap(err, "failed to end all user sessions")
	}

	return nil
}

// Ensure interfaces are implemented
var (
	_ domain.RefreshTokenRepository      = (*RefreshTokenRepository)(nil)
	_ domain.LoginAttemptRepository      = (*LoginAttemptRepository)(nil)
	_ domain.PasswordResetRepository     = (*PasswordResetRepository)(nil)
	_ domain.EmailVerificationRepository = (*EmailVerificationRepository)(nil)
	_ domain.UserSessionRepository       = (*UserSessionRepository)(nil)
)
