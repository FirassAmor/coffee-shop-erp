// Package middleware provides HTTP middleware for the Gin framework.
package middleware

import (
	"net/http"
	"strings"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// TenantMiddleware provides multi-tenant isolation.
type TenantMiddleware struct {
	restaurantRepo domain.RestaurantRepository
	logger         *zap.Logger
}

// NewTenantMiddleware creates a new TenantMiddleware.
func NewTenantMiddleware(restaurantRepo domain.RestaurantRepository, logger *zap.Logger) *TenantMiddleware {
	return &TenantMiddleware{
		restaurantRepo: restaurantRepo,
		logger:         logger,
	}
}

// RequireRestaurantAccess ensures the user has access to the restaurant.
func (m *TenantMiddleware) RequireRestaurantAccess() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, ok := GetUserFromContext(c)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		// Super admin can access all restaurants
		if user.Role == domain.RoleSuperAdmin {
			c.Next()
			return
		}

		// Extract restaurant ID from URL, query, or body
		restaurantID := m.extractRestaurantID(c, user)
		if restaurantID == uuid.Nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{
				"error": gin.H{
					"code":    "MISSING_RESTAURANT",
					"message": "Restaurant ID is required",
				},
			})
			return
		}

		// Check access
		canAccess, err := m.checkAccess(c, user, restaurantID)
		if err != nil {
			m.logger.Error("failed to check restaurant access",
				zap.Error(err),
				zap.String("userId", user.ID.String()),
				zap.String("restaurantId", restaurantID.String()),
			)
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
				"error": gin.H{
					"code":    "INTERNAL_ERROR",
					"message": "Failed to verify access",
				},
			})
			return
		}

		if !canAccess {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCESS_DENIED",
					"message": "You don't have access to this restaurant",
				},
			})
			return
		}

		// Set restaurant ID in context for use in handlers
		c.Set("restaurant_id", restaurantID)
		c.Next()
	}
}

// OptionalRestaurantContext sets restaurant context if available but doesn't require it.
func (m *TenantMiddleware) OptionalRestaurantContext() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, ok := GetUserFromContext(c)
		if !ok {
			c.Next()
			return
		}

		restaurantID := m.extractRestaurantID(c, user)
		if restaurantID != uuid.Nil {
			// Verify access
			canAccess, checkErr := m.checkAccess(c, user, restaurantID)
			if checkErr != nil {
				m.logger.Warn("access check error", zap.Error(checkErr))
			}
			if canAccess {
				c.Set("restaurant_id", restaurantID)
			}
		}

		c.Next()
	}
}

// RequireOwnerAccess ensures the user is the owner or super admin.
func (m *TenantMiddleware) RequireOwnerAccess() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, ok := GetUserFromContext(c)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		// Super admin can access all
		if user.Role == domain.RoleSuperAdmin {
			c.Next()
			return
		}

		restaurantID := m.extractRestaurantID(c, user)
		if restaurantID == uuid.Nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{
				"error": gin.H{
					"code":    "MISSING_RESTAURANT",
					"message": "Restaurant ID is required",
				},
			})
			return
		}

		// Check if user is the owner
		restaurant, err := m.restaurantRepo.GetByID(c.Request.Context(), restaurantID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusNotFound, gin.H{
				"error": gin.H{
					"code":    "NOT_FOUND",
					"message": "Restaurant not found",
				},
			})
			return
		}

		if restaurant.OwnerID == nil || *restaurant.OwnerID != user.ID {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCESS_DENIED",
					"message": "Only the restaurant owner can perform this action",
				},
			})
			return
		}

		c.Set("restaurant_id", restaurantID)
		c.Set("restaurant", restaurant)
		c.Next()
	}
}

// RequireManagerAccess ensures the user is at least a manager.
func (m *TenantMiddleware) RequireManagerAccess() gin.HandlerFunc {
	return func(c *gin.Context) {
		user, ok := GetUserFromContext(c)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": gin.H{
					"code":    "UNAUTHORIZED",
					"message": "Authentication required",
				},
			})
			return
		}

		// Super admin can access all
		if user.Role == domain.RoleSuperAdmin {
			c.Next()
			return
		}

		restaurantID := m.extractRestaurantID(c, user)
		if restaurantID == uuid.Nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{
				"error": gin.H{
					"code":    "MISSING_RESTAURANT",
					"message": "Restaurant ID is required",
				},
			})
			return
		}

		// Check if user is owner
		restaurant, err := m.restaurantRepo.GetByID(c.Request.Context(), restaurantID)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusNotFound, gin.H{
				"error": gin.H{
					"code":    "NOT_FOUND",
					"message": "Restaurant not found",
				},
			})
			return
		}

		if restaurant.OwnerID != nil && *restaurant.OwnerID == user.ID {
			c.Set("restaurant_id", restaurantID)
			c.Set("restaurant", restaurant)
			c.Next()
			return
		}

		// Check if user is a manager
		staff, err := m.restaurantRepo.GetStaffByUserID(c.Request.Context(), restaurantID, user.ID)
		if err != nil || staff == nil {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCESS_DENIED",
					"message": "You don't have manager access to this restaurant",
				},
			})
			return
		}

		if staff.Role != domain.StaffRoleManager {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"code":    "ACCESS_DENIED",
					"message": "Manager role required for this action",
				},
			})
			return
		}

		c.Set("restaurant_id", restaurantID)
		c.Set("restaurant", restaurant)
		c.Set("staff", staff)
		c.Next()
	}
}

// extractRestaurantID extracts the restaurant ID from various sources.
func (m *TenantMiddleware) extractRestaurantID(c *gin.Context, user *domain.User) uuid.UUID {
	// 1. Check URL parameter
	if id := c.Param("restaurantId"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID
		}
	}
	if id := c.Param("id"); id != "" {
		// Only use if the route is for restaurants
		if strings.Contains(c.FullPath(), "/restaurants/") {
			if restaurantID, err := uuid.Parse(id); err == nil {
				return restaurantID
			}
		}
	}

	// 2. Check query parameter
	if id := c.Query("restaurantId"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID
		}
	}

	// 3. Check header
	if id := c.GetHeader("X-Restaurant-ID"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID
		}
	}

	// 4. Check user's assigned restaurant
	if user.RestaurantID != nil {
		return *user.RestaurantID
	}

	// 5. Check context (may have been set earlier)
	if id, exists := c.Get("restaurant_id"); exists {
		if restaurantID, ok := id.(uuid.UUID); ok {
			return restaurantID
		}
	}

	return uuid.Nil
}

// checkAccess checks if a user can access a restaurant.
func (m *TenantMiddleware) checkAccess(c *gin.Context, user *domain.User, restaurantID uuid.UUID) (bool, error) {
	// Super admin can access all
	if user.Role == domain.RoleSuperAdmin {
		return true, nil
	}

	// Check if user owns the restaurant
	restaurant, err := m.restaurantRepo.GetByID(c.Request.Context(), restaurantID)
	if err != nil {
		return false, nil //nolint:nilerr // intentional: access denied on error, don't expose error details
	}

	if restaurant.OwnerID != nil && *restaurant.OwnerID == user.ID {
		return true, nil
	}

	// Check if user is staff
	return m.restaurantRepo.CanUserAccessRestaurant(c.Request.Context(), user.ID, restaurantID)
}

// GetRestaurantFromContext gets the restaurant from context.
func GetRestaurantFromContext(c *gin.Context) (*domain.Restaurant, bool) {
	restaurant, exists := c.Get("restaurant")
	if !exists {
		return nil, false
	}
	r, ok := restaurant.(*domain.Restaurant)
	return r, ok
}

// GetStaffFromContext gets the staff from context.
func GetStaffFromContext(c *gin.Context) (*domain.RestaurantStaff, bool) {
	staff, exists := c.Get("staff")
	if !exists {
		return nil, false
	}
	s, ok := staff.(*domain.RestaurantStaff)
	return s, ok
}

// MustGetRestaurantID panics if restaurant ID is not set (use after RequireRestaurantAccess).
func MustGetRestaurantID(c *gin.Context) uuid.UUID {
	id, exists := GetRestaurantIDFromContext(c)
	if !exists {
		panic("restaurant_id not found in context")
	}
	return id
}
