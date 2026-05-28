// Package redis provides Redis repository implementations for caching and sessions.
package redis

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/redis/go-redis/v9"
)

// Client wraps the Redis client with convenience methods.
type Client struct {
	*redis.Client
}

// NewClient creates a new Redis client connection.
func NewClient(cfg config.RedisConfig) (*Client, error) {
	var opts *redis.Options

	if cfg.URL != "" {
		parsed, err := redis.ParseURL(cfg.URL)
		if err != nil {
			return nil, fmt.Errorf("failed to parse REDIS_URL: %w", err)
		}
		opts = parsed
		if cfg.UseTLS && opts.TLSConfig == nil {
			opts.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12}
		}
		if cfg.PoolSize > 0 {
			opts.PoolSize = cfg.PoolSize
		}
	} else {
		opts = &redis.Options{
			Addr:     cfg.Addr(),
			Password: cfg.Password,
			DB:       cfg.DB,
			PoolSize: cfg.PoolSize,
		}
		if cfg.UseTLS {
			opts.TLSConfig = &tls.Config{MinVersion: tls.VersionTLS12}
		}
	}

	client := redis.NewClient(opts)

	// Test connection
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := client.Ping(ctx).Err(); err != nil {
		return nil, fmt.Errorf("failed to connect to redis: %w", err)
	}

	return &Client{Client: client}, nil
}

// CacheRepository implements domain.CacheRepository using Redis.
type CacheRepository struct {
	client *Client
}

// NewCacheRepository creates a new CacheRepository.
func NewCacheRepository(client *Client) *CacheRepository {
	return &CacheRepository{client: client}
}

// Get retrieves a value from cache.
func (r *CacheRepository) Get(ctx context.Context, key string) ([]byte, error) {
	val, err := r.client.Get(ctx, key).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, nil
	}
	return val, err
}

// Set stores a value in cache with expiration.
func (r *CacheRepository) Set(ctx context.Context, key string, value []byte, expiration time.Duration) error {
	return r.client.Set(ctx, key, value, expiration).Err()
}

// Delete removes a value from cache.
func (r *CacheRepository) Delete(ctx context.Context, key string) error {
	return r.client.Del(ctx, key).Err()
}

// Exists checks if a key exists in cache.
func (r *CacheRepository) Exists(ctx context.Context, key string) (bool, error) {
	result, err := r.client.Exists(ctx, key).Result()
	return result > 0, err
}

// GetJSON retrieves and unmarshals a JSON value from cache.
func (r *CacheRepository) GetJSON(ctx context.Context, key string, dest interface{}) error {
	data, err := r.Get(ctx, key)
	if err != nil {
		return err
	}
	if data == nil {
		return redis.Nil
	}
	return json.Unmarshal(data, dest)
}

// SetJSON marshals and stores a value as JSON with expiration.
func (r *CacheRepository) SetJSON(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return r.Set(ctx, key, data, expiration)
}

// Invalidate removes all keys matching a pattern.
func (r *CacheRepository) Invalidate(ctx context.Context, pattern string) error {
	iter := r.client.Scan(ctx, 0, pattern, 100).Iterator()
	for iter.Next(ctx) {
		if err := r.client.Del(ctx, iter.Val()).Err(); err != nil {
			return err
		}
	}
	return iter.Err()
}

// Increment increments a counter.
func (r *CacheRepository) Increment(ctx context.Context, key string) (int64, error) {
	return r.client.Incr(ctx, key).Result()
}

// IncrementWithExpiry increments a counter and sets expiry if it doesn't exist.
func (r *CacheRepository) IncrementWithExpiry(ctx context.Context, key string, expiration time.Duration) (int64, error) {
	pipe := r.client.Pipeline()
	incr := pipe.Incr(ctx, key)
	pipe.Expire(ctx, key, expiration)
	_, err := pipe.Exec(ctx)
	if err != nil {
		return 0, err
	}
	return incr.Val(), nil
}

// SessionRepository implements domain.SessionRepository using Redis.
type SessionRepository struct {
	client *Client
}

// NewSessionRepository creates a new SessionRepository.
func NewSessionRepository(client *Client) *SessionRepository {
	return &SessionRepository{client: client}
}

const (
	sessionPrefix      = "session:"
	refreshTokenPrefix = "refresh:"
	userSessionsPrefix = "user_sessions:"
)

// CreateSession stores a new session.
func (r *SessionRepository) CreateSession(ctx context.Context, sessionID, userID string, expiration time.Duration) error {
	pipe := r.client.Pipeline()

	// Store session -> userID mapping
	pipe.Set(ctx, sessionPrefix+sessionID, userID, expiration)

	// Add session to user's session set
	pipe.SAdd(ctx, userSessionsPrefix+userID, sessionID)
	pipe.Expire(ctx, userSessionsPrefix+userID, expiration)

	_, err := pipe.Exec(ctx)
	return err
}

// GetSession retrieves session data.
func (r *SessionRepository) GetSession(ctx context.Context, sessionID string) (string, error) {
	userID, err := r.client.Get(ctx, sessionPrefix+sessionID).Result()
	if errors.Is(err, redis.Nil) {
		return "", nil
	}
	return userID, err
}

// DeleteSession removes a session.
func (r *SessionRepository) DeleteSession(ctx context.Context, sessionID string) error {
	// Get userID to remove from user sessions set
	userID, err := r.client.Get(ctx, sessionPrefix+sessionID).Result()
	if err != nil && !errors.Is(err, redis.Nil) {
		return err
	}

	pipe := r.client.Pipeline()
	pipe.Del(ctx, sessionPrefix+sessionID)
	if userID != "" {
		pipe.SRem(ctx, userSessionsPrefix+userID, sessionID)
	}

	_, err = pipe.Exec(ctx)
	return err
}

// RefreshSession extends the session expiration.
func (r *SessionRepository) RefreshSession(ctx context.Context, sessionID string, expiration time.Duration) error {
	return r.client.Expire(ctx, sessionPrefix+sessionID, expiration).Err()
}

// InvalidateUserSessions removes all sessions for a user.
func (r *SessionRepository) InvalidateUserSessions(ctx context.Context, userID string) error {
	// Get all sessions for user
	sessions, err := r.client.SMembers(ctx, userSessionsPrefix+userID).Result()
	if err != nil {
		return err
	}

	if len(sessions) == 0 {
		return nil
	}

	// Delete all sessions
	keys := make([]string, len(sessions)+1)
	for i, s := range sessions {
		keys[i] = sessionPrefix + s
	}
	keys[len(sessions)] = userSessionsPrefix + userID

	return r.client.Del(ctx, keys...).Err()
}

// StoreRefreshToken stores a refresh token for a user.
func (r *SessionRepository) StoreRefreshToken(ctx context.Context, userID, token string, expiration time.Duration) error {
	return r.client.Set(ctx, refreshTokenPrefix+userID+":"+token, "1", expiration).Err()
}

// ValidateRefreshToken checks if a refresh token is valid.
func (r *SessionRepository) ValidateRefreshToken(ctx context.Context, userID, token string) (bool, error) {
	exists, err := r.client.Exists(ctx, refreshTokenPrefix+userID+":"+token).Result()
	return exists > 0, err
}

// DeleteRefreshToken removes a refresh token.
func (r *SessionRepository) DeleteRefreshToken(ctx context.Context, userID, token string) error {
	return r.client.Del(ctx, refreshTokenPrefix+userID+":"+token).Err()
}
