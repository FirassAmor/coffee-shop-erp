// Package middleware provides HTTP middleware for the Gin framework.
package middleware

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// Context keys for storing user information.
type contextKey string

const (
	// ContextKeyUser is the key for storing user in context.
	ContextKeyUser contextKey = "user"
	// ContextKeyClaims is the key for storing JWT claims in context.
	ContextKeyClaims contextKey = "claims"
	// ContextKeyRequestID is the key for request ID.
	ContextKeyRequestID contextKey = "request_id"
)

// AuthMiddleware provides JWT authentication middleware.
type AuthMiddleware struct {
	jwtService *security.JWTService
	userRepo   domain.UserRepository
	logger     *zap.Logger
}

// NewAuthMiddleware creates a new AuthMiddleware.
func NewAuthMiddleware(jwtService *security.JWTService, userRepo domain.UserRepository, logger *zap.Logger) *AuthMiddleware {
	return &AuthMiddleware{
		jwtService: jwtService,
		userRepo:   userRepo,
		logger:     logger,
	}
}

// Authenticate validates the JWT token and sets the user in context.
//
//nolint:gocognit // complex auth logic with multiple token types and error paths
func (m *AuthMiddleware) Authenticate() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Extract token from Authorization header or query parameter (for WebSocket)
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			// Fallback: check query parameter for WebSocket connections
			if token := c.Query("token"); token != "" {
				authHeader = "Bearer " + token
			}
		}
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "MISSING_TOKEN",
					"message": "Authorization header is required",
				},
			})
			return
		}

		// Check Bearer prefix
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "INVALID_TOKEN_FORMAT",
					"message": "Authorization header must be in format: Bearer <token>",
				},
			})
			return
		}

		tokenString := parts[1]
		if tokenString == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "MISSING_TOKEN",
					"message": "Token is required",
				},
			})
			return
		}

		// Validate token
		claims, err := m.jwtService.ValidateAccessToken(tokenString)
		if err != nil {
			code := "INVALID_TOKEN"
			message := "Invalid or expired token"

			if errors.Is(err, security.ErrTokenExpired) {
				code = "TOKEN_EXPIRED"
				message = "Token has expired"
			}

			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    code,
					"message": message,
				},
			})
			return
		}

		// Get user from database
		user, err := m.userRepo.GetByID(c.Request.Context(), claims.UserID)
		if err != nil {
			m.logger.Warn("user not found for valid token",
				zap.String("userId", claims.UserID.String()),
				zap.Error(err),
			)
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "USER_NOT_FOUND",
					"message": "User not found",
				},
			})
			return
		}

		// Check if user is active
		if !user.IsActive {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCOUNT_INACTIVE",
					"message": "Account is not active",
				},
			})
			return
		}

		// Check if account is locked
		if user.IsLocked() {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCOUNT_LOCKED",
					"message": "Account is temporarily locked",
				},
			})
			return
		}

		// Store user and claims in context
		c.Set("user", user)
		c.Set("claims", claims)
		c.Set("user_id", claims.UserID)
		c.Set("role", claims.Role)
		if claims.RestaurantID != nil {
			c.Set("restaurant_id", *claims.RestaurantID)
		}

		// Also set in request context for use in services
		ctx := context.WithValue(c.Request.Context(), ContextKeyUser, user)
		ctx = context.WithValue(ctx, ContextKeyClaims, claims)
		c.Request = c.Request.WithContext(ctx)

		c.Next()
	}
}

// OptionalAuth attempts to authenticate but doesn't require it.
func (m *AuthMiddleware) OptionalAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.Next()
			return
		}

		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			c.Next()
			return
		}

		tokenString := parts[1]
		if tokenString == "" {
			c.Next()
			return
		}

		claims, err := m.jwtService.ValidateAccessToken(tokenString)
		if err != nil {
			// Token is invalid but not required, continue without user
			c.Next()
			return
		}

		user, err := m.userRepo.GetByID(c.Request.Context(), claims.UserID)
		if err != nil {
			c.Next()
			return
		}

		if user.IsActive && !user.IsLocked() {
			c.Set("user", user)
			c.Set("claims", claims)
			c.Set("user_id", claims.UserID)
			c.Set("role", claims.Role)
			if claims.RestaurantID != nil {
				c.Set("restaurant_id", *claims.RestaurantID)
			}

			ctx := context.WithValue(c.Request.Context(), ContextKeyUser, user)
			ctx = context.WithValue(ctx, ContextKeyClaims, claims)
			c.Request = c.Request.WithContext(ctx)
		}

		c.Next()
	}
}

// RequireRole returns middleware that checks if the user has one of the allowed roles.
func RequireRole(allowedRoles ...domain.UserRole) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleValue, exists := c.Get("role")
		if !exists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		role := domain.UserRole(roleValue.(string))

		// Check if role is allowed
		allowed := false
		for _, allowedRole := range allowedRoles {
			if role == allowedRole {
				allowed = true
				break
			}
		}

		// Super admin can access everything
		if role == domain.RoleSuperAdmin {
			allowed = true
		}

		if !allowed {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "FORBIDDEN",
					"message": "You don't have permission to access this resource",
				},
			})
			return
		}

		c.Next()
	}
}

// RequireSuperAdmin is a convenience middleware for super admin only routes.
func RequireSuperAdmin() gin.HandlerFunc {
	return RequireRole(domain.RoleSuperAdmin)
}

// RequireOwnerOrAbove is a convenience middleware for owner and above.
func RequireOwnerOrAbove() gin.HandlerFunc {
	return RequireRole(domain.RoleSuperAdmin, domain.RoleOwner)
}

// RequireManagerOrAbove is a convenience middleware for manager and above.
func RequireManagerOrAbove() gin.HandlerFunc {
	return RequireRole(domain.RoleSuperAdmin, domain.RoleOwner, domain.RoleManager)
}

// RequireStaffOrAbove is a convenience middleware for staff and above.
func RequireStaffOrAbove() gin.HandlerFunc {
	return RequireRole(domain.RoleSuperAdmin, domain.RoleOwner, domain.RoleManager, domain.RoleStaff)
}

// TenantIsolation ensures users can only access their own restaurant's data.
func TenantIsolation() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Get user's role and restaurant
		roleValue, roleExists := c.Get("role")
		if !roleExists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		role := domain.UserRole(roleValue.(string))

		// Super admin can access all restaurants
		if role == domain.RoleSuperAdmin {
			c.Next()
			return
		}

		// Get restaurant_id from URL parameter if present
		restaurantIDParam := c.Param("restaurantId")
		if restaurantIDParam == "" {
			restaurantIDParam = c.Param("restaurant_id")
		}

		if restaurantIDParam != "" {
			requestedRestaurantID, err := uuid.Parse(restaurantIDParam)
			if err != nil {
				c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{
					"error": gin.H{
						"code":    "INVALID_RESTAURANT_ID",
						"message": "Invalid restaurant ID format",
					},
				})
				return
			}

			// Get user's restaurant
			userRestaurantID, exists := c.Get("restaurant_id")
			if !exists {
				// User has no restaurant assigned but is trying to access one
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "FORBIDDEN",
						"message": "You don't have access to this restaurant",
					},
				})
				return
			}

			// Check if user has access to requested restaurant
			if userRestaurantID.(uuid.UUID) != requestedRestaurantID {
				// For owners, check if they own this restaurant
				// This would require a more complex check against user_restaurants table
				// For now, we restrict to single restaurant
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": gin.H{
						"code":    "FORBIDDEN",
						"message": "You don't have access to this restaurant",
					},
				})
				return
			}
		}

		c.Next()
	}
}

// RequireEmailVerified ensures the user has verified their email.
func RequireEmailVerified() gin.HandlerFunc {
	return func(c *gin.Context) {
		userValue, exists := c.Get("user")
		if !exists {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		user, ok := userValue.(*domain.User)
		if !ok {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
				"error": gin.H{"code": "INTERNAL", "message": "Internal server error"},
			})
			return
		}
		if !user.IsEmailVerified {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "EMAIL_NOT_VERIFIED",
					"message": "Please verify your email address to access this resource",
				},
			})
			return
		}

		c.Next()
	}
}

// ============================================================================
// Context helpers
// ============================================================================

// GetUserFromContext retrieves the user from the Gin context.
func GetUserFromContext(c *gin.Context) (*domain.User, bool) {
	userValue, exists := c.Get("user")
	if !exists {
		return nil, false
	}
	user, ok := userValue.(*domain.User)
	return user, ok
}

// GetClaimsFromContext retrieves the JWT claims from the Gin context.
func GetClaimsFromContext(c *gin.Context) (*security.JWTClaims, bool) {
	claimsValue, exists := c.Get("claims")
	if !exists {
		return nil, false
	}
	claims, ok := claimsValue.(*security.JWTClaims)
	return claims, ok
}

// GetUserIDFromContext retrieves the user ID from the Gin context.
func GetUserIDFromContext(c *gin.Context) (uuid.UUID, bool) {
	userIDValue, exists := c.Get("user_id")
	if !exists {
		return uuid.Nil, false
	}
	userID, ok := userIDValue.(uuid.UUID)
	return userID, ok
}

// GetRestaurantIDFromContext retrieves the restaurant ID from the Gin context.
func GetRestaurantIDFromContext(c *gin.Context) (uuid.UUID, bool) {
	restaurantIDValue, exists := c.Get("restaurant_id")
	if !exists {
		return uuid.Nil, false
	}
	restaurantID, ok := restaurantIDValue.(uuid.UUID)
	return restaurantID, ok
}

// GetRoleFromContext retrieves the user role from the Gin context.
func GetRoleFromContext(c *gin.Context) (domain.UserRole, bool) {
	roleValue, exists := c.Get("role")
	if !exists {
		return "", false
	}
	role, ok := roleValue.(string)
	return domain.UserRole(role), ok
}

// GetClientIP gets the client's real IP address.
func GetClientIP(c *gin.Context) string {
	// Check X-Forwarded-For header (when behind proxy)
	if xff := c.GetHeader("X-Forwarded-For"); xff != "" {
		ips := strings.Split(xff, ",")
		if len(ips) > 0 {
			return strings.TrimSpace(ips[0])
		}
	}

	// Check X-Real-IP header
	if xrip := c.GetHeader("X-Real-IP"); xrip != "" {
		return xrip
	}

	// Fall back to RemoteAddr
	return c.ClientIP()
}

// GetUserAgent gets the client's user agent.
func GetUserAgent(c *gin.Context) string {
	return c.GetHeader("User-Agent")
}
