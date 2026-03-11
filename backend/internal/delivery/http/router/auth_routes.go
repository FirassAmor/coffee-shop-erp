// Package router provides HTTP routing configuration.
package router

import (
	"github.com/coffee-shop-erp/backend/internal/delivery/http/handler"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/gin-gonic/gin"
)

// RegisterAuthRoutes registers all authentication routes.
func RegisterAuthRoutes(
	router *gin.Engine,
	authHandler *handler.AuthHandler,
	authMiddleware *middleware.AuthMiddleware,
) {
	auth := router.Group("/api/v1/auth")
	{
		// Public routes (no authentication required)
		auth.POST("/register", authHandler.Register)
		auth.POST("/login", authHandler.Login)
		auth.POST("/refresh", authHandler.RefreshToken)
		auth.POST("/request-password-reset", authHandler.RequestPasswordReset)
		auth.POST("/reset-password", authHandler.ResetPassword)
		auth.POST("/verify-email", authHandler.VerifyEmail)
		auth.POST("/check-password-strength", authHandler.CheckPasswordStrength)

		// Protected routes (authentication required)
		protected := auth.Group("")
		protected.Use(authMiddleware.Authenticate())
		{
			protected.POST("/logout", authHandler.Logout)
			protected.POST("/logout-all", authHandler.LogoutAll)
			protected.GET("/me", authHandler.Me)
			protected.PUT("/profile", authHandler.UpdateProfile)
			protected.POST("/change-password", authHandler.ChangePassword)
			protected.POST("/resend-verification", authHandler.ResendVerificationEmail)
			protected.GET("/sessions", authHandler.GetSessions)
			protected.DELETE("/sessions/:id", authHandler.RevokeSession)
		}
	}
}

// AuthRoutesConfig holds configuration for auth routes.
type AuthRoutesConfig struct {
	EnableRegistration       bool
	EnablePasswordReset      bool
	EnableEmailVerification  bool
	RequireEmailVerification bool
}

// DefaultAuthRoutesConfig returns default auth routes configuration.
func DefaultAuthRoutesConfig() *AuthRoutesConfig {
	return &AuthRoutesConfig{
		EnableRegistration:       true,
		EnablePasswordReset:      true,
		EnableEmailVerification:  true,
		RequireEmailVerification: false,
	}
}
