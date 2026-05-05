// Package usecase implements the business logic layer.
package usecase

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"go.uber.org/zap"
)

// AuthUseCase implements authentication business logic.
type AuthUseCase struct {
	userRepo          domain.UserRepository
	refreshTokenRepo  domain.RefreshTokenRepository
	loginAttemptRepo  domain.LoginAttemptRepository
	passwordResetRepo domain.PasswordResetRepository
	emailVerifyRepo   domain.EmailVerificationRepository
	sessionRepo       domain.UserSessionRepository
	restaurantRepo    domain.RestaurantRepository
	signupRepo        domain.SignupRepository
	subscriptionRepo  domain.SubscriptionRepository
	db                *sqlx.DB
	jwtService        *security.JWTService
	config            *domain.AuthConfig
	logger            *zap.Logger
}

// NewAuthUseCase creates a new AuthUseCase.
func NewAuthUseCase(
	userRepo domain.UserRepository,
	refreshTokenRepo domain.RefreshTokenRepository,
	loginAttemptRepo domain.LoginAttemptRepository,
	passwordResetRepo domain.PasswordResetRepository,
	emailVerifyRepo domain.EmailVerificationRepository,
	sessionRepo domain.UserSessionRepository,
	jwtService *security.JWTService,
	config *domain.AuthConfig,
	logger *zap.Logger,
	opts ...AuthUseCaseOption,
) *AuthUseCase {
	if config == nil {
		config = domain.DefaultAuthConfig()
	}
	uc := &AuthUseCase{
		userRepo:          userRepo,
		refreshTokenRepo:  refreshTokenRepo,
		loginAttemptRepo:  loginAttemptRepo,
		passwordResetRepo: passwordResetRepo,
		emailVerifyRepo:   emailVerifyRepo,
		sessionRepo:       sessionRepo,
		jwtService:        jwtService,
		config:            config,
		logger:            logger,
	}
	for _, opt := range opts {
		opt(uc)
	}
	return uc
}

// AuthUseCaseOption is a functional option for AuthUseCase.
type AuthUseCaseOption func(*AuthUseCase)

// WithRestaurantRepo sets the restaurant repository for signup flows.
func WithRestaurantRepo(repo domain.RestaurantRepository) AuthUseCaseOption {
	return func(uc *AuthUseCase) { uc.restaurantRepo = repo }
}

// WithSignupRepo sets the signup repository for rate limiting.
func WithSignupRepo(repo domain.SignupRepository) AuthUseCaseOption {
	return func(uc *AuthUseCase) { uc.signupRepo = repo }
}

// WithSubscriptionRepo sets the subscription repository for plan management.
func WithSubscriptionRepo(repo domain.SubscriptionRepository) AuthUseCaseOption {
	return func(uc *AuthUseCase) { uc.subscriptionRepo = repo }
}

// WithDB sets the database connection for transactional operations.
func WithDB(db *sqlx.DB) AuthUseCaseOption {
	return func(uc *AuthUseCase) { uc.db = db }
}

// RegisterInput represents the input for user registration.
type RegisterInput struct {
	Email        string          `json:"email" validate:"required,email,max=255"`
	Password     string          `json:"password" validate:"required,min=8,max=72"`
	FirstName    string          `json:"firstName" validate:"required,max=100"`
	LastName     string          `json:"lastName" validate:"required,max=100"`
	Role         domain.UserRole `json:"role" validate:"required,oneof=OWNER MANAGER STAFF CUSTOMER"`
	RestaurantID *uuid.UUID      `json:"restaurantId"`
	Phone        string          `json:"phone" validate:"omitempty,max=20"`
}

// RegisterOutput represents the output of registration.
type RegisterOutput struct {
	User   *domain.User      `json:"user"`
	Tokens *domain.TokenPair `json:"tokens"`
}

// Register creates a new user account.
func (uc *AuthUseCase) Register(ctx context.Context, input *RegisterInput, ipAddress, userAgent string) (*RegisterOutput, error) {
	// Sanitize email
	email := security.SanitizeEmail(input.Email)

	// Validate email format
	if !security.ValidateEmail(email) {
		return nil, errors.Validation("email", "invalid email format")
	}

	// Validate password strength
	if err := security.ValidatePassword(input.Password); err != nil {
		return nil, errors.Validation("password", err.Error())
	}

	// Validate role requires restaurant
	if input.Role != domain.RoleCustomer && input.Role != domain.RoleSuperAdmin {
		if input.RestaurantID == nil {
			return nil, errors.Validation("restaurantId", "restaurant is required for this role")
		}
	}

	// Check if email already exists
	exists, err := uc.userRepo.ExistsByEmail(ctx, email)
	if err != nil {
		return nil, errors.Wrap(err, "failed to check email existence")
	}
	if exists {
		return nil, errors.Conflict("user", "email", email)
	}

	// Hash password
	passwordHash, err := security.HashPassword(input.Password)
	if err != nil {
		return nil, errors.Wrap(err, "failed to hash password")
	}

	// Create user
	user := &domain.User{
		ID:              uuid.New(),
		Email:           email,
		PasswordHash:    passwordHash,
		FirstName:       strings.TrimSpace(input.FirstName),
		LastName:        strings.TrimSpace(input.LastName),
		Role:            input.Role,
		RestaurantID:    input.RestaurantID,
		Phone:           stringPtr(strings.TrimSpace(input.Phone)),
		IsActive:        true,
		IsEmailVerified: false,
		CreatedAt:       time.Now(),
		UpdatedAt:       time.Now(),
	}

	if createErr := uc.userRepo.Create(ctx, user); createErr != nil {
		return nil, errors.Wrap(createErr, "failed to create user")
	}

	// Generate tokens
	tokenPair, err := uc.generateTokenPair(ctx, user, ipAddress, userAgent)
	if err != nil {
		uc.logger.Error("failed to generate tokens after registration",
			zap.Error(err),
			zap.String("userId", user.ID.String()),
		)
		return nil, errors.Wrap(err, "failed to generate tokens")
	}

	// Create email verification token (async in production)
	go func() {
		if err := uc.createEmailVerificationToken(context.Background(), user.ID); err != nil {
			uc.logger.Error("failed to create email verification token",
				zap.Error(err),
				zap.String("userId", user.ID.String()),
			)
		}
	}()

	uc.logger.Info("user registered successfully",
		zap.String("userId", user.ID.String()),
		zap.String("email", security.MaskEmail(email)),
		zap.String("role", string(user.Role)),
	)

	// Clear password hash before returning
	user.PasswordHash = ""

	return &RegisterOutput{
		User:   user,
		Tokens: tokenPair,
	}, nil
}

// SignUpResult represents the output of restaurant sign-up.
type SignUpResult struct {
	RestaurantID uuid.UUID `json:"restaurantId"`
	UserID       uuid.UUID `json:"userId"`
	Message      string    `json:"message"`
}

// SignUpRestaurant creates a new restaurant with an owner and a free trial subscription.
func (uc *AuthUseCase) SignUpRestaurant(ctx context.Context, input *domain.SignUpInput) (*SignUpResult, error) { //nolint:gocognit,gocyclo
	if uc.restaurantRepo == nil || uc.signupRepo == nil || uc.subscriptionRepo == nil {
		return nil, errors.Internal("sign-up is not configured")
	}

	email := security.SanitizeEmail(input.OwnerEmail)

	// 1. Rate limit check (5 attempts per IP per hour)
	attempts, err := uc.signupRepo.CountRecentAttempts(ctx, input.IPAddress, time.Hour)
	if err != nil {
		uc.logger.Error("failed to check signup rate limit", zap.Error(err))
	} else if attempts >= 5 {
		return nil, errors.TooManySignupAttempts()
	}

	// 2. Validate email format
	if !security.ValidateEmail(email) {
		return nil, errors.New(errors.CodeValidation, "please enter a valid email address")
	}

	// 3. Blocked domains
	if domain.IsBlockedDomain(email) {
		return nil, errors.DomainNotAllowed()
	}

	// 4. Validate password strength
	if valErr := security.ValidatePassword(input.OwnerPassword); valErr != nil {
		return nil, errors.WeakPassword(valErr.Error())
	}

	// 5. Validate restaurant name
	restaurantName := strings.TrimSpace(input.RestaurantName)
	if len(restaurantName) < 2 {
		return nil, errors.New(errors.CodeValidation, "restaurant name must be at least 2 characters")
	}

	// 6. Check email uniqueness
	exists, err := uc.userRepo.ExistsByEmail(ctx, email)
	if err != nil {
		return nil, errors.Wrap(err, "failed to check email")
	}
	if exists {
		if logErr := uc.signupRepo.LogAttempt(ctx, input.IPAddress, email, false); logErr != nil {
			uc.logger.Warn("failed to log signup attempt", zap.Error(logErr))
		}
		return nil, errors.EmailAlreadyExists()
	}

	// 7. Check restaurant name uniqueness
	nameTaken, err := uc.restaurantRepo.NameExists(ctx, restaurantName)
	if err != nil {
		return nil, errors.Wrap(err, "failed to check restaurant name")
	}
	if nameTaken {
		return nil, errors.RestaurantNameTaken()
	}

	// 8. Hash password
	passwordHash, err := security.HashPassword(input.OwnerPassword)
	if err != nil {
		return nil, errors.Wrap(err, "failed to hash password")
	}

	// 9. Generate slug
	slug, err := uc.restaurantRepo.GenerateSlug(ctx, restaurantName)
	if err != nil {
		return nil, errors.Wrap(err, "failed to generate slug")
	}

	// 10. Get FREE plan
	freePlan, err := uc.subscriptionRepo.GetPlanByName(ctx, "FREE")
	if err != nil {
		return nil, errors.Wrap(err, "failed to get free plan")
	}

	// 11. Create everything in a single transaction
	restaurantID := uuid.New()
	userID := uuid.New()
	now := time.Now()
	trialEnd := now.Add(14 * 24 * time.Hour)

	restaurant := &domain.Restaurant{
		ID:                 restaurantID,
		OwnerID:            &userID,
		Name:               restaurantName,
		Slug:               slug,
		Currency:           "USD",
		Timezone:           "America/New_York",
		Status:             "pending",
		IsActive:           true,
		SubscriptionTier:   domain.TierFree,
		SubscriptionStatus: domain.SubscriptionTrial,
		TrialEndsAt:        &trialEnd,
		TableCount:         freePlan.MaxTables,
		MaxStaffCount:      freePlan.MaxStaff,
		FeaturesEnabled:    map[string]bool{},
		CreatedAt:          now,
		UpdatedAt:          now,
	}

	restID := restaurantID
	user := &domain.User{
		ID:           userID,
		Email:        email,
		PasswordHash: passwordHash,
		FirstName:    strings.TrimSpace(input.OwnerFirstName),
		LastName:     strings.TrimSpace(input.OwnerLastName),
		Role:         domain.RoleOwner,
		Status:       domain.UserStatusActive,
		RestaurantID: &restID,
		IsActive:     true,
		CreatedAt:    now,
		UpdatedAt:    now,
	}

	subscription := &domain.Subscription{
		ID:                 uuid.New(),
		RestaurantID:       restaurantID,
		PlanID:             freePlan.ID,
		Status:             "TRIAL",
		TrialEndsAt:        &trialEnd,
		CurrentPeriodStart: now,
		CreatedAt:          now,
		UpdatedAt:          now,
	}

	// Create restaurant, user, and subscription in a single transaction
	tx, err := uc.db.BeginTxx(ctx, nil)
	if err != nil {
		return nil, errors.Wrap(err, "failed to begin transaction")
	}
	defer func() {
		if rbErr := tx.Rollback(); rbErr != nil {
			uc.logger.Warn("failed to rollback signup transaction", zap.Error(rbErr))
		}
	}()

	if err := uc.restaurantRepo.CreateWithTx(ctx, tx, restaurant); err != nil {
		return nil, errors.Wrap(err, "failed to create restaurant")
	}

	if err := uc.userRepo.CreateWithTx(ctx, tx, user); err != nil {
		return nil, errors.Wrap(err, "failed to create user")
	}

	if err := uc.subscriptionRepo.CreateWithTx(ctx, tx, subscription); err != nil {
		return nil, errors.Wrap(err, "failed to create subscription")
	}

	if err := tx.Commit(); err != nil {
		return nil, errors.Wrap(err, "failed to commit sign-up transaction")
	}

	// 12. Log successful attempt
	if logErr := uc.signupRepo.LogAttempt(ctx, input.IPAddress, email, true); logErr != nil {
		uc.logger.Warn("failed to log signup attempt", zap.Error(logErr))
	}

	// 13. Create email verification token (async)
	go func() {
		if err := uc.createEmailVerificationToken(context.Background(), userID); err != nil {
			uc.logger.Error("failed to create email verification token",
				zap.Error(err),
				zap.String("userId", userID.String()),
			)
		}
	}()

	uc.logger.Info("restaurant signed up successfully",
		zap.String("restaurantId", restaurantID.String()),
		zap.String("userId", userID.String()),
		zap.String("email", security.MaskEmail(email)),
	)

	return &SignUpResult{
		RestaurantID: restaurantID,
		UserID:       userID,
		Message:      "Account created! Please check your email to verify your account.",
	}, nil
}

// LoginInput represents the input for user login.
type LoginInput struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required"`
}

// LoginOutput represents the output of login.
type LoginOutput struct {
	User          *domain.User      `json:"user"`
	Tokens        *domain.TokenPair `json:"tokens"`
	ExpiryWarning string            `json:"expiryWarning,omitempty"`
}

// Login authenticates a user and returns tokens.
func (uc *AuthUseCase) Login(ctx context.Context, input *LoginInput, ipAddress, userAgent string) (*LoginOutput, error) { //nolint:gocognit,gocyclo
	email := security.SanitizeEmail(input.Email)

	// Check rate limiting by IP
	if err := uc.checkLoginRateLimit(ctx, ipAddress, email); err != nil {
		return nil, err
	}

	// Get user by email
	user, err := uc.userRepo.GetByEmail(ctx, email)
	if err != nil {
		// Record failed attempt
		uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, "user not found")
		return nil, errors.Unauthorized("invalid email or password")
	}

	// Check if account is locked
	if user.IsLocked() {
		uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, "account locked")
		return nil, errors.New(errors.CodeAccountLocked, "account is temporarily locked due to too many failed attempts")
	}

	// Check if account is active (use status field)
	if user.Status != domain.UserStatusActive {
		uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, "account inactive")
		return nil, errors.Unauthorized("account is not active")
	}

	// Verify password
	if checkErr := security.CheckPassword(input.Password, user.PasswordHash); checkErr != nil {
		// Increment failed attempts
		if incrErr := uc.incrementFailedLogin(ctx, user.ID); incrErr != nil {
			uc.logger.Error("failed to increment failed login attempts",
				zap.Error(incrErr),
				zap.String("userId", user.ID.String()),
			)
		}
		uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, "invalid password")
		return nil, errors.Unauthorized("invalid email or password")
	}

	// Auto-heal: if users.restaurant_id is null but the user has assignments in
	// restaurant_staff (or owns a restaurant), backfill it so the JWT carries
	// restaurant_id and tenant-scoped handlers can resolve it.
	if user.RestaurantID == nil && uc.restaurantRepo != nil {
		rests, restErr := uc.restaurantRepo.GetUserRestaurants(ctx, user.ID)
		if restErr == nil && len(rests) > 0 {
			rid := rests[0].ID
			user.RestaurantID = &rid
			if err := uc.userRepo.Update(ctx, user); err != nil {
				uc.logger.Warn("failed to backfill user restaurant_id on login",
					zap.Error(err),
					zap.String("userId", user.ID.String()),
				)
			}
		}
	}

	// Check restaurant status and access schedule (if user has a restaurant)
	var expiryWarning string
	if user.RestaurantID != nil && uc.restaurantRepo != nil {
		rest, restErr := uc.restaurantRepo.GetByID(ctx, *user.RestaurantID)
		if restErr == nil {
			if rest.Status == "suspended" {
				uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, "restaurant suspended")
				return nil, errors.AccountSuspended()
			}

			// Check access schedule
			accessResult := rest.CheckAccess()
			if !accessResult.Allowed {
				uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, false, string(accessResult.Status))
				var appErr *errors.AppError
				switch accessResult.Status {
				case domain.AccessNotYetActive:
					appErr = errors.AccessNotYetActive(accessResult.Message)
				case domain.AccessExpired:
					appErr = errors.AccessExpired(accessResult.Message)
				default:
					appErr = errors.Forbidden(accessResult.Message)
				}
				return nil, appErr.WithDetails(map[string]interface{}{
					"activeFrom":  accessResult.ActiveFrom,
					"activeUntil": accessResult.ActiveUntil,
				})
			}

			// Update last access check (fire-and-forget)
			go func() {
				bgCtx := context.Background()
				if bgErr := uc.restaurantRepo.UpdateLastAccessCheck(bgCtx, rest.ID); bgErr != nil {
					uc.logger.Error("failed to update last access check", zap.Error(bgErr))
				}
			}()

			expiryWarning = rest.WarnIfExpiringSoon()
		}
	}

	// Reset failed login attempts
	if resetErr := uc.resetFailedLogin(ctx, user.ID); resetErr != nil {
		uc.logger.Error("failed to reset failed login attempts",
			zap.Error(resetErr),
			zap.String("userId", user.ID.String()),
		)
	}

	// Generate tokens
	tokenPair, err := uc.generateTokenPair(ctx, user, ipAddress, userAgent)
	if err != nil {
		return nil, errors.Wrap(err, "failed to generate tokens")
	}

	// Record successful login
	uc.recordLoginAttempt(ctx, email, ipAddress, userAgent, true, "")

	uc.logger.Info("user logged in successfully",
		zap.String("userId", user.ID.String()),
		zap.String("email", security.MaskEmail(email)),
		zap.String("ip", ipAddress),
	)

	// Clear password hash before returning
	user.PasswordHash = ""

	return &LoginOutput{
		User:          user,
		Tokens:        tokenPair,
		ExpiryWarning: expiryWarning,
	}, nil
}

// RefreshToken generates new tokens using a refresh token.
func (uc *AuthUseCase) RefreshToken(ctx context.Context, refreshToken, ipAddress, userAgent string) (*domain.TokenPair, error) {
	// Validate refresh token JWT
	claims, err := uc.jwtService.ValidateRefreshToken(refreshToken)
	if err != nil {
		return nil, errors.Unauthorized("invalid or expired refresh token")
	}

	// Hash the token and check if it exists in database
	tokenHash := security.HashToken(refreshToken)
	storedToken, err := uc.refreshTokenRepo.GetByHash(ctx, tokenHash)
	if err != nil {
		return nil, errors.Unauthorized("refresh token not found or revoked")
	}

	// Check if token is valid
	if !storedToken.IsValid() {
		return nil, errors.Unauthorized("refresh token expired or revoked")
	}

	// Get user
	user, err := uc.userRepo.GetByID(ctx, claims.UserID)
	if err != nil {
		return nil, errors.Unauthorized("user not found")
	}

	if !user.IsActive {
		return nil, errors.Unauthorized("user account is not active")
	}

	// Revoke the old refresh token (token rotation)
	if revokeErr := uc.refreshTokenRepo.Revoke(ctx, tokenHash); revokeErr != nil {
		uc.logger.Error("failed to revoke old refresh token",
			zap.Error(revokeErr),
			zap.String("userId", user.ID.String()),
		)
	}

	// Generate new token pair
	tokenPair, err := uc.generateTokenPair(ctx, user, ipAddress, userAgent)
	if err != nil {
		return nil, errors.Wrap(err, "failed to generate tokens")
	}

	uc.logger.Debug("tokens refreshed",
		zap.String("userId", user.ID.String()),
	)

	return tokenPair, nil
}

// Logout revokes a refresh token.
func (uc *AuthUseCase) Logout(ctx context.Context, refreshToken string) error {
	// Hash the token
	tokenHash := security.HashToken(refreshToken)

	// Revoke the token
	if err := uc.refreshTokenRepo.Revoke(ctx, tokenHash); err != nil {
		// Don't return error if token not found - user is effectively logged out
		uc.logger.Warn("refresh token not found during logout", zap.Error(err))
	}

	return nil
}

// LogoutAll revokes all refresh tokens for a user.
func (uc *AuthUseCase) LogoutAll(ctx context.Context, userID uuid.UUID) error {
	if err := uc.refreshTokenRepo.RevokeAllForUser(ctx, userID); err != nil {
		return errors.Wrap(err, "failed to revoke all tokens")
	}

	uc.logger.Info("all sessions logged out",
		zap.String("userId", userID.String()),
	)

	return nil
}

// ChangePasswordInput represents the input for changing password.
type ChangePasswordInput struct {
	CurrentPassword string `json:"currentPassword" validate:"required"`
	NewPassword     string `json:"newPassword" validate:"required,min=8,max=72"`
}

// ChangePassword changes a user's password.
func (uc *AuthUseCase) ChangePassword(ctx context.Context, userID uuid.UUID, input *ChangePasswordInput) error {
	// Get user
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return errors.NotFound("user", "id", userID.String())
	}

	// Verify current password
	if checkErr := security.CheckPassword(input.CurrentPassword, user.PasswordHash); checkErr != nil {
		return errors.Validation("currentPassword", "current password is incorrect")
	}

	// Validate new password
	if valErr := security.ValidatePassword(input.NewPassword); valErr != nil {
		return errors.Validation("newPassword", valErr.Error())
	}

	// Ensure new password is different
	if sameCheckErr := security.CheckPassword(input.NewPassword, user.PasswordHash); sameCheckErr == nil {
		return errors.Validation("newPassword", "new password must be different from current password")
	}

	// Hash new password
	passwordHash, err := security.HashPassword(input.NewPassword)
	if err != nil {
		return errors.Wrap(err, "failed to hash password")
	}

	// Update password
	user.PasswordHash = passwordHash
	user.UpdatedAt = time.Now()
	if err := uc.userRepo.Update(ctx, user); err != nil {
		return errors.Wrap(err, "failed to update password")
	}

	// Revoke all refresh tokens (force re-login on all devices)
	if err := uc.refreshTokenRepo.RevokeAllForUser(ctx, userID); err != nil {
		uc.logger.Error("failed to revoke tokens after password change",
			zap.Error(err),
			zap.String("userId", userID.String()),
		)
	}

	uc.logger.Info("password changed successfully",
		zap.String("userId", userID.String()),
	)

	return nil
}

// RequestPasswordReset initiates a password reset.
func (uc *AuthUseCase) RequestPasswordReset(ctx context.Context, email, ipAddress string) error {
	email = security.SanitizeEmail(email)

	// Get user by email
	user, err := uc.userRepo.GetByEmail(ctx, email)
	if err != nil {
		// Don't reveal if user exists - always return success
		uc.logger.Debug("password reset requested for non-existent email",
			zap.String("email", security.MaskEmail(email)),
		)
		return nil //nolint:nilerr // intentional: security - don't reveal if email exists
	}

	// Check rate limiting
	since := time.Now().Add(-uc.config.ResetRateLimitWindow)
	count, err := uc.passwordResetRepo.CountRecentByUserID(ctx, user.ID, since)
	if err != nil {
		return errors.Wrap(err, "failed to check rate limit")
	}
	if count >= uc.config.ResetRateLimit {
		return errors.RateLimited("too many password reset requests")
	}

	// Invalidate any existing reset tokens
	if invalErr := uc.passwordResetRepo.InvalidateAllForUser(ctx, user.ID); invalErr != nil {
		uc.logger.Error("failed to invalidate existing reset tokens",
			zap.Error(invalErr),
			zap.String("userId", user.ID.String()),
		)
	}

	// Generate reset token
	token, tokenHash, err := security.GenerateSecureToken()
	if err != nil {
		return errors.Wrap(err, "failed to generate reset token")
	}

	// Store token
	resetToken := &domain.PasswordResetToken{
		ID:        uuid.New(),
		UserID:    user.ID,
		TokenHash: tokenHash,
		ExpiresAt: time.Now().Add(uc.config.PasswordResetExpiry),
		IPAddress: ipAddress,
		CreatedAt: time.Now(),
	}
	if err := uc.passwordResetRepo.Create(ctx, resetToken); err != nil {
		return errors.Wrap(err, "failed to create reset token")
	}

	// TODO: Send email with reset link
	// In production, this would be async via message queue
	uc.logger.Info("password reset token created",
		zap.String("userId", user.ID.String()),
		zap.String("email", security.MaskEmail(email)),
		zap.String("token", token), // Remove in production - only for testing
	)

	return nil
}

// ResetPassword resets a user's password using a token.
func (uc *AuthUseCase) ResetPassword(ctx context.Context, token, newPassword string) error {
	// Validate password
	if err := security.ValidatePassword(newPassword); err != nil {
		return errors.Validation("newPassword", err.Error())
	}

	// Hash and find token
	tokenHash := security.HashToken(token)
	resetToken, err := uc.passwordResetRepo.GetByHash(ctx, tokenHash)
	if err != nil {
		return errors.BadRequest("invalid or expired reset token")
	}

	// Check if token is valid
	if !resetToken.IsValid() {
		return errors.BadRequest("reset token has expired or already been used")
	}

	// Get user
	user, err := uc.userRepo.GetByID(ctx, resetToken.UserID)
	if err != nil {
		return errors.Internal("failed to find user")
	}

	// Hash new password
	passwordHash, err := security.HashPassword(newPassword)
	if err != nil {
		return errors.Wrap(err, "failed to hash password")
	}

	// Update password
	user.PasswordHash = passwordHash
	user.UpdatedAt = time.Now()
	user.FailedLoginAttempts = 0 // Reset lockout
	user.LockedUntil = nil
	if err := uc.userRepo.Update(ctx, user); err != nil {
		return errors.Wrap(err, "failed to update password")
	}

	// Mark token as used
	if err := uc.passwordResetRepo.MarkUsed(ctx, resetToken.ID); err != nil {
		uc.logger.Error("failed to mark reset token as used",
			zap.Error(err),
			zap.String("tokenId", resetToken.ID.String()),
		)
	}

	// Revoke all refresh tokens
	if err := uc.refreshTokenRepo.RevokeAllForUser(ctx, user.ID); err != nil {
		uc.logger.Error("failed to revoke tokens after password reset",
			zap.Error(err),
			zap.String("userId", user.ID.String()),
		)
	}

	uc.logger.Info("password reset successfully",
		zap.String("userId", user.ID.String()),
	)

	return nil
}

// VerifyEmail verifies a user's email using a token.
func (uc *AuthUseCase) VerifyEmail(ctx context.Context, token string) error {
	// Hash and find token
	tokenHash := security.HashToken(token)
	verifyToken, err := uc.emailVerifyRepo.GetByHash(ctx, tokenHash)
	if err != nil {
		return errors.BadRequest("invalid or expired verification token")
	}

	// Check if token is valid
	if !verifyToken.IsValid() {
		return errors.BadRequest("verification token has expired or already been used")
	}

	// Get user
	user, err := uc.userRepo.GetByID(ctx, verifyToken.UserID)
	if err != nil {
		return errors.Internal("failed to find user")
	}

	// Update user
	now := time.Now()
	user.IsEmailVerified = true
	user.EmailVerifiedAt = &now
	user.UpdatedAt = now
	if err := uc.userRepo.Update(ctx, user); err != nil {
		return errors.Wrap(err, "failed to update user")
	}

	// Mark token as used
	if err := uc.emailVerifyRepo.MarkUsed(ctx, verifyToken.ID); err != nil {
		uc.logger.Error("failed to mark verification token as used",
			zap.Error(err),
			zap.String("tokenId", verifyToken.ID.String()),
		)
	}

	uc.logger.Info("email verified successfully",
		zap.String("userId", user.ID.String()),
	)

	return nil
}

// GetUserByID retrieves a user by ID.
func (uc *AuthUseCase) GetUserByID(ctx context.Context, userID uuid.UUID) (*domain.User, error) {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return nil, errors.NotFound("user", "id", userID.String())
	}

	// Clear sensitive data
	user.PasswordHash = ""

	return user, nil
}

// UpdateProfileInput represents the input for updating user profile.
type UpdateProfileInput struct {
	FirstName string `json:"firstName" validate:"omitempty,max=100"`
	LastName  string `json:"lastName" validate:"omitempty,max=100"`
	Phone     string `json:"phone" validate:"omitempty,max=20"`
}

// UpdateProfile updates a user's profile.
func (uc *AuthUseCase) UpdateProfile(ctx context.Context, userID uuid.UUID, input *UpdateProfileInput) (*domain.User, error) {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return nil, errors.NotFound("user", "id", userID.String())
	}

	// Update fields if provided
	if input.FirstName != "" {
		user.FirstName = strings.TrimSpace(input.FirstName)
	}
	if input.LastName != "" {
		user.LastName = strings.TrimSpace(input.LastName)
	}
	if input.Phone != "" {
		user.Phone = stringPtr(strings.TrimSpace(input.Phone))
	}

	user.UpdatedAt = time.Now()

	if err := uc.userRepo.Update(ctx, user); err != nil {
		return nil, errors.Wrap(err, "failed to update profile")
	}

	// Clear sensitive data
	user.PasswordHash = ""

	return user, nil
}

// ValidateToken validates an access token and returns the user.
func (uc *AuthUseCase) ValidateToken(ctx context.Context, accessToken string) (*domain.User, *security.JWTClaims, error) {
	claims, err := uc.jwtService.ValidateAccessToken(accessToken)
	if err != nil {
		return nil, nil, errors.Unauthorized("invalid or expired token")
	}

	user, err := uc.userRepo.GetByID(ctx, claims.UserID)
	if err != nil {
		return nil, nil, errors.Unauthorized("user not found")
	}

	if !user.IsActive {
		return nil, nil, errors.Unauthorized("user account is not active")
	}

	// Clear sensitive data
	user.PasswordHash = ""

	return user, claims, nil
}

// GetActiveSessions retrieves all active sessions for a user.
func (uc *AuthUseCase) GetActiveSessions(ctx context.Context, userID uuid.UUID) ([]*domain.RefreshToken, error) {
	return uc.refreshTokenRepo.GetActiveByUserID(ctx, userID)
}

// RevokeSession revokes a specific session.
func (uc *AuthUseCase) RevokeSession(ctx context.Context, userID uuid.UUID, tokenHash string) error {
	// Verify the token belongs to this user
	token, err := uc.refreshTokenRepo.GetByHash(ctx, tokenHash)
	if err != nil {
		return errors.NotFound("session", "token", tokenHash)
	}

	if token.UserID != userID {
		return errors.Forbidden("cannot revoke another user's session")
	}

	return uc.refreshTokenRepo.Revoke(ctx, tokenHash)
}

// ============================================================================
// Helper methods
// ============================================================================

// generateTokenPair generates access and refresh tokens.
func (uc *AuthUseCase) generateTokenPair(ctx context.Context, user *domain.User, ipAddress, userAgent string) (*domain.TokenPair, error) {
	accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, _, err := uc.jwtService.GenerateTokenPair(
		user.ID,
		user.Email,
		string(user.Role),
		user.RestaurantID,
	)
	if err != nil {
		return nil, err
	}

	// Store refresh token hash
	refreshTokenHash := security.HashToken(refreshToken)
	storedToken := &domain.RefreshToken{
		ID:        uuid.New(),
		UserID:    user.ID,
		TokenHash: refreshTokenHash,
		ExpiresAt: refreshExpiresAt,
		IPAddress: ipAddress,
		UserAgent: userAgent,
		CreatedAt: time.Now(),
	}

	// Check max active sessions
	activeCount, err := uc.refreshTokenRepo.CountActiveForUser(ctx, user.ID)
	if err == nil && activeCount >= uc.config.MaxActiveSessions {
		// Revoke oldest session
		tokens, tokErr := uc.refreshTokenRepo.GetActiveByUserID(ctx, user.ID)
		if tokErr != nil {
			uc.logger.Warn("failed to get active tokens for session limit", zap.Error(tokErr))
		}
		if len(tokens) > 0 {
			oldest := tokens[len(tokens)-1]
			if revokeErr := uc.refreshTokenRepo.Revoke(ctx, oldest.TokenHash); revokeErr != nil {
				uc.logger.Warn("failed to revoke oldest session token", zap.Error(revokeErr))
			}
		}
	}

	if err := uc.refreshTokenRepo.Create(ctx, storedToken); err != nil {
		return nil, fmt.Errorf("failed to store refresh token: %w", err)
	}

	return &domain.TokenPair{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
		ExpiresIn:    int64(time.Until(accessExpiresAt).Seconds()),
		TokenType:    "Bearer",
	}, nil
}

// checkLoginRateLimit checks if login is rate limited.
func (uc *AuthUseCase) checkLoginRateLimit(ctx context.Context, ipAddress, email string) error {
	since := time.Now().Add(-uc.config.LoginRateLimitWindow)

	// Check by IP
	ipCount, err := uc.loginAttemptRepo.CountFailedByIP(ctx, ipAddress, since)
	if err != nil {
		uc.logger.Error("failed to check IP rate limit", zap.Error(err))
	} else if ipCount >= uc.config.LoginRateLimit*2 { // More lenient for IP
		return errors.RateLimited("too many login attempts from this IP")
	}

	// Check by email
	emailCount, err := uc.loginAttemptRepo.CountFailedByEmail(ctx, email, since)
	if err != nil {
		uc.logger.Error("failed to check email rate limit", zap.Error(err))
	} else if emailCount >= uc.config.LoginRateLimit {
		return errors.RateLimited("too many login attempts for this account")
	}

	return nil
}

// recordLoginAttempt records a login attempt.
func (uc *AuthUseCase) recordLoginAttempt(ctx context.Context, email, ipAddress, userAgent string, success bool, reason string) {
	attempt := &domain.LoginAttempt{
		ID:          uuid.New(),
		Email:       email,
		IPAddress:   ipAddress,
		Success:     success,
		AttemptedAt: time.Now(),
		UserAgent:   userAgent,
	}
	if reason != "" {
		attempt.FailureReason = &reason
	}

	if err := uc.loginAttemptRepo.Create(ctx, attempt); err != nil {
		uc.logger.Error("failed to record login attempt", zap.Error(err))
	}
}

// incrementFailedLogin increments the failed login counter.
func (uc *AuthUseCase) incrementFailedLogin(ctx context.Context, userID uuid.UUID) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	user.FailedLoginAttempts++
	if user.FailedLoginAttempts >= uc.config.MaxLoginAttempts {
		lockUntil := time.Now().Add(uc.config.LockoutDuration)
		user.LockedUntil = &lockUntil
		uc.logger.Warn("account locked due to failed attempts",
			zap.String("userId", userID.String()),
			zap.Int("attempts", user.FailedLoginAttempts),
		)
	}
	user.UpdatedAt = time.Now()

	return uc.userRepo.Update(ctx, user)
}

// resetFailedLogin resets the failed login counter.
func (uc *AuthUseCase) resetFailedLogin(ctx context.Context, userID uuid.UUID) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	now := time.Now()
	user.FailedLoginAttempts = 0
	user.LockedUntil = nil
	user.LastLoginAt = &now
	user.UpdatedAt = now

	return uc.userRepo.Update(ctx, user)
}

// createEmailVerificationToken creates an email verification token.
func (uc *AuthUseCase) createEmailVerificationToken(ctx context.Context, userID uuid.UUID) error {
	// Invalidate existing tokens
	if err := uc.emailVerifyRepo.InvalidateAllForUser(ctx, userID); err != nil {
		uc.logger.Error("failed to invalidate existing verification tokens", zap.Error(err))
	}

	// Generate token
	token, tokenHash, err := security.GenerateSecureToken()
	if err != nil {
		return err
	}

	// Store token
	verifyToken := &domain.EmailVerificationToken{
		ID:        uuid.New(),
		UserID:    userID,
		TokenHash: tokenHash,
		ExpiresAt: time.Now().Add(uc.config.EmailVerifyExpiry),
		CreatedAt: time.Now(),
	}
	if err := uc.emailVerifyRepo.Create(ctx, verifyToken); err != nil {
		return err
	}

	// TODO: Send verification email
	uc.logger.Info("email verification token created",
		zap.String("userId", userID.String()),
		zap.String("token", token), // Remove in production
	)

	return nil
}

// ResendEmailVerification resends the email verification.
func (uc *AuthUseCase) ResendEmailVerification(ctx context.Context, userID uuid.UUID) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return errors.NotFound("user", "id", userID.String())
	}

	if user.IsEmailVerified {
		return errors.BadRequest("email is already verified")
	}

	return uc.createEmailVerificationToken(ctx, userID)
}

// CleanupExpiredTokens removes expired tokens (called by background job).
func (uc *AuthUseCase) CleanupExpiredTokens(ctx context.Context) error {
	var errs []error

	if count, err := uc.refreshTokenRepo.DeleteExpired(ctx); err != nil {
		errs = append(errs, fmt.Errorf("refresh tokens: %w", err))
	} else {
		uc.logger.Info("cleaned up expired refresh tokens", zap.Int64("count", count))
	}

	if count, err := uc.passwordResetRepo.DeleteExpired(ctx); err != nil {
		errs = append(errs, fmt.Errorf("password reset tokens: %w", err))
	} else {
		uc.logger.Info("cleaned up expired password reset tokens", zap.Int64("count", count))
	}

	if count, err := uc.emailVerifyRepo.DeleteExpired(ctx); err != nil {
		errs = append(errs, fmt.Errorf("email verification tokens: %w", err))
	} else {
		uc.logger.Info("cleaned up expired email verification tokens", zap.Int64("count", count))
	}

	before := time.Now().Add(-90 * 24 * time.Hour)
	if count, err := uc.loginAttemptRepo.DeleteOld(ctx, before); err != nil {
		errs = append(errs, fmt.Errorf("login attempts: %w", err))
	} else {
		uc.logger.Info("cleaned up old login attempts", zap.Int64("count", count))
	}

	if len(errs) > 0 {
		return fmt.Errorf("cleanup errors: %v", errs)
	}

	return nil
}

// stringPtr returns a pointer to the given string, or nil if empty.
func stringPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
