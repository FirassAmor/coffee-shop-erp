// Package middleware provides HTTP middleware for the Gin router.
package middleware

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
	"golang.org/x/time/rate"
)

// AuthUseCase defines the interface for authentication operations needed by middleware.
type AuthUseCase interface {
	ValidateToken(ctx context.Context, token string) (*domain.User, *security.JWTClaims, error)
}

// Middleware holds all middleware handlers.
type Middleware struct {
	cfg     *config.Config
	log     *zap.Logger
	auth    AuthUseCase
	limiter *rate.Limiter
}

// New creates a new Middleware instance.
func New(cfg *config.Config, log *zap.Logger, auth AuthUseCase) *Middleware {
	// Create rate limiter: requests per second based on RPM / 60
	rps := float64(cfg.RateLimit.RequestsPerMinute) / 60.0
	limiter := rate.NewLimiter(rate.Limit(rps), cfg.RateLimit.Burst)

	return &Middleware{
		cfg:     cfg,
		log:     log,
		auth:    auth,
		limiter: limiter,
	}
}

// RequestID adds a unique request ID to each request.
func (m *Middleware) RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		requestID := c.GetHeader("X-Request-ID")
		if requestID == "" {
			requestID = uuid.New().String()
		}
		c.Set("request_id", requestID)
		c.Header("X-Request-ID", requestID)
		c.Next()
	}
}

// Logger logs request information.
func (m *Middleware) Logger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.Path
		query := c.Request.URL.RawQuery

		c.Next()

		latency := time.Since(start)
		statusCode := c.Writer.Status()

		// Skip health check logging to reduce noise
		if path == "/health" {
			return
		}

		fields := []zap.Field{
			zap.String("request_id", c.GetString("request_id")),
			zap.String("method", c.Request.Method),
			zap.String("path", path),
			zap.String("query", query),
			zap.Int("status", statusCode),
			zap.Duration("latency", latency),
			zap.String("ip", c.ClientIP()),
			zap.String("user_agent", c.Request.UserAgent()),
		}

		// Add user ID if authenticated
		if userID, exists := c.Get("user_id"); exists {
			fields = append(fields, zap.Any("user_id", userID))
		}

		switch {
		case statusCode >= 500:
			m.log.Error("server error", fields...)
		case statusCode >= 400:
			m.log.Warn("client error", fields...)
		default:
			m.log.Info("request completed", fields...)
		}
	}
}

// CORS configures Cross-Origin Resource Sharing.
func (m *Middleware) CORS() gin.HandlerFunc {
	return cors.New(cors.Config{
		AllowOrigins:     m.cfg.CORS.AllowedOrigins,
		AllowMethods:     m.cfg.CORS.AllowedMethods,
		AllowHeaders:     m.cfg.CORS.AllowedHeaders,
		ExposeHeaders:    []string{"Content-Length", "X-Request-ID"},
		AllowCredentials: true,
		MaxAge:           time.Duration(m.cfg.CORS.MaxAge) * time.Second,
	})
}

// RateLimit applies rate limiting per IP.
func (m *Middleware) RateLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		if !m.limiter.Allow() {
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": errors.RateLimited(),
			})
			return
		}
		c.Next()
	}
}

// SecurityHeaders adds security-related headers.
func (m *Middleware) SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-Frame-Options", "DENY")
		c.Header("X-XSS-Protection", "1; mode=block")
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		c.Header("Content-Security-Policy", "default-src 'self'")

		// Only add HSTS in production
		if m.cfg.IsProduction() {
			c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}

		c.Next()
	}
}

// Auth validates JWT tokens and adds user info to context.
func (m *Middleware) Auth() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// Fallback: check query parameter for WebSocket connections
			if token := c.Query("token"); token != "" {
				authHeader = "Bearer " + token
			}
		}
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("missing authorization header"),
			})
			return
		}

		// Extract token from "Bearer <token>"
		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || !strings.EqualFold(parts[0], "bearer") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("invalid authorization header format"),
			})
			return
		}

		token := parts[1]

		// Validate token and get user
		user, claims, err := m.auth.ValidateToken(c.Request.Context(), token)
		if err != nil {
			appErr := errors.GetAppError(err)
			if appErr != nil {
				c.AbortWithStatusJSON(appErr.HTTPStatus, gin.H{"error": appErr})
			} else {
				c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
					"error": errors.Unauthorized("invalid token"),
				})
			}
			return
		}

		// Add user info to context
		c.Set("user", user)
		c.Set("user_id", user.ID)
		c.Set("user_role", user.Role)
		if claims != nil && claims.RestaurantID != nil {
			c.Set("restaurant_id", *claims.RestaurantID)
		}

		c.Next()
	}
}

// OptionalAuth validates JWT tokens if present but doesn't require them.
func (m *Middleware) OptionalAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.Next()
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || !strings.EqualFold(parts[0], "bearer") {
			c.Next()
			return
		}

		token := parts[1]
		user, claims, err := m.auth.ValidateToken(c.Request.Context(), token)
		if err == nil && user != nil {
			c.Set("user", user)
			c.Set("user_id", user.ID)
			c.Set("user_role", user.Role)
			if claims != nil && claims.RestaurantID != nil {
				c.Set("restaurant_id", *claims.RestaurantID)
			}
		}

		c.Next()
	}
}

// RequireRole checks if the user has one of the required roles.
func (m *Middleware) RequireRole(roles ...domain.UserRole) gin.HandlerFunc {
	return func(c *gin.Context) {
		userRole, exists := c.Get("user_role")
		if !exists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("authentication required"),
			})
			return
		}

		role, ok := userRole.(domain.UserRole)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": errors.Unauthorized("authentication required"),
			})
			return
		}
		for _, r := range roles {
			if role == r {
				c.Next()
				return
			}
		}

		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
			"error": errors.Forbidden("insufficient permissions"),
		})
	}
}

// ErrorHandler handles errors and returns appropriate responses.
func (m *Middleware) ErrorHandler() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()

		// Check if there were any errors
		if len(c.Errors) > 0 {
			err := c.Errors.Last().Err

			// Check if it's an AppError
			if appErr := errors.GetAppError(err); appErr != nil {
				// Log error with context
				m.log.Error("request error",
					zap.String("request_id", c.GetString("request_id")),
					zap.String("code", appErr.Code),
					zap.String("message", appErr.Message),
					zap.Error(appErr.Err),
				)

				// Don't expose internal error details in production
				if m.cfg.IsProduction() && appErr.HTTPStatus >= 500 {
					c.JSON(appErr.HTTPStatus, gin.H{
						"error": gin.H{
							"code":    errors.CodeInternal,
							"message": "an internal error occurred",
						},
					})
					return
				}

				c.JSON(appErr.HTTPStatus, gin.H{"error": appErr})
				return
			}

			// Generic error
			m.log.Error("unhandled error",
				zap.String("request_id", c.GetString("request_id")),
				zap.Error(err),
			)

			c.JSON(http.StatusInternalServerError, gin.H{
				"error": gin.H{
					"code":    errors.CodeInternal,
					"message": "an internal error occurred",
				},
			})
		}
	}
}

// Recovery recovers from panics and logs them.
func (m *Middleware) Recovery() gin.HandlerFunc {
	return func(c *gin.Context) {
		defer func() {
			if err := recover(); err != nil {
				m.log.Error("panic recovered",
					zap.String("request_id", c.GetString("request_id")),
					zap.Any("error", err),
					zap.Stack("stack"),
				)

				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
					"error": gin.H{
						"code":    errors.CodeInternal,
						"message": "an internal error occurred",
					},
				})
			}
		}()
		c.Next()
	}
}
