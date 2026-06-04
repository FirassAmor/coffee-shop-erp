// Package main is the entry point for the Coffee Shop ERP API server.
// It initializes all dependencies, sets up the HTTP server, and handles graceful shutdown.
package main

import (
	"context"
	"fmt"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/coffee-shop-erp/backend/internal/delivery/http/handler"
	"github.com/coffee-shop-erp/backend/internal/delivery/http/router"
	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/repository/postgres"
	"github.com/coffee-shop-erp/backend/internal/repository/redis"
	"github.com/coffee-shop-erp/backend/internal/service/qrcode"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/logger"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"golang.org/x/crypto/bcrypt"
	"go.uber.org/zap"
)

// Build information (set via ldflags during build)
var (
	Version   = "dev"
	BuildTime = "unknown"
	GitCommit = "unknown"
)

func main() {
	// Initialize logger first
	log, err := logger.New(os.Getenv("LOG_LEVEL"), os.Getenv("LOG_FORMAT"))
	if err != nil {
		fmt.Fprintf(os.Stderr, "failed to initialize logger: %v\n", err)
		os.Exit(1)
	}
	defer func() {
		_ = log.Sync() //nolint:errcheck
	}()

	// Log startup information
	log.Info("starting Coffee Shop ERP API",
		zap.String("version", Version),
		zap.String("build_time", BuildTime),
		zap.String("git_commit", GitCommit),
	)

	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatal("failed to load configuration", zap.Error(err)) //nolint:gocritic // log.Fatal before deferred logger sync is acceptable at startup failure
	}

	log.Info("configuration loaded",
		zap.String("environment", cfg.App.Env),
		zap.Int("port", cfg.App.Port),
	)

	// Initialize database connection
	db, err := postgres.NewConnection(&cfg.Database)
	if err != nil {
		log.Fatal("failed to connect to database", zap.Error(err))
	}
	defer func() {
		if closeErr := db.Close(); closeErr != nil {
			log.Error("error closing database connection", zap.Error(closeErr))
		}
	}()
	log.Info("database connection established")

	bootstrapCtx, bootstrapCancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer bootstrapCancel()
	if err := ensureDefaultSuperAdmin(bootstrapCtx, db, log); err != nil {
		log.Warn("failed to ensure default super admin", zap.Error(err))
	}

	// Initialize Redis connection
	redisClient, err := redis.NewClient(cfg.Redis)
	if err != nil {
		log.Fatal("failed to connect to redis", zap.Error(err))
	}
	defer func() {
		if closeErr := redisClient.Close(); closeErr != nil {
			log.Error("error closing redis connection", zap.Error(closeErr))
		}
	}()
	log.Info("redis connection established")

	// Initialize repositories
	userRepo := postgres.NewUserRepository(db)
	restaurantRepo := postgres.NewRestaurantRepository(db)
	menuRepo := postgres.NewMenuRepository(db)
	orderRepo := postgres.NewOrderRepository(db)
	tableRepo := postgres.NewTableRepository(db)

	// Inventory repositories
	ingredientRepo := postgres.NewIngredientRepository(db)
	supplyRepo := postgres.NewSupplyRepository(db)
	stockMovementRepo := postgres.NewStockMovementRepository(db)
	recipeRepo := postgres.NewRecipeRepository(db)

	// Kitchen repository
	kitchenRepo := postgres.NewKitchenRepository(db)

	// Notification repository
	notificationRepo := postgres.NewNotificationRepository(db)

	// Claim repository
	claimRepo := postgres.NewClaimRepository(db)

	// Super admin repositories
	signupRepo := postgres.NewSignupRepository(db)
	subscriptionRepo := postgres.NewSubscriptionRepository(db)
	impersonationRepo := postgres.NewImpersonationRepository(db)
	auditRepo := postgres.NewAuditRepository(db)
	adminRepo := postgres.NewAdminRepository(db)

	// Initialize auth-related repositories
	refreshTokenRepo := postgres.NewRefreshTokenRepository(db)
	loginAttemptRepo := postgres.NewLoginAttemptRepository(db)
	passwordResetRepo := postgres.NewPasswordResetRepository(db)
	emailVerifyRepo := postgres.NewEmailVerificationRepository(db)
	userSessionRepo := postgres.NewUserSessionRepository(db)

	// Initialize cache repository
	cacheRepo := redis.NewCacheRepository(redisClient)

	// Initialize JWT service
	accessTokenExpiry := time.Duration(cfg.JWT.ExpiryHours) * time.Hour
	refreshTokenExpiry := time.Duration(cfg.JWT.RefreshExpiryDays) * 24 * time.Hour
	jwtService, err := security.NewJWTService(cfg.JWT.Secret, accessTokenExpiry, refreshTokenExpiry)
	if err != nil {
		log.Fatal("failed to create JWT service", zap.Error(err))
	}

	// Initialize WebSocket hub
	wsHub := websocket.NewHub(log)
	go wsHub.Run()

	// Initialize QR code generator
	qrGenerator := qrcode.NewGenerator(qrcode.Config{
		BaseURL: cfg.App.FrontendURL,
	})

	// Initialize use cases
	authUseCase := usecase.NewAuthUseCase(
		userRepo,
		refreshTokenRepo,
		loginAttemptRepo,
		passwordResetRepo,
		emailVerifyRepo,
		userSessionRepo,
		jwtService,
		nil, // Use default auth config
		log,
		usecase.WithRestaurantRepo(restaurantRepo),
		usecase.WithSignupRepo(signupRepo),
		usecase.WithSubscriptionRepo(subscriptionRepo),
		usecase.WithDB(db.DB),
	)
	userUseCase := usecase.NewUserUseCase(userRepo, log)
	restaurantUseCase := usecase.NewRestaurantUseCase(restaurantRepo, userRepo, log)
	menuUseCase := usecase.NewMenuUseCase(menuRepo, restaurantRepo, cacheRepo, log)
	orderUseCase := usecase.NewOrderUseCase(orderRepo, menuRepo, tableRepo, wsHub, log)
	orderStockUseCase := usecase.NewOrderStockUseCase(db, orderRepo, orderRepo, recipeRepo, ingredientRepo, stockMovementRepo, menuRepo, log)
	orderUseCase.WithStockIntegration(orderStockUseCase)
	// Notification integration will be set after notificationUseCase is created (see below)
	tableUseCase := usecase.NewTableUseCase(tableRepo, restaurantRepo, qrGenerator, log)

	// Inventory use cases
	ingredientUseCase := usecase.NewIngredientUseCase(ingredientRepo, stockMovementRepo, log)
	supplyUseCase := usecase.NewSupplyUseCase(supplyRepo, stockMovementRepo, log)
	stockMovementUseCase := usecase.NewStockMovementUseCase(stockMovementRepo, log)
	inventoryAlertUseCase := usecase.NewInventoryAlertUseCase(ingredientRepo, supplyRepo, log)
	recipeUseCase := usecase.NewRecipeUseCase(recipeRepo, ingredientRepo, log)
	kitchenUseCase := usecase.NewKitchenUseCase(kitchenRepo, orderRepo, wsHub, log)
	notificationUseCase := usecase.NewNotificationUseCase(notificationRepo, wsHub, log)
	claimUseCase := usecase.NewClaimUseCase(claimRepo, log)

	// Wire notification integration into order, ingredient, and table use cases
	orderUseCase.WithNotifications(notificationUseCase)
	ingredientUseCase.WithNotifications(notificationUseCase)
	tableUseCase.WithNotifications(wsHub, notificationUseCase)

	// Start background notification cleanup (every hour)
	notifCleanupDone := make(chan struct{})
	go func() {
		ticker := time.NewTicker(1 * time.Hour)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				notificationUseCase.CleanupExpired(context.Background())
			case <-notifCleanupDone:
				return
			}
		}
	}()

	// Analytics
	analyticsRepo := postgres.NewAnalyticsRepository(db)
	analyticsUseCase := usecase.NewAnalyticsUseCase(analyticsRepo, log)

	// Admin use case
	adminUseCase := usecase.NewAdminUseCase(
		adminRepo,
		restaurantRepo,
		userRepo,
		subscriptionRepo,
		impersonationRepo,
		auditRepo,
		jwtService,
		log,
	)

	// Initialize handlers
	handlers := &handler.Handlers{
		Health:     handler.NewHealthHandler(db, redisClient, log),
		Auth:       handler.NewAuthHandler(authUseCase, log),
		User:       handler.NewUserHandler(userUseCase, log),
		Restaurant: handler.NewRestaurantHandler(restaurantUseCase, orderUseCase, tableUseCase, log),
		Menu:       handler.NewMenuHandler(menuUseCase, log),
		Order:      handler.NewOrderHandler(orderUseCase, log),
		Table:      handler.NewTableHandler(tableUseCase, log),
		WebSocket:  handler.NewWebSocketHandler(wsHub, authUseCase, log),

		// Inventory handlers
		Ingredient:         handler.NewIngredientHandler(ingredientUseCase, inventoryAlertUseCase, log),
		Supply:             handler.NewSupplyHandler(supplyUseCase, log),
		StockMovement:      handler.NewStockMovementHandler(stockMovementUseCase, log),
		InventoryDashboard: handler.NewInventoryDashboardHandler(ingredientUseCase, supplyUseCase, inventoryAlertUseCase, stockMovementUseCase, log),

		// Recipe/Menu-Inventory integration handler
		Recipe: handler.NewRecipeHandler(recipeUseCase, log),

		// Kitchen display handler
		Kitchen: handler.NewKitchenHandler(kitchenUseCase, log),

		// Notification handler
		Notification: handler.NewNotificationHandler(notificationUseCase, log),

		// Claim handler
		Claim: handler.NewClaimHandler(claimUseCase, log),

		// Analytics handler
		Analytics: handler.NewAnalyticsHandler(analyticsUseCase, log),

		// File upload handler
		Upload: handler.NewUploadHandler(&cfg.Upload, log),

		// Admin handler
		Admin: handler.NewAdminHandler(adminUseCase, log),
	}

	// Initialize middleware
	mw := middleware.New(cfg, log, authUseCase)

	// Setup router
	r := router.New(cfg, handlers, mw, log, router.WithJWTService(jwtService))

	// Create HTTP server
	srv := &http.Server{
		Addr:         fmt.Sprintf(":%d", cfg.App.Port),
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// Start server in goroutine
	go func() {
		log.Info("starting HTTP server", zap.String("addr", srv.Addr))
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal("failed to start server", zap.Error(err))
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Info("shutting down server...")

	// Create shutdown context with timeout
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	// Stop notification cleanup ticker
	close(notifCleanupDone)

	// Stop accepting new WebSocket connections and close existing ones
	wsHub.Shutdown()

	// Shutdown HTTP server
	if err := srv.Shutdown(ctx); err != nil {
		log.Error("server forced to shutdown", zap.Error(err))
	}

	log.Info("server stopped gracefully")
}

func ensureDefaultSuperAdmin(ctx context.Context, db *postgres.DB, log *zap.Logger) error {
	var hasAdminTable bool
	checkTableQuery := `
		SELECT EXISTS (
			SELECT 1
			FROM information_schema.tables
			WHERE table_schema = 'public' AND table_name = 'admin_users'
		)`

	if err := db.GetContext(ctx, &hasAdminTable, checkTableQuery); err != nil {
		return fmt.Errorf("check admin_users table: %w", err)
	}

	if !hasAdminTable {
		log.Info("admin_users table not found, skipping default super admin bootstrap")
		return nil
	}

	email := os.Getenv("DEFAULT_SUPER_ADMIN_EMAIL")
	if email == "" {
		email = "admin@yourplatform.com"
	}

	password := os.Getenv("DEFAULT_SUPER_ADMIN_PASSWORD")
	if password == "" {
		password = "ChangeMe123!"
	}

	fullName := os.Getenv("DEFAULT_SUPER_ADMIN_FULL_NAME")
	if fullName == "" {
		fullName = "Platform Admin"
	}

	var exists bool
	if err := db.GetContext(ctx, &exists, `SELECT EXISTS(SELECT 1 FROM admin_users WHERE email = $1)`, email); err != nil {
		return fmt.Errorf("check default super admin: %w", err)
	}

	if exists {
		return nil
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return fmt.Errorf("hash default super admin password: %w", err)
	}

	insertQuery := `
		INSERT INTO admin_users (email, password_hash, full_name)
		VALUES ($1, $2, $3)
		ON CONFLICT (email) DO NOTHING`

	if _, err := db.ExecContext(ctx, insertQuery, email, string(hashedPassword), fullName); err != nil {
		return fmt.Errorf("insert default super admin: %w", err)
	}

	log.Info("default super admin ensured", zap.String("email", email))
	return nil
}
