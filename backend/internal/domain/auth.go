// Package domain contains the core business entities and interfaces.
// This file defines authentication-related entities and repository interfaces.
package domain

import (
	"context"
	"strings"
	"time"

	"github.com/google/uuid"
)

// BlockedDomains is a list of disposable email domains that are not allowed for sign-up.
var BlockedDomains = []string{
	"mailinator.com", "tempmail.com", "guerrillamail.com",
	"throwaway.email", "fakeinbox.com", "yopmail.com",
	"guerrillamailblock.com", "grr.la", "dispostable.com",
	"sharklasers.com", "guerrillamail.info", "spam4.me",
}

// SignUpInput represents the input for restaurant sign-up (creates restaurant + owner + subscription).
type SignUpInput struct {
	RestaurantName string
	OwnerEmail     string
	OwnerPassword  string
	OwnerFirstName string
	OwnerLastName  string
	IPAddress      string
}

// ExtractDomain extracts the domain part from an email address.
func ExtractDomain(email string) string {
	parts := strings.SplitN(email, "@", 2)
	if len(parts) < 2 {
		return ""
	}
	return strings.ToLower(parts[1])
}

// IsBlockedDomain checks if an email domain is in the blocked list.
func IsBlockedDomain(email string) bool {
	domain := ExtractDomain(email)
	for _, blocked := range BlockedDomains {
		if domain == blocked {
			return true
		}
	}
	return false
}

// TokenPair represents an access token and refresh token pair.
type TokenPair struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
	ExpiresIn    int64  `json:"expiresIn"` // Seconds until access token expires
	TokenType    string `json:"tokenType"` // Usually "Bearer"
}

// TokenClaims represents the claims embedded in a JWT token.
type TokenClaims struct {
	UserID       uuid.UUID `json:"user_id"`
	Email        string    `json:"email"`
	Role         UserRole  `json:"role"`
	RestaurantID *uuid.UUID `json:"restaurant_id,omitempty"`
	SessionID    string    `json:"session_id,omitempty"`
	IssuedAt     time.Time `json:"iat"`
	ExpiresAt    time.Time `json:"exp"`
}

// RefreshToken represents a stored refresh token.
type RefreshToken struct {
	ID         uuid.UUID  `json:"id" db:"id"`
	UserID     uuid.UUID  `json:"userId" db:"user_id"`
	TokenHash  string     `json:"-" db:"token_hash"` // Never expose
	ExpiresAt  time.Time  `json:"expiresAt" db:"expires_at"`
	RevokedAt  *time.Time `json:"revokedAt,omitempty" db:"revoked_at"`
	CreatedAt  time.Time  `json:"createdAt" db:"created_at"`
	IPAddress  string     `json:"ipAddress" db:"ip_address"`
	UserAgent  string     `json:"userAgent" db:"user_agent"`
	DeviceInfo *string    `json:"deviceInfo,omitempty" db:"device_info"`
}

// IsValid checks if the refresh token is still valid.
func (rt *RefreshToken) IsValid() bool {
	return rt.RevokedAt == nil && rt.ExpiresAt.After(time.Now())
}

// IsExpired checks if the refresh token has expired.
func (rt *RefreshToken) IsExpired() bool {
	return rt.ExpiresAt.Before(time.Now())
}

// IsRevoked checks if the refresh token has been revoked.
func (rt *RefreshToken) IsRevoked() bool {
	return rt.RevokedAt != nil
}

// LoginAttempt represents a login attempt record.
type LoginAttempt struct {
	ID            uuid.UUID  `json:"id" db:"id"`
	Email         string     `json:"email" db:"email"`
	IPAddress     string     `json:"ipAddress" db:"ip_address"`
	Success       bool       `json:"success" db:"success"`
	AttemptedAt   time.Time  `json:"attemptedAt" db:"attempted_at"`
	FailureReason *string    `json:"failureReason,omitempty" db:"failure_reason"`
	UserAgent     string     `json:"userAgent" db:"user_agent"`
	CountryCode   *string    `json:"countryCode,omitempty" db:"country_code"`
	City          *string    `json:"city,omitempty" db:"city"`
}

// PasswordResetToken represents a password reset token.
type PasswordResetToken struct {
	ID        uuid.UUID  `json:"id" db:"id"`
	UserID    uuid.UUID  `json:"userId" db:"user_id"`
	TokenHash string     `json:"-" db:"token_hash"` // Never expose
	ExpiresAt time.Time  `json:"expiresAt" db:"expires_at"`
	UsedAt    *time.Time `json:"usedAt,omitempty" db:"used_at"`
	CreatedAt time.Time  `json:"createdAt" db:"created_at"`
	IPAddress string     `json:"ipAddress" db:"ip_address"`
}

// IsValid checks if the password reset token is still valid.
func (prt *PasswordResetToken) IsValid() bool {
	return prt.UsedAt == nil && prt.ExpiresAt.After(time.Now())
}

// EmailVerificationToken represents an email verification token.
type EmailVerificationToken struct {
	ID        uuid.UUID  `json:"id" db:"id"`
	UserID    uuid.UUID  `json:"userId" db:"user_id"`
	TokenHash string     `json:"-" db:"token_hash"`
	ExpiresAt time.Time  `json:"expiresAt" db:"expires_at"`
	UsedAt    *time.Time `json:"usedAt,omitempty" db:"used_at"`
	CreatedAt time.Time  `json:"createdAt" db:"created_at"`
}

// IsValid checks if the email verification token is still valid.
func (evt *EmailVerificationToken) IsValid() bool {
	return evt.UsedAt == nil && evt.ExpiresAt.After(time.Now())
}

// UserSession represents an active user session.
type UserSession struct {
	ID             uuid.UUID  `json:"id" db:"id"`
	UserID         uuid.UUID  `json:"userId" db:"user_id"`
	RefreshTokenID *uuid.UUID `json:"refreshTokenId,omitempty" db:"refresh_token_id"`
	IPAddress      string     `json:"ipAddress" db:"ip_address"`
	UserAgent      string     `json:"userAgent" db:"user_agent"`
	DeviceName     *string    `json:"deviceName,omitempty" db:"device_name"`
	LastActiveAt   time.Time  `json:"lastActiveAt" db:"last_active_at"`
	CreatedAt      time.Time  `json:"createdAt" db:"created_at"`
	EndedAt        *time.Time `json:"endedAt,omitempty" db:"ended_at"`
	IsMobile       bool       `json:"isMobile" db:"is_mobile"`
	Browser        *string    `json:"browser,omitempty" db:"browser"`
	OS             *string    `json:"os,omitempty" db:"os"`
}

// IsActive checks if the session is still active.
func (us *UserSession) IsActive() bool {
	return us.EndedAt == nil
}

// RefreshTokenRepository defines the interface for refresh token storage.
type RefreshTokenRepository interface {
	// Create stores a new refresh token.
	Create(ctx context.Context, token *RefreshToken) error

	// GetByHash retrieves a refresh token by its hash.
	GetByHash(ctx context.Context, tokenHash string) (*RefreshToken, error)

	// GetByUserID retrieves all refresh tokens for a user.
	GetByUserID(ctx context.Context, userID uuid.UUID) ([]*RefreshToken, error)

	// GetActiveByUserID retrieves all active (non-revoked, non-expired) tokens for a user.
	GetActiveByUserID(ctx context.Context, userID uuid.UUID) ([]*RefreshToken, error)

	// Revoke marks a refresh token as revoked.
	Revoke(ctx context.Context, tokenHash string) error

	// RevokeAllForUser revokes all refresh tokens for a user.
	RevokeAllForUser(ctx context.Context, userID uuid.UUID) error

	// DeleteExpired removes all expired tokens.
	DeleteExpired(ctx context.Context) (int64, error)

	// CountActiveForUser returns the count of active tokens for a user.
	CountActiveForUser(ctx context.Context, userID uuid.UUID) (int, error)
}

// LoginAttemptRepository defines the interface for login attempt tracking.
type LoginAttemptRepository interface {
	// Create records a new login attempt.
	Create(ctx context.Context, attempt *LoginAttempt) error

	// GetRecentByIP retrieves recent login attempts from an IP address.
	GetRecentByIP(ctx context.Context, ip string, since time.Time) ([]*LoginAttempt, error)

	// GetRecentByEmail retrieves recent login attempts for an email.
	GetRecentByEmail(ctx context.Context, email string, since time.Time) ([]*LoginAttempt, error)

	// CountFailedByIP counts failed attempts from an IP in a time window.
	CountFailedByIP(ctx context.Context, ip string, since time.Time) (int, error)

	// CountFailedByEmail counts failed attempts for an email in a time window.
	CountFailedByEmail(ctx context.Context, email string, since time.Time) (int, error)

	// DeleteOld removes login attempts older than a given time.
	DeleteOld(ctx context.Context, before time.Time) (int64, error)
}

// PasswordResetRepository defines the interface for password reset token storage.
type PasswordResetRepository interface {
	// Create stores a new password reset token.
	Create(ctx context.Context, token *PasswordResetToken) error

	// GetByHash retrieves a password reset token by its hash.
	GetByHash(ctx context.Context, tokenHash string) (*PasswordResetToken, error)

	// GetLatestByUserID retrieves the latest password reset token for a user.
	GetLatestByUserID(ctx context.Context, userID uuid.UUID) (*PasswordResetToken, error)

	// MarkUsed marks a password reset token as used.
	MarkUsed(ctx context.Context, id uuid.UUID) error

	// InvalidateAllForUser invalidates all pending reset tokens for a user.
	InvalidateAllForUser(ctx context.Context, userID uuid.UUID) error

	// CountRecentByUserID counts recent reset requests for rate limiting.
	CountRecentByUserID(ctx context.Context, userID uuid.UUID, since time.Time) (int, error)

	// DeleteExpired removes all expired tokens.
	DeleteExpired(ctx context.Context) (int64, error)
}

// EmailVerificationRepository defines the interface for email verification token storage.
type EmailVerificationRepository interface {
	// Create stores a new email verification token.
	Create(ctx context.Context, token *EmailVerificationToken) error

	// GetByHash retrieves an email verification token by its hash.
	GetByHash(ctx context.Context, tokenHash string) (*EmailVerificationToken, error)

	// MarkUsed marks an email verification token as used.
	MarkUsed(ctx context.Context, id uuid.UUID) error

	// InvalidateAllForUser invalidates all pending verification tokens for a user.
	InvalidateAllForUser(ctx context.Context, userID uuid.UUID) error

	// DeleteExpired removes all expired tokens.
	DeleteExpired(ctx context.Context) (int64, error)
}

// UserSessionRepository defines the interface for user session management.
type UserSessionRepository interface {
	// Create creates a new user session.
	Create(ctx context.Context, session *UserSession) error

	// GetByID retrieves a session by ID.
	GetByID(ctx context.Context, id uuid.UUID) (*UserSession, error)

	// GetActiveByUserID retrieves all active sessions for a user.
	GetActiveByUserID(ctx context.Context, userID uuid.UUID) ([]*UserSession, error)

	// UpdateLastActive updates the last active time for a session.
	UpdateLastActive(ctx context.Context, id uuid.UUID) error

	// End marks a session as ended.
	End(ctx context.Context, id uuid.UUID) error

	// EndAllForUser ends all sessions for a user.
	EndAllForUser(ctx context.Context, userID uuid.UUID) error
}

// AuthConfig holds authentication configuration.
type AuthConfig struct {
	// JWT settings
	JWTSecret            string
	AccessTokenDuration  time.Duration
	RefreshTokenDuration time.Duration

	// Security settings
	MaxLoginAttempts    int
	LockoutDuration     time.Duration
	PasswordResetExpiry time.Duration
	EmailVerifyExpiry   time.Duration

	// Rate limiting
	LoginRateLimit         int           // Max attempts per window
	LoginRateLimitWindow   time.Duration // Time window for rate limiting
	ResetRateLimit         int           // Max password reset requests per window
	ResetRateLimitWindow   time.Duration
	RegisterRateLimit      int
	RegisterRateLimitWindow time.Duration

	// Password policy
	MinPasswordLength      int
	RequireUppercase       bool
	RequireLowercase       bool
	RequireNumber          bool
	RequireSpecialChar     bool

	// Session settings
	MaxActiveSessions int // Maximum concurrent sessions per user
}

// DefaultAuthConfig returns a default authentication configuration.
func DefaultAuthConfig() *AuthConfig {
	return &AuthConfig{
		AccessTokenDuration:    15 * time.Minute,
		RefreshTokenDuration:   7 * 24 * time.Hour,
		MaxLoginAttempts:       5,
		LockoutDuration:        30 * time.Minute,
		PasswordResetExpiry:    1 * time.Hour,
		EmailVerifyExpiry:      24 * time.Hour,
		LoginRateLimit:         5,
		LoginRateLimitWindow:   15 * time.Minute,
		ResetRateLimit:         3,
		ResetRateLimitWindow:   1 * time.Hour,
		RegisterRateLimit:      10,
		RegisterRateLimitWindow: 1 * time.Hour,
		MinPasswordLength:      8,
		RequireUppercase:       true,
		RequireLowercase:       true,
		RequireNumber:          true,
		RequireSpecialChar:     true,
		MaxActiveSessions:      10,
	}
}
