package domain

import (
	"context"
	"time"
)

// CacheRepository defines the interface for cache operations.
type CacheRepository interface {
	// Get retrieves a value from cache.
	Get(ctx context.Context, key string) ([]byte, error)

	// Set stores a value in cache with expiration.
	Set(ctx context.Context, key string, value []byte, expiration time.Duration) error

	// Delete removes a value from cache.
	Delete(ctx context.Context, key string) error

	// Exists checks if a key exists in cache.
	Exists(ctx context.Context, key string) (bool, error)

	// GetJSON retrieves and unmarshals a JSON value from cache.
	GetJSON(ctx context.Context, key string, dest interface{}) error

	// SetJSON marshals and stores a value as JSON with expiration.
	SetJSON(ctx context.Context, key string, value interface{}, expiration time.Duration) error

	// Invalidate removes all keys matching a pattern.
	Invalidate(ctx context.Context, pattern string) error

	// Increment increments a counter.
	Increment(ctx context.Context, key string) (int64, error)

	// IncrementWithExpiry increments a counter and sets expiry if it doesn't exist.
	IncrementWithExpiry(ctx context.Context, key string, expiration time.Duration) (int64, error)
}

// SessionRepository defines the interface for session management.
type SessionRepository interface {
	// CreateSession stores a new session.
	CreateSession(ctx context.Context, sessionID string, userID string, expiration time.Duration) error

	// GetSession retrieves session data.
	GetSession(ctx context.Context, sessionID string) (string, error)

	// DeleteSession removes a session.
	DeleteSession(ctx context.Context, sessionID string) error

	// RefreshSession extends the session expiration.
	RefreshSession(ctx context.Context, sessionID string, expiration time.Duration) error

	// InvalidateUserSessions removes all sessions for a user.
	InvalidateUserSessions(ctx context.Context, userID string) error

	// StoreRefreshToken stores a refresh token for a user.
	StoreRefreshToken(ctx context.Context, userID string, token string, expiration time.Duration) error

	// ValidateRefreshToken checks if a refresh token is valid.
	ValidateRefreshToken(ctx context.Context, userID string, token string) (bool, error)

	// DeleteRefreshToken removes a refresh token.
	DeleteRefreshToken(ctx context.Context, userID string, token string) error
}

// Cache key prefixes for consistent key naming.
const (
	CacheKeyPrefixUser       = "user:"
	CacheKeyPrefixRestaurant = "restaurant:"
	CacheKeyPrefixMenu       = "menu:"
	CacheKeyPrefixOrder      = "order:"
	CacheKeyPrefixTable      = "table:"
	CacheKeyPrefixSession    = "session:"
	CacheKeyPrefixRateLimit  = "ratelimit:"
)

// Default cache expiration times.
const (
	CacheExpiryShort   = 5 * time.Minute
	CacheExpiryMedium  = 30 * time.Minute
	CacheExpiryLong    = 2 * time.Hour
	CacheExpirySession = 24 * time.Hour
)
