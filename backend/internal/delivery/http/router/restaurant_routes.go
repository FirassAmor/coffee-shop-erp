// Package router provides HTTP routing configuration.
package router

import (
	"github.com/coffee-shop-erp/backend/internal/delivery/http/handler"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/gin-gonic/gin"
)

// RegisterRestaurantRoutes registers all restaurant routes.
func RegisterRestaurantRoutes(
	router *gin.Engine,
	restaurantHandler *handler.RestaurantHandler,
	authMiddleware *middleware.AuthMiddleware,
	tenantMiddleware *middleware.TenantMiddleware,
) {
	// Public routes
	public := router.Group("/api/v1/public")
	{
		public.GET("/restaurants/:slug", restaurantHandler.GetBySlug)
	}

	// Protected routes - require authentication
	api := router.Group("/api/v1")
	api.Use(authMiddleware.Authenticate())
	{
		// User's own restaurants
		api.GET("/me/restaurants", restaurantHandler.GetMyRestaurants)

		// Restaurant management - SUPER_ADMIN only for create/delete
		restaurants := api.Group("/restaurants")
		{
			// List - filtered by role
			restaurants.GET("", restaurantHandler.List)

			// Create - SUPER_ADMIN only
			restaurants.POST("", middleware.RequireRole(domain.RoleSuperAdmin), restaurantHandler.Create)

			// Single restaurant routes
			restaurant := restaurants.Group("/:id")
			restaurant.Use(tenantMiddleware.RequireRestaurantAccess())
			{
				// View - owner, manager, staff
				restaurant.GET("", restaurantHandler.GetByID)

				// Update - owner only
				restaurant.PUT("", tenantMiddleware.RequireOwnerAccess(), restaurantHandler.Update)

				// Delete - SUPER_ADMIN only
				restaurant.DELETE("", middleware.RequireRole(domain.RoleSuperAdmin), restaurantHandler.Delete)

				// Settings - owner, manager
				restaurant.GET("/settings", restaurantHandler.GetSettings)
				restaurant.PATCH("/settings", tenantMiddleware.RequireManagerAccess(), restaurantHandler.UpdateSettings)

				// Business hours - owner, manager
				restaurant.GET("/business-hours", restaurantHandler.GetBusinessHours)
				restaurant.PUT("/business-hours", tenantMiddleware.RequireManagerAccess(), restaurantHandler.UpdateBusinessHours)

				// Staff management - owner, manager
				restaurant.GET("/staff", tenantMiddleware.RequireManagerAccess(), restaurantHandler.GetStaff)
				restaurant.POST("/staff", tenantMiddleware.RequireManagerAccess(), restaurantHandler.AssignStaff)
				restaurant.DELETE("/staff/:userId", tenantMiddleware.RequireManagerAccess(), restaurantHandler.RemoveStaff)
			}
		}
	}
}
