// Package handler provides HTTP handlers for the API.
package handler

import (
	stderrors "errors"
	"net/http"
	"strings"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// AuthHandler handles authentication-related HTTP requests.
type AuthHandler struct {
	authUseCase  *usecase.AuthUseCase
	logger       *zap.Logger
	validate     *validator.Validate
	loginLimiter *middleware.RateLimiter
	regLimiter   *middleware.RateLimiter
	resetLimiter *middleware.RateLimiter
}

// NewAuthHandler creates a new AuthHandler.
func NewAuthHandler(authUseCase *usecase.AuthUseCase, logger *zap.Logger) *AuthHandler {
	return &AuthHandler{
		authUseCase:  authUseCase,
		logger:       logger,
		validate:     validator.New(),
		loginLimiter: middleware.LoginRateLimiter(),
		regLimiter:   middleware.RegisterRateLimiter(),
		resetLimiter: middleware.PasswordResetRateLimiter(),
	}
}

// ============================================================================
// Request/Response DTOs
// ============================================================================

// RegisterRequest represents the registration request body.
type RegisterRequest struct {
	Email        string  `json:"email" binding:"required,email,max=255"`
	Password     string  `json:"password" binding:"required,min=8,max=72"`
	FirstName    string  `json:"firstName" binding:"required,max=100"`
	LastName     string  `json:"lastName" binding:"required,max=100"`
	Role         string  `json:"role" binding:"required,oneof=OWNER MANAGER STAFF CUSTOMER"`
	RestaurantID *string `json:"restaurantId"`
	Phone        string  `json:"phone" binding:"omitempty,max=20"`
}

// LoginRequest represents the login request body.
type LoginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

// RefreshTokenRequest represents the token refresh request body.
type RefreshTokenRequest struct {
	RefreshToken string `json:"refreshToken" binding:"required"`
}

// ChangePasswordRequest represents the change password request body.
type ChangePasswordRequest struct {
	CurrentPassword string `json:"currentPassword" binding:"required"`
	NewPassword     string `json:"newPassword" binding:"required,min=8,max=72"`
}

// RequestPasswordResetRequest represents the password reset request body.
type RequestPasswordResetRequest struct {
	Email string `json:"email" binding:"required,email"`
}

// ResetPasswordRequest represents the password reset confirmation body.
type ResetPasswordRequest struct {
	Token       string `json:"token" binding:"required"`
	NewPassword string `json:"newPassword" binding:"required,min=8,max=72"`
}

// VerifyEmailRequest represents the email verification request body.
type VerifyEmailRequest struct {
	Token string `json:"token" binding:"required"`
}

// UpdateProfileRequest represents the profile update request body.
type UpdateProfileRequest struct {
	FirstName string `json:"firstName" binding:"omitempty,max=100"`
	LastName  string `json:"lastName" binding:"omitempty,max=100"`
	Phone     string `json:"phone" binding:"omitempty,max=20"`
}

// LogoutRequest represents the logout request body.
type LogoutRequest struct {
	RefreshToken string `json:"refreshToken" binding:"required"`
}

// AuthResponse represents the authentication response.
type AuthResponse struct {
	User   *UserResponse  `json:"user"`
	Tokens *TokenResponse `json:"tokens"`
}

// UserResponse represents a user in API responses.
type UserResponse struct {
	ID              string  `json:"id"`
	Email           string  `json:"email"`
	FirstName       string  `json:"firstName"`
	LastName        string  `json:"lastName"`
	Role            string  `json:"role"`
	RestaurantID    *string `json:"restaurantId,omitempty"`
	Phone           *string `json:"phone,omitempty"`
	IsActive        bool    `json:"isActive"`
	IsEmailVerified bool    `json:"isEmailVerified"`
	CreatedAt       string  `json:"createdAt"`
	UpdatedAt       string  `json:"updatedAt"`
}

// TokenResponse represents tokens in API responses.
type TokenResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
	ExpiresIn    int64  `json:"expiresIn"`
	TokenType    string `json:"tokenType"`
}

// MessageResponse represents a simple message response.
type MessageResponse struct {
	Message string `json:"message"`
}

// PasswordStrengthResponse represents password strength check response.
type PasswordStrengthResponse struct {
	Strength string   `json:"strength"`
	Score    int      `json:"score"`
	Errors   []string `json:"errors,omitempty"`
}

// SignUpRequest represents the restaurant sign-up request body.
type SignUpRequest struct {
	RestaurantName string `json:"restaurantName" binding:"required,min=2,max=100"`
	FirstName      string `json:"firstName" binding:"required,min=1,max=100"`
	LastName       string `json:"lastName" binding:"required,min=1,max=100"`
	Email          string `json:"email" binding:"required,email,max=255"`
	Password       string `json:"password" binding:"required,min=8,max=72"`
}

// SignUpResponse represents the restaurant sign-up response.
type SignUpResponse struct {
	RestaurantID string `json:"restaurantId"`
	UserID       string `json:"userId"`
	Message      string `json:"message"`
}

// ============================================================================
// Handlers
// ============================================================================

// SignUp handles restaurant sign-up (creates restaurant + owner + subscription).
// POST /api/v1/auth/signup
func (h *AuthHandler) SignUp(c *gin.Context) {
	ip := middleware.GetClientIP(c)
	if !h.regLimiter.Allow(ip) {
		h.respondError(c, errors.RateLimited("too many registration attempts"))
		return
	}

	var req SignUpRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	input := &domain.SignUpInput{
		RestaurantName: req.RestaurantName,
		OwnerEmail:     req.Email,
		OwnerPassword:  req.Password,
		OwnerFirstName: req.FirstName,
		OwnerLastName:  req.LastName,
		IPAddress:      ip,
	}

	result, err := h.authUseCase.SignUpRestaurant(c.Request.Context(), input)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, SignUpResponse{
		RestaurantID: result.RestaurantID.String(),
		UserID:       result.UserID.String(),
		Message:      result.Message,
	})
}

// Register handles user registration.
// POST /api/v1/auth/register
func (h *AuthHandler) Register(c *gin.Context) {
	// Rate limiting
	ip := middleware.GetClientIP(c)
	if !h.regLimiter.Allow(ip) {
		h.respondError(c, errors.RateLimited("too many registration attempts"))
		return
	}

	var req RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	// Parse restaurant ID if provided
	var restaurantID *uuid.UUID
	if req.RestaurantID != nil && *req.RestaurantID != "" {
		id, err := uuid.Parse(*req.RestaurantID)
		if err != nil {
			h.respondError(c, errors.Validation("restaurantId", "invalid restaurant ID format"))
			return
		}
		restaurantID = &id
	}

	// Build input
	input := &usecase.RegisterInput{
		Email:        req.Email,
		Password:     req.Password,
		FirstName:    req.FirstName,
		LastName:     req.LastName,
		Role:         domain.UserRole(strings.ToLower(req.Role)),
		RestaurantID: restaurantID,
		Phone:        req.Phone,
	}

	// Execute registration
	output, err := h.authUseCase.Register(c.Request.Context(), input, ip, middleware.GetUserAgent(c))
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusCreated, AuthResponse{
		User:   h.toUserResponse(output.User),
		Tokens: h.toTokenResponse(output.Tokens),
	})
}

// Login handles user login.
// POST /api/v1/auth/login
func (h *AuthHandler) Login(c *gin.Context) {
	// Rate limiting
	ip := middleware.GetClientIP(c)
	if !h.loginLimiter.Allow(ip) {
		h.respondError(c, errors.RateLimited("too many login attempts"))
		return
	}

	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	// Execute login
	input := &usecase.LoginInput{
		Email:    req.Email,
		Password: req.Password,
	}

	output, err := h.authUseCase.Login(c.Request.Context(), input, ip, middleware.GetUserAgent(c))
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, AuthResponse{
		User:   h.toUserResponse(output.User),
		Tokens: h.toTokenResponse(output.Tokens),
	})
}

// RefreshToken handles token refresh.
// POST /api/v1/auth/refresh
func (h *AuthHandler) RefreshToken(c *gin.Context) {
	var req RefreshTokenRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	ip := middleware.GetClientIP(c)
	tokens, err := h.authUseCase.RefreshToken(c.Request.Context(), req.RefreshToken, ip, middleware.GetUserAgent(c))
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, h.toTokenResponse(tokens))
}

// Logout handles user logout.
// POST /api/v1/auth/logout
func (h *AuthHandler) Logout(c *gin.Context) {
	var req LogoutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	if err := h.authUseCase.Logout(c.Request.Context(), req.RefreshToken); err != nil {
		// Log but don't return error - user is effectively logged out
		h.logger.Warn("error during logout", zap.Error(err))
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Logged out successfully",
	})
}

// LogoutAll handles logging out all sessions.
// POST /api/v1/auth/logout-all
func (h *AuthHandler) LogoutAll(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	if err := h.authUseCase.LogoutAll(c.Request.Context(), userID); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "All sessions logged out successfully",
	})
}

// Me returns the current user's information.
// GET /api/v1/auth/me
func (h *AuthHandler) Me(c *gin.Context) {
	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user": h.toUserResponse(user),
	})
}

// UpdateProfile updates the current user's profile.
// PUT /api/v1/auth/profile
func (h *AuthHandler) UpdateProfile(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	var req UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	input := &usecase.UpdateProfileInput{
		FirstName: req.FirstName,
		LastName:  req.LastName,
		Phone:     req.Phone,
	}

	user, err := h.authUseCase.UpdateProfile(c.Request.Context(), userID, input)
	if err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user":    h.toUserResponse(user),
		"message": "Profile updated successfully",
	})
}

// ChangePassword changes the current user's password.
// POST /api/v1/auth/change-password
func (h *AuthHandler) ChangePassword(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	var req ChangePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	input := &usecase.ChangePasswordInput{
		CurrentPassword: req.CurrentPassword,
		NewPassword:     req.NewPassword,
	}

	if err := h.authUseCase.ChangePassword(c.Request.Context(), userID, input); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Password changed successfully. Please log in again.",
	})
}

// ForgotPassword initiates a password reset (alias for RequestPasswordReset).
// POST /api/v1/auth/forgot-password
func (h *AuthHandler) ForgotPassword(c *gin.Context) {
	h.RequestPasswordReset(c)
}

// RequestPasswordReset initiates a password reset.
// POST /api/v1/auth/request-password-reset
func (h *AuthHandler) RequestPasswordReset(c *gin.Context) {
	ip := middleware.GetClientIP(c)
	if !h.resetLimiter.Allow(ip) {
		h.respondError(c, errors.RateLimited("too many password reset requests"))
		return
	}

	var req RequestPasswordResetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	// Always return success to prevent email enumeration
	if err := h.authUseCase.RequestPasswordReset(c.Request.Context(), req.Email, ip); err != nil {
		h.logger.Error("password reset request failed", zap.Error(err))
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "If an account with that email exists, a password reset link has been sent.",
	})
}

// ResetPassword resets a user's password.
// POST /api/v1/auth/reset-password
func (h *AuthHandler) ResetPassword(c *gin.Context) {
	var req ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	if err := h.authUseCase.ResetPassword(c.Request.Context(), req.Token, req.NewPassword); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Password reset successfully. Please log in with your new password.",
	})
}

// VerifyEmail verifies a user's email.
// POST /api/v1/auth/verify-email
func (h *AuthHandler) VerifyEmail(c *gin.Context) {
	var req VerifyEmailRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	if err := h.authUseCase.VerifyEmail(c.Request.Context(), req.Token); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Email verified successfully.",
	})
}

// ResendVerificationEmail resends the verification email.
// POST /api/v1/auth/resend-verification
func (h *AuthHandler) ResendVerificationEmail(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	if err := h.authUseCase.ResendEmailVerification(c.Request.Context(), userID); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Verification email sent.",
	})
}

// GetSessions returns the user's active sessions.
// GET /api/v1/auth/sessions
func (h *AuthHandler) GetSessions(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	sessions, err := h.authUseCase.GetActiveSessions(c.Request.Context(), userID)
	if err != nil {
		h.respondError(c, err)
		return
	}

	// Convert to response format
	response := make([]gin.H, len(sessions))
	for i, s := range sessions {
		response[i] = gin.H{
			"id":        s.ID.String(),
			"ipAddress": s.IPAddress,
			"userAgent": s.UserAgent,
			"createdAt": s.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
			"expiresAt": s.ExpiresAt.Format("2006-01-02T15:04:05Z07:00"),
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"sessions": response,
	})
}

// RevokeSession revokes a specific session.
// DELETE /api/v1/auth/sessions/:id
func (h *AuthHandler) RevokeSession(c *gin.Context) {
	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok {
		h.respondError(c, errors.Unauthorized("authentication required"))
		return
	}

	tokenHash := c.Param("id")
	if tokenHash == "" {
		h.respondError(c, errors.Validation("id", "session ID is required"))
		return
	}

	if err := h.authUseCase.RevokeSession(c.Request.Context(), userID, tokenHash); err != nil {
		h.respondError(c, err)
		return
	}

	c.JSON(http.StatusOK, MessageResponse{
		Message: "Session revoked successfully.",
	})
}

// CheckPasswordStrength checks the strength of a password.
// POST /api/v1/auth/check-password-strength
func (h *AuthHandler) CheckPasswordStrength(c *gin.Context) {
	var req struct {
		Password string `json:"password" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		h.respondValidationError(c, err)
		return
	}

	strength := security.GetPasswordStrength(req.Password)
	valid, validationErrors := security.ValidatePasswordWithDetails(req.Password)

	response := PasswordStrengthResponse{
		Strength: strength.String(),
		Score:    int(strength),
	}

	if !valid {
		response.Errors = validationErrors
	}

	c.JSON(http.StatusOK, response)
}

// ============================================================================
// Helper methods
// ============================================================================

// toUserResponse converts a domain User to a UserResponse.
func (h *AuthHandler) toUserResponse(user *domain.User) *UserResponse {
	resp := &UserResponse{
		ID:              user.ID.String(),
		Email:           user.Email,
		FirstName:       user.FirstName,
		LastName:        user.LastName,
		Role:            string(user.Role),
		Phone:           user.Phone,
		IsActive:        user.IsActive,
		IsEmailVerified: user.IsEmailVerified,
		CreatedAt:       user.CreatedAt.Format("2006-01-02T15:04:05Z07:00"),
		UpdatedAt:       user.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"),
	}

	if user.RestaurantID != nil {
		id := user.RestaurantID.String()
		resp.RestaurantID = &id
	}

	return resp
}

// toTokenResponse converts a domain TokenPair to a TokenResponse.
func (h *AuthHandler) toTokenResponse(tokens *domain.TokenPair) *TokenResponse {
	return &TokenResponse{
		AccessToken:  tokens.AccessToken,
		RefreshToken: tokens.RefreshToken,
		ExpiresIn:    tokens.ExpiresIn,
		TokenType:    tokens.TokenType,
	}
}

// respondError handles error responses.
func (h *AuthHandler) respondError(c *gin.Context, err error) {
	appErr, ok := errors.ToAppError(err)
	if !ok {
		h.logger.Error("unexpected error", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": gin.H{
				"code":    "INTERNAL_ERROR",
				"message": "An unexpected error occurred",
			},
		})
		return
	}

	c.JSON(appErr.HTTPStatus, gin.H{
		"error": gin.H{
			"code":    appErr.Code,
			"message": appErr.Message,
			"details": appErr.Details,
		},
	})
}

// respondValidationError handles validation error responses.
func (h *AuthHandler) respondValidationError(c *gin.Context, err error) {
	var details []gin.H

	var validationErrors validator.ValidationErrors
	if stderrors.As(err, &validationErrors) {
		for _, e := range validationErrors {
			details = append(details, gin.H{
				"field":   toSnakeCase(e.Field()),
				"message": getValidationMessage(e),
			})
		}
	}

	c.JSON(http.StatusBadRequest, gin.H{
		"error": gin.H{
			"code":    "VALIDATION_ERROR",
			"message": "Validation failed",
			"details": details,
		},
	})
}

// getValidationMessage returns a user-friendly validation message.
func getValidationMessage(e validator.FieldError) string {
	switch e.Tag() {
	case "required":
		return "This field is required"
	case "email":
		return "Must be a valid email address"
	case "min":
		return "Must be at least " + e.Param() + " characters"
	case "max":
		return "Must be at most " + e.Param() + " characters"
	case "oneof":
		return "Must be one of: " + e.Param()
	case "uuid":
		return "Must be a valid UUID"
	default:
		return "Invalid value"
	}
}

// toSnakeCase converts a string to snake_case.
func toSnakeCase(s string) string {
	var result strings.Builder
	for i, r := range s {
		if i > 0 && r >= 'A' && r <= 'Z' {
			result.WriteByte('_')
		}
		result.WriteRune(r)
	}
	return strings.ToLower(result.String())
}
