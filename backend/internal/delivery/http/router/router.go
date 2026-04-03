// Package router sets up the HTTP routes for the application.
package router

import (
	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/coffee-shop-erp/backend/internal/delivery/http/handler"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-gonic/gin"
	"go.uber.org/zap"
)

// routerOptions holds optional configuration for the router.
type routerOptions struct {
	jwtService *security.JWTService
}

// Option is a functional option for configuring the router.
type Option func(*routerOptions)

// WithJWTService sets the JWT service for admin routes.
func WithJWTService(jwtService *security.JWTService) Option {
	return func(o *routerOptions) {
		o.jwtService = jwtService
	}
}

// New creates and configures a new Gin router with all routes.
func New(cfg *config.Config, h *handler.Handlers, mw *middleware.Middleware, _ *zap.Logger, opts ...Option) *gin.Engine {
	var options routerOptions
	for _, opt := range opts {
		opt(&options)
	}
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

	// Serve uploaded files
	r.Static("/uploads", cfg.Upload.Dir)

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
			public.POST("/auth/signup", h.Auth.SignUp)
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
			public.POST("/orders/:id/request-bill", h.Order.RequestBill)
			public.GET("/orders/:id/bill-status", h.Order.GetBillStatus)

			// Public claims (customers can submit)
			public.POST("/claims", h.Claim.Create)

			// Public table operations (for customers)
			public.POST("/public/tables/:id/claim", h.Table.ClaimTable)
			public.GET("/public/tables/:id/session", h.Table.GetTableSession)
			public.POST("/public/tables/:id/request-waiter", h.Table.RequestWaiter)
			public.GET("/public/tables/:id/waiter-request", h.Table.GetWaiterRequestStatus)
			public.DELETE("/public/tables/:id/waiter-request", h.Table.CancelWaiterRequest)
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
				restaurants.GET("/:id/sales/popular-items", h.Restaurant.GetPopularItems)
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

				// Waiter requests
				restaurants.GET("/:id/waiter-requests", h.Table.ListWaiterRequests)
			}

			// Waiter request management (staff)
			waiterRequests := protected.Group("/waiter-requests")
			waiterRequests.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff))
			{
				waiterRequests.PATCH("/:id/acknowledge", h.Table.AcknowledgeWaiterRequest)
				waiterRequests.PATCH("/:id/complete", h.Table.CompleteWaiterRequest)
			}

			// File uploads
			uploads := protected.Group("/uploads")
			uploads.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))
			{
				uploads.POST("/images", h.Upload.UploadImage)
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

				// Recipe/Ingredient linking (can-make calculations)
				menu.GET("/can-make", h.Recipe.GetCanMakeAll)
				menu.POST("/availability/update", h.Recipe.UpdateAllAvailability)

				// Menu item recipe management
				menu.POST("/items/:id/recipe", h.Recipe.AssignRecipe)
				menu.GET("/items/:id/recipe", h.Recipe.GetRecipe)
				menu.POST("/items/:id/recipe/ingredients", h.Recipe.AddRecipeIngredient)
				menu.PUT("/items/:id/recipe/ingredients/:ingredientId", h.Recipe.UpdateRecipeIngredient)
				menu.DELETE("/items/:id/recipe/ingredients/:ingredientId", h.Recipe.RemoveRecipeIngredient)
				menu.GET("/items/:id/can-make", h.Recipe.GetCanMake)

				// Menu option ingredient adjustments
				menu.POST("/options/:id/ingredients", h.Recipe.AssignOptionIngredients)
				menu.GET("/options/:id/ingredients", h.Recipe.GetOptionIngredients)
			}

			// Order management
			orders := protected.Group("/orders")
			orders.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff, domain.RoleKitchen))
			{
				orders.GET("", h.Order.List)
				orders.GET("/active", h.Order.GetActive)
				orders.GET("/pending-bill-requests", h.Order.GetPendingBillRequests)
				orders.GET("/pending-cleaning", h.Order.GetPendingCleaningTables)
				orders.GET("/:id", h.Order.Get)
				orders.PUT("/:id", h.Order.Update)
				orders.PATCH("/:id/status", h.Order.UpdateStatus)
				orders.PATCH("/:id/payment", h.Order.UpdatePayment)
				orders.POST("/:id/process-payment", h.Order.ProcessPayment)
				orders.DELETE("/:id", h.Order.Cancel)
				// POST cancel is registered outside this group (OptionalAuth) to allow customer cancellations
				orders.PATCH("/:id/items/:itemId/status", h.Order.UpdateItemStatus)
				orders.POST("/:id/acknowledge-bill", h.Order.AcknowledgeBillRequest)

				// Stock check/deduction for orders (recipe integration)
				orders.POST("/check-stock", h.Recipe.CheckOrderFulfillment)
				orders.POST("/deduct-stock", h.Recipe.DeductStockForOrder)
			}

			// Table management
			tables := protected.Group("/tables")
			tables.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff))
			{
				tables.GET("", h.Table.List)
				tables.GET("/stats", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.GetStats)
				tables.POST("", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.Create)
				tables.GET("/:id", h.Table.Get)
				tables.PUT("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.Update)
				tables.DELETE("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.Delete)
				tables.PATCH("/:id/status", h.Table.UpdateStatus)
				tables.POST("/:id/occupy", h.Table.OccupyTable)
				tables.POST("/:id/release", h.Table.ReleaseTable)
				tables.POST("/:id/mark-clean", h.Table.MarkAsClean)
				tables.POST("/:id/mark-cleaning", h.Table.MarkForCleaning)
				tables.POST("/:id/session", h.Table.StartSession)
				tables.DELETE("/:id/session", h.Table.EndSession)
				tables.GET("/:id/sessions", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.GetSessions)
				tables.GET("/:id/qrcode", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Table.DownloadQRCode)
			}

			// Notification management
			notifications := protected.Group("/notifications")
			notifications.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff, domain.RoleKitchen))
			{
				notifications.GET("", h.Notification.List)
				notifications.GET("/unread-count", h.Notification.GetUnreadCount)
				notifications.PATCH("/:id/read", h.Notification.MarkRead)
				notifications.POST("/mark-all-read", h.Notification.MarkAllRead)
				notifications.DELETE("/:id", h.Notification.Delete)
			}

			// Claims management
			claims := protected.Group("/claims")
			claims.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff))
			{
				claims.GET("", h.Claim.List)
				claims.GET("/stats", h.Claim.GetStats)
				claims.GET("/:id", h.Claim.Get)
				claims.PATCH("/:id/status", h.Claim.UpdateStatus)
				claims.POST("/:id/assign", h.Claim.Assign)
				claims.POST("/:id/resolve", h.Claim.Resolve)
				claims.POST("/:id/responses", h.Claim.AddResponse)
				claims.DELETE("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Claim.Delete)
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

		// Order cancel — available to both customers (no auth) and staff (with auth).
		// OptionalAuth populates user context when a token is present; the handler
		// checks the role to decide whether staffOverride applies.
		v1.POST("/orders/:id/cancel", mw.OptionalAuth(), h.Order.Cancel)

		// Analytics routes (owner/manager only)
		analytics := v1.Group("/analytics")
		analytics.Use(mw.Auth())
		analytics.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager))
		{
			analytics.GET("/dashboard", h.Analytics.GetDashboardAnalytics)
			analytics.GET("/export/orders", h.Analytics.ExportOrders)
		}

		// Kitchen display routes
		kitchen := v1.Group("/kitchen")
		kitchen.Use(mw.Auth())
		kitchen.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleKitchen))
		{
			// Orders
			kitchen.GET("/orders", h.Kitchen.GetKitchenOrders)
			kitchen.PATCH("/orders/:id/items/:itemId/status", h.Order.UpdateItemStatus)
			kitchen.POST("/orders/:id/items/:itemId/start", h.Kitchen.StartPreparing)
			kitchen.POST("/orders/:id/items/:itemId/ready", h.Kitchen.MarkItemReady)
			kitchen.POST("/orders/:id/items/:itemId/served", h.Kitchen.MarkItemServed)
			kitchen.POST("/orders/:id/complete", h.Kitchen.CompleteOrder)

			// Stations
			kitchen.GET("/stations", h.Kitchen.ListStations)
			kitchen.POST("/stations", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Kitchen.CreateStation)
			kitchen.PUT("/stations/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Kitchen.UpdateStation)
			kitchen.DELETE("/stations/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Kitchen.DeleteStation)
		}

		// Inventory management routes
		inventory := v1.Group("/inventory")
		inventory.Use(mw.Auth())
		{
			// Dashboard (read access for all authenticated staff)
			inventory.GET("/dashboard", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.InventoryDashboard.Get)

			// Ingredient routes
			ingredients := inventory.Group("/ingredients")
			{
				// Read access for staff
				ingredients.GET("", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.Ingredient.List)
				ingredients.GET("/alerts", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.Ingredient.GetAlerts)
				ingredients.GET("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.Ingredient.Get)

				// Write access for owner/manager only
				ingredients.POST("", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Ingredient.Create)
				ingredients.PUT("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Ingredient.Update)
				ingredients.DELETE("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Ingredient.Delete)
				ingredients.POST("/:id/add-stock", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Ingredient.AddStock)
				ingredients.POST("/:id/reduce-stock", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Ingredient.ReduceStock)
			}

			// Supply routes
			supplies := inventory.Group("/supplies")
			{
				// Read access for staff
				supplies.GET("", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.Supply.List)
				supplies.GET("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff), h.Supply.Get)

				// Write access for owner/manager only
				supplies.POST("", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Supply.Create)
				supplies.PUT("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Supply.Update)
				supplies.DELETE("/:id", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Supply.Delete)
				supplies.POST("/:id/add-boxes", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Supply.AddBoxes)
				supplies.POST("/:id/use-box", mw.RequireRole(domain.RoleOwner, domain.RoleManager), h.Supply.UseBox)
			}

			// Stock movement routes
			movements := inventory.Group("/movements")
			movements.Use(mw.RequireRole(domain.RoleOwner, domain.RoleManager, domain.RoleStaff))
			{
				movements.GET("", h.StockMovement.List)
				movements.GET("/item/:itemType/:itemId", h.StockMovement.GetByItem)
			}
		}
	}

	// WebSocket endpoint
	r.GET("/ws", mw.Auth(), h.WebSocket.HandleConnection)

	// Admin API routes
	if h.Admin != nil && options.jwtService != nil {
		admin := r.Group("/admin/api/v1")
		admin.Use(mw.RateLimit())
		{
			// Public admin routes (login)
			admin.POST("/auth/login", h.Admin.Login)

			// Protected admin routes
			protected := admin.Group("")
			protected.Use(middleware.AdminAuth(options.jwtService))
			{
				// Dashboard
				protected.GET("/dashboard/stats", h.Admin.GetDashboardStats)

				// Restaurant management
				restaurants := protected.Group("/restaurants")
				{
					restaurants.GET("", h.Admin.ListRestaurants)
					restaurants.POST("", h.Admin.CreateRestaurant)
					restaurants.GET("/:id", h.Admin.GetRestaurant)
					restaurants.PUT("/:id", h.Admin.UpdateRestaurant)
					restaurants.POST("/:id/suspend", h.Admin.SuspendRestaurant)
					restaurants.POST("/:id/activate", h.Admin.ActivateRestaurant)
					restaurants.DELETE("/:id", h.Admin.DeleteRestaurant)

					// Subscription management
					restaurants.PUT("/:id/subscription", h.Admin.UpdateSubscription)

					// Staff management
					restaurants.GET("/:id/staff", h.Admin.ListStaff)
					restaurants.POST("/:id/staff", h.Admin.AddStaff)
					restaurants.DELETE("/:id/staff/:userId", h.Admin.RemoveStaff)
					restaurants.PATCH("/:id/staff/:userId/role", h.Admin.ChangeStaffRole)

					// Impersonation
					restaurants.POST("/:id/impersonate", h.Admin.CreateImpersonationToken)

					// Access scheduling
					restaurants.PUT("/:id/access-schedule", h.Admin.SetAccessSchedule)
					restaurants.GET("/:id/access-status", h.Admin.GetAccessStatus)
				}

				// Use impersonation token
				protected.POST("/impersonate/:token", h.Admin.UseImpersonationToken)

				// Subscription plans
				protected.GET("/subscription-plans", h.Admin.GetSubscriptionPlans)

				// Audit logs
				protected.GET("/audit-logs", h.Admin.GetAuditLogs)

				// User management
				users := protected.Group("/users")
				{
					users.GET("", h.Admin.ListUsers)
					users.POST("", h.Admin.CreateUser)
					users.GET("/:id", h.Admin.GetUser)
					users.PUT("/:id", h.Admin.UpdateUser)
					users.DELETE("/:id", h.Admin.DeleteUser)
					users.PUT("/:id/restaurants", h.Admin.AssignUserRestaurants)
				}
			}
		}
	}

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
