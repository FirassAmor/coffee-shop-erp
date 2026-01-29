// Package router sets up the HTTP routes for the application.
package router

import (
	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/coffee-shop-erp/backend/internal/delivery/http/handler"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// New creates and configures a new Gin router with all routes.
func New(cfg *config.Config, h *handler.Handlers, mw *middleware.Middleware, log *zap.Logger) *gin.Engine {
	// Set Gin mode based on environment
	if cfg.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()

	// Global middleware
	r.Use(mw.Recovery())
	r.Use(mw.RequestID())
	r.Use(mw.Logger())
	r.Use(mw.CORS())
	r.Use(mw.SecurityHeaders())
	r.Use(mw.ErrorHandler())

	// Health check - no auth required
	r.GET("/health", h.Health.Check)
	r.GET("/health/ready", h.Health.Ready)
	r.GET("/health/live", h.Health.Live)

	// API v1 routes
	v1 := r.Group("/api/v1")
	{
		// Apply rate limiting to API routes
		v1.Use(mw.RateLimit())

		// Public routes (no authentication required)
		public := v1.Group("")
		{
			// Authentication
			public.POST("/auth/register", h.Auth.Register)
			public.POST("/auth/login", h.Auth.Login)
			public.POST("/auth/refresh", h.Auth.RefreshToken)
			public.POST("/auth/forgot-password", h.Auth.ForgotPassword)
			public.POST("/auth/reset-password", h.Auth.ResetPassword)

			// Public menu access (for QR code scanning)
			public.GET("/public/restaurants/:slug/menu", h.Menu.GetPublicMenu)
			public.GET("/tables/qr/:code", h.Table.GetByQRCode)

			// Public order creation (for customers)
			public.POST("/orders", mw.OptionalAuth(), h.Order.Create)
			public.GET("/orders/:id/status", h.Order.GetStatus)
		}

		// Protected routes (authentication required)
		protected := v1.Group("")
		protected.Use(mw.Auth())
		{
			// User profile
			protected.GET("/auth/me", h.Auth.Me)
			protected.PUT("/auth/me", h.Auth.UpdateProfile)
			protected.POST("/auth/logout", h.Auth.Logout)
			protected.PUT("/auth/password", h.Auth.ChangePassword)

			// Restaurants (owner/manager only)
			restaurants := protected.Group("/restaurants")
			restaurants.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))
			{
				restaurants.GET("", h.Restaurant.List)
				restaurants.POST("", mw.RequireRole(domain.RoleOwner), h.Restaurant.Create)
				restaurants.GET("/:id", h.Restaurant.Get)
				restaurants.PUT("/:id", h.Restaurant.Update)
				restaurants.DELETE("/:id", mw.RequireRole(domain.RoleOwner), h.Restaurant.Delete)
				restaurants.GET("/:id/stats", h.Restaurant.GetStats)
				restaurants.GET("/:id/qrcodes", h.Table.DownloadAllQRCodes)

				// Restaurant settings
				restaurants.GET("/:id/settings", h.Restaurant.GetSettings)
				restaurants.PATCH("/:id/settings", h.Restaurant.UpdateSettings)

				// Business hours
				restaurants.GET("/:id/business-hours", h.Restaurant.GetBusinessHours)
				restaurants.PUT("/:id/business-hours", h.Restaurant.UpdateBusinessHours)

				// Staff management
				restaurants.GET("/:id/staff", h.Restaurant.GetStaff)
				restaurants.POST("/:id/staff", h.Restaurant.AssignStaff)
				restaurants.DELETE("/:id/staff/:userId", h.Restaurant.RemoveStaff)
			}

			// Menu management
			menu := protected.Group("/menu")
			menu.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))
			{
				// Categories
				menu.GET("/categories", h.Menu.ListCategories)
				menu.POST("/categories", h.Menu.CreateCategory)
				menu.GET("/categories/:id", h.Menu.GetCategory)
				menu.PUT("/categories/:id", h.Menu.UpdateCategory)
				menu.DELETE("/categories/:id", h.Menu.DeleteCategory)
				menu.PUT("/categories/reorder", h.Menu.ReorderCategories)

				// Items
				menu.GET("/items", h.Menu.ListItems)
				menu.POST("/items", h.Menu.CreateItem)
				menu.GET("/items/:id", h.Menu.GetItem)
				menu.PUT("/items/:id", h.Menu.UpdateItem)
				menu.DELETE("/items/:id", h.Menu.DeleteItem)
				menu.PATCH("/items/:id/availability", h.Menu.SetItemAvailability)
			}

			// Order management
			orders := protected.Group("/orders")
			orders.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff, domain.RoleKitchen))
			{
				orders.GET("", h.Order.List)
				orders.GET("/active", h.Order.GetActive)
				orders.GET("/:id", h.Order.Get)
				orders.PUT("/:id", h.Order.Update)
				orders.PATCH("/:id/status", h.Order.UpdateStatus)
				orders.PATCH("/:id/payment", h.Order.UpdatePayment)
				orders.DELETE("/:id", h.Order.Cancel)
				orders.PATCH("/:id/items/:itemId/status", h.Order.UpdateItemStatus)
			}

			// Table management
			tables := protected.Group("/tables")
			tables.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff))
			{
				tables.GET("", h.Table.List)
				tables.POST("", h.Table.Create)
				tables.GET("/:id", h.Table.Get)
				tables.PUT("/:id", h.Table.Update)
				tables.DELETE("/:id", h.Table.Delete)
				tables.PATCH("/:id/status", h.Table.UpdateStatus)
				tables.POST("/:id/session", h.Table.StartSession)
				tables.DELETE("/:id/session", h.Table.EndSession)
				tables.GET("/:id/qrcode", h.Table.DownloadQRCode)
			}

			// User management (owner only)
			users := protected.Group("/users")
			users.Use(mw.RequireRole(domain.RoleOwner))
			{
				users.GET("", h.User.List)
				users.POST("", h.User.Create)
				users.GET("/:id", h.User.Get)
				users.PUT("/:id", h.User.Update)
				users.DELETE("/:id", h.User.Delete)
			}
		}

		// Kitchen display routes
		kitchen := v1.Group("/kitchen")
		kitchen.Use(mw.Auth())
		kitchen.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleKitchen))
		{
			kitchen.GET("/orders", h.Order.GetKitchenOrders)
			kitchen.PATCH("/orders/:id/items/:itemId/status", h.Order.UpdateItemStatus)
		}
	}

	// WebSocket endpoint
	r.GET("/ws", mw.Auth(), h.WebSocket.HandleConnection)

	// 404 handler
	r.NoRoute(func(c *gin.Context) {
		c.JSON(404, gin.H{
			"error": gin.H{
				"code":    "NOT_FOUND",
				"message": "resource not found",
			},
		})
	})

	return r
}
