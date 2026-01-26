// Package middleware provides HTTP middleware for the Gin framework.
package middleware

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// RateLimiter provides rate limiting functionality.
type RateLimiter struct {
	requests   map[string]*rateLimitEntry
	mu         sync.RWMutex
	limit      int           // Maximum requests
	window     time.Duration // Time window
	cleanupInt time.Duration // Cleanup interval
}

type rateLimitEntry struct {
	count     int
	firstSeen time.Time
	lastSeen  time.Time
}

// NewRateLimiter creates a new rate limiter.
func NewRateLimiter(limit int, window time.Duration) *RateLimiter {
	rl := &RateLimiter{
		requests:   make(map[string]*rateLimitEntry),
		limit:      limit,
		window:     window,
		cleanupInt: window * 2,
	}

	// Start background cleanup
	go rl.cleanup()

	return rl
}

// Allow checks if a request is allowed for the given key.
func (rl *RateLimiter) Allow(key string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	entry, exists := rl.requests[key]

	if !exists {
		rl.requests[key] = &rateLimitEntry{
			count:     1,
			firstSeen: now,
			lastSeen:  now,
		}
		return true
	}

	// Reset if outside window
	if now.Sub(entry.firstSeen) > rl.window {
		entry.count = 1
		entry.firstSeen = now
		entry.lastSeen = now
		return true
	}

	// Check limit
	if entry.count >= rl.limit {
		return false
	}

	entry.count++
	entry.lastSeen = now
	return true
}

// Remaining returns the number of remaining requests for a key.
func (rl *RateLimiter) Remaining(key string) int {
	rl.mu.RLock()
	defer rl.mu.RUnlock()

	entry, exists := rl.requests[key]
	if !exists {
		return rl.limit
	}

	if time.Since(entry.firstSeen) > rl.window {
		return rl.limit
	}

	remaining := rl.limit - entry.count
	if remaining < 0 {
		return 0
	}
	return remaining
}

// Reset returns the time until the rate limit resets for a key.
func (rl *RateLimiter) Reset(key string) time.Time {
	rl.mu.RLock()
	defer rl.mu.RUnlock()

	entry, exists := rl.requests[key]
	if !exists {
		return time.Now().Add(rl.window)
	}

	return entry.firstSeen.Add(rl.window)
}

// cleanup periodically removes old entries.
func (rl *RateLimiter) cleanup() {
	ticker := time.NewTicker(rl.cleanupInt)
	defer ticker.Stop()

	for range ticker.C {
		rl.mu.Lock()
		now := time.Now()
		for key, entry := range rl.requests {
			if now.Sub(entry.lastSeen) > rl.window*2 {
				delete(rl.requests, key)
			}
		}
		rl.mu.Unlock()
	}
}

// RateLimitMiddleware creates a rate limiting middleware.
func RateLimitMiddleware(limiter *RateLimiter) gin.HandlerFunc {
	return func(c *gin.Context) {
		key := GetClientIP(c)

		if !limiter.Allow(key) {
			resetTime := limiter.Reset(key)
			retryAfter := int(time.Until(resetTime).Seconds())
			if retryAfter < 1 {
				retryAfter = 1
			}

			c.Header("X-RateLimit-Limit", string(rune(limiter.limit)))
			c.Header("X-RateLimit-Remaining", "0")
			c.Header("X-RateLimit-Reset", resetTime.Format(time.RFC3339))
			c.Header("Retry-After", string(rune(retryAfter)))

			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": gin.H{
					"code":       "RATE_LIMITED",
					"message":    "Too many requests, please try again later",
					"retryAfter": retryAfter,
				},
			})
			return
		}

		// Add rate limit headers
		c.Header("X-RateLimit-Limit", string(rune(limiter.limit)))
		c.Header("X-RateLimit-Remaining", string(rune(limiter.Remaining(key))))

		c.Next()
	}
}

// EndpointRateLimiter provides per-endpoint rate limiting.
type EndpointRateLimiter struct {
	limiters map[string]*RateLimiter
	mu       sync.RWMutex
}

// NewEndpointRateLimiter creates a new endpoint rate limiter.
func NewEndpointRateLimiter() *EndpointRateLimiter {
	return &EndpointRateLimiter{
		limiters: make(map[string]*RateLimiter),
	}
}

// GetLimiter gets or creates a rate limiter for an endpoint.
func (erl *EndpointRateLimiter) GetLimiter(endpoint string, limit int, window time.Duration) *RateLimiter {
	erl.mu.RLock()
	if limiter, exists := erl.limiters[endpoint]; exists {
		erl.mu.RUnlock()
		return limiter
	}
	erl.mu.RUnlock()

	erl.mu.Lock()
	defer erl.mu.Unlock()

	// Double-check after acquiring write lock
	if limiter, exists := erl.limiters[endpoint]; exists {
		return limiter
	}

	limiter := NewRateLimiter(limit, window)
	erl.limiters[endpoint] = limiter
	return limiter
}

// RateLimitConfig holds configuration for endpoint rate limiting.
type RateLimitConfig struct {
	Limit  int
	Window time.Duration
}

// DefaultRateLimits returns default rate limits for common endpoints.
func DefaultRateLimits() map[string]RateLimitConfig {
	return map[string]RateLimitConfig{
		"login":          {Limit: 5, Window: 15 * time.Minute},
		"register":       {Limit: 10, Window: 1 * time.Hour},
		"password_reset": {Limit: 3, Window: 1 * time.Hour},
		"verify_email":   {Limit: 5, Window: 1 * time.Hour},
		"api_general":    {Limit: 100, Window: 1 * time.Minute},
		"api_heavy":      {Limit: 10, Window: 1 * time.Minute},
	}
}

// LoginRateLimiter creates a rate limiter specifically for login attempts.
func LoginRateLimiter() *RateLimiter {
	config := DefaultRateLimits()["login"]
	return NewRateLimiter(config.Limit, config.Window)
}

// RegisterRateLimiter creates a rate limiter for registration.
func RegisterRateLimiter() *RateLimiter {
	config := DefaultRateLimits()["register"]
	return NewRateLimiter(config.Limit, config.Window)
}

// PasswordResetRateLimiter creates a rate limiter for password reset.
func PasswordResetRateLimiter() *RateLimiter {
	config := DefaultRateLimits()["password_reset"]
	return NewRateLimiter(config.Limit, config.Window)
}

// APIRateLimiter creates a general API rate limiter.
func APIRateLimiter() *RateLimiter {
	config := DefaultRateLimits()["api_general"]
	return NewRateLimiter(config.Limit, config.Window)
}
