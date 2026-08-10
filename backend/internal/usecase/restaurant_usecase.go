// Package usecase implements the business logic layer.
package usecase

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// RestaurantUseCase implements restaurant business logic.
type RestaurantUseCase struct {
	restaurantRepo domain.RestaurantRepository
	userRepo       domain.UserRepository
	logger         *zap.Logger
}

// NewRestaurantUseCase creates a new RestaurantUseCase.
func NewRestaurantUseCase(
	restaurantRepo domain.RestaurantRepository,
	userRepo domain.UserRepository,
	logger *zap.Logger,
) *RestaurantUseCase {
	return &RestaurantUseCase{
		restaurantRepo: restaurantRepo,
		userRepo:       userRepo,
		logger:         logger,
	}
}

// CreateRestaurantInput represents input for creating a restaurant.
type CreateRestaurantInput struct {
	OwnerID           uuid.UUID `json:"ownerId" validate:"required"`
	Name              string    `json:"name" validate:"required,min=2,max=200"`
	Slug              string    `json:"slug" validate:"omitempty,max=50"`
	Description       string    `json:"description" validate:"max=2000"`
	Email             string    `json:"email" validate:"required,email"`
	Phone             string    `json:"phone" validate:"required,max=20"`
	Website           string    `json:"website" validate:"omitempty,url,max=255"`
	AddressLine1      string    `json:"addressLine1" validate:"required,max=255"`
	AddressLine2      string    `json:"addressLine2" validate:"max=255"`
	City              string    `json:"city" validate:"required,max=100"`
	State             string    `json:"state" validate:"required,max=100"`
	ZipCode           string    `json:"zipCode" validate:"required,max=20"`
	Country           string    `json:"country" validate:"required,len=2"`
	Latitude          *float64  `json:"latitude"`
	Longitude         *float64  `json:"longitude"`
	Timezone          string    `json:"timezone" validate:"required"`
	Currency          string    `json:"currency" validate:"required,len=3"`
	TaxRate           float64   `json:"taxRate" validate:"min=0,max=100"`
	ServiceChargeRate float64   `json:"serviceChargeRate" validate:"min=0,max=100"`
	SubscriptionTier  string    `json:"subscriptionTier" validate:"omitempty,oneof=FREE BASIC PREMIUM ENTERPRISE"`
}

// Create creates a new restaurant.
func (uc *RestaurantUseCase) Create(ctx context.Context, input *CreateRestaurantInput) (*domain.Restaurant, error) {
	// Validate owner exists and has correct role
	owner, err := uc.userRepo.GetByID(ctx, input.OwnerID)
	if err != nil {
		return nil, errors.Validation("ownerId", "owner not found")
	}
	if owner.Role != domain.RoleOwner && owner.Role != domain.RoleSuperAdmin {
		return nil, errors.Validation("ownerId", "user must have OWNER role")
	}

	// Generate slug if not provided
	slug := input.Slug
	if slug == "" {
		slug, err = uc.restaurantRepo.GenerateSlug(ctx, input.Name)
		if err != nil {
			return nil, errors.Wrap(err, "failed to generate slug")
		}
	} else {
		// Validate slug uniqueness
		exists, err := uc.restaurantRepo.SlugExists(ctx, slug, nil)
		if err != nil {
			return nil, errors.Wrap(err, "failed to check slug")
		}
		if exists {
			return nil, errors.Conflict("restaurant", "slug", slug)
		}
	}

	// Set subscription tier
	tier := domain.TierFree
	if input.SubscriptionTier != "" {
		tier = domain.SubscriptionTier(input.SubscriptionTier)
	}

	// Create restaurant
	restaurant := &domain.Restaurant{
		ID:          uuid.New(),
		OwnerID:     &input.OwnerID,
		Name:        strings.TrimSpace(input.Name),
		Slug:        slug,
		Description: strings.TrimSpace(input.Description),
		Email:       strings.ToLower(strings.TrimSpace(input.Email)),
		Phone:       strings.TrimSpace(input.Phone),
		Website:     strings.TrimSpace(input.Website),
		Address: domain.Address{
			Line1:   strings.TrimSpace(input.AddressLine1),
			Line2:   strings.TrimSpace(input.AddressLine2),
			City:    strings.TrimSpace(input.City),
			State:   strings.TrimSpace(input.State),
			ZipCode: strings.TrimSpace(input.ZipCode),
			Country: strings.ToUpper(strings.TrimSpace(input.Country)),
		},
		Timezone:            input.Timezone,
		Currency:            strings.ToUpper(input.Currency),
		TaxRate:             input.TaxRate,
		ServiceChargeRate:   input.ServiceChargeRate,
		SubscriptionTier:    tier,
		SubscriptionStatus:  domain.SubscriptionTrial,
		TableCount:          domain.GetTierLimits(tier).MaxTables,
		MaxStaffCount:       domain.GetTierLimits(tier).MaxStaff,
		IsActive:            true,
		OnboardingCompleted: false,
		OnboardingStep:      0,
		FeaturesEnabled:     domain.GetTierLimits(tier).Features,
		CreatedAt:           time.Now(),
		UpdatedAt:           time.Now(),
	}

	if input.Latitude != nil && input.Longitude != nil {
		restaurant.Location = &domain.Location{
			Latitude:  *input.Latitude,
			Longitude: *input.Longitude,
		}
	}

	// Set trial end date
	trialEnd := time.Now().Add(14 * 24 * time.Hour)
	restaurant.TrialEndsAt = &trialEnd

	if err := uc.restaurantRepo.Create(ctx, restaurant); err != nil {
		return nil, err
	}

	uc.logger.Info("restaurant created",
		zap.String("id", restaurant.ID.String()),
		zap.String("name", restaurant.Name),
		zap.String("slug", restaurant.Slug),
		zap.String("ownerId", restaurant.OwnerID.String()),
	)

	return restaurant, nil
}

// GetByID retrieves a restaurant by ID.
func (uc *RestaurantUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Restaurant, error) {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// Load related data
	settings, _ := uc.restaurantRepo.GetSettings(ctx, id) //nolint:errcheck // non-critical, best-effort enrichment
	restaurant.Settings = settings

	hours, _ := uc.restaurantRepo.GetBusinessHours(ctx, id) //nolint:errcheck // non-critical, best-effort enrichment
	restaurant.BusinessHours = hours

	return restaurant, nil
}

// GetBySlug retrieves a restaurant by slug.
func (uc *RestaurantUseCase) GetBySlug(ctx context.Context, slug string) (*domain.Restaurant, error) {
	restaurant, err := uc.restaurantRepo.GetBySlug(ctx, slug)
	if err != nil {
		return nil, err
	}

	// Load related data
	settings, _ := uc.restaurantRepo.GetSettings(ctx, restaurant.ID) //nolint:errcheck // non-critical, best-effort enrichment
	restaurant.Settings = settings

	hours, _ := uc.restaurantRepo.GetBusinessHours(ctx, restaurant.ID) //nolint:errcheck // non-critical, best-effort enrichment
	restaurant.BusinessHours = hours

	return restaurant, nil
}

// List retrieves restaurants with filters and pagination.
func (uc *RestaurantUseCase) List(ctx context.Context, filter *domain.RestaurantFilter) ([]*domain.Restaurant, int, error) {
	return uc.restaurantRepo.List(ctx, filter)
}

// GetByOwnerID retrieves all restaurants owned by a user.
func (uc *RestaurantUseCase) GetByOwnerID(ctx context.Context, ownerID uuid.UUID) ([]*domain.Restaurant, error) {
	return uc.restaurantRepo.GetByOwnerID(ctx, ownerID)
}

// GetUserRestaurants retrieves all restaurants a user has access to.
func (uc *RestaurantUseCase) GetUserRestaurants(ctx context.Context, userID uuid.UUID) ([]*domain.Restaurant, error) {
	return uc.restaurantRepo.GetUserRestaurants(ctx, userID)
}

// UpdateRestaurantInput represents input for updating a restaurant.
type UpdateRestaurantInput struct {
	Name              *string  `json:"name" validate:"omitempty,min=2,max=200"`
	Description       *string  `json:"description" validate:"omitempty,max=2000"`
	Email             *string  `json:"email" validate:"omitempty,email"`
	Phone             *string  `json:"phone" validate:"omitempty,max=20"`
	Website           *string  `json:"website" validate:"omitempty,url,max=255"`
	AddressLine1      *string  `json:"addressLine1" validate:"omitempty,max=255"`
	AddressLine2      *string  `json:"addressLine2" validate:"omitempty,max=255"`
	City              *string  `json:"city" validate:"omitempty,max=100"`
	State             *string  `json:"state" validate:"omitempty,max=100"`
	ZipCode           *string  `json:"zipCode" validate:"omitempty,max=20"`
	Country           *string  `json:"country" validate:"omitempty,len=2"`
	Latitude          *float64 `json:"latitude"`
	Longitude         *float64 `json:"longitude"`
	Timezone          *string  `json:"timezone"`
	Currency          *string  `json:"currency" validate:"omitempty,len=3"`
	TaxRate           *float64 `json:"taxRate" validate:"omitempty,min=0,max=100"`
	ServiceChargeRate *float64 `json:"serviceChargeRate" validate:"omitempty,min=0,max=100"`
	IsActive          *bool    `json:"isActive"`
}

// Update updates a restaurant.
func (uc *RestaurantUseCase) Update(ctx context.Context, id uuid.UUID, input *UpdateRestaurantInput) (*domain.Restaurant, error) { //nolint:gocyclo,gocognit
	restaurant, err := uc.restaurantRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// Apply updates
	if input.Name != nil {
		restaurant.Name = strings.TrimSpace(*input.Name)
	}
	if input.Description != nil {
		restaurant.Description = strings.TrimSpace(*input.Description)
	}
	if input.Email != nil {
		restaurant.Email = strings.ToLower(strings.TrimSpace(*input.Email))
	}
	if input.Phone != nil {
		restaurant.Phone = strings.TrimSpace(*input.Phone)
	}
	if input.Website != nil {
		restaurant.Website = strings.TrimSpace(*input.Website)
	}
	if input.AddressLine1 != nil {
		restaurant.Address.Line1 = strings.TrimSpace(*input.AddressLine1)
	}
	if input.AddressLine2 != nil {
		restaurant.Address.Line2 = strings.TrimSpace(*input.AddressLine2)
	}
	if input.City != nil {
		restaurant.Address.City = strings.TrimSpace(*input.City)
	}
	if input.State != nil {
		restaurant.Address.State = strings.TrimSpace(*input.State)
	}
	if input.ZipCode != nil {
		restaurant.Address.ZipCode = strings.TrimSpace(*input.ZipCode)
	}
	if input.Country != nil {
		restaurant.Address.Country = strings.ToUpper(strings.TrimSpace(*input.Country))
	}
	if input.Latitude != nil && input.Longitude != nil {
		restaurant.Location = &domain.Location{
			Latitude:  *input.Latitude,
			Longitude: *input.Longitude,
		}
	}
	if input.Timezone != nil {
		restaurant.Timezone = *input.Timezone
	}
	if input.Currency != nil {
		restaurant.Currency = strings.ToUpper(*input.Currency)
	}
	if input.TaxRate != nil {
		restaurant.TaxRate = *input.TaxRate
	}
	if input.ServiceChargeRate != nil {
		restaurant.ServiceChargeRate = *input.ServiceChargeRate
	}
	if input.IsActive != nil {
		restaurant.IsActive = *input.IsActive
	}

	restaurant.UpdatedAt = time.Now()

	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return nil, err
	}

	uc.logger.Info("restaurant updated",
		zap.String("id", restaurant.ID.String()),
		zap.String("name", restaurant.Name),
	)

	return restaurant, nil
}

// Delete soft-deletes a restaurant.
func (uc *RestaurantUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	err := uc.restaurantRepo.Delete(ctx, id)
	if err != nil {
		return err
	}

	uc.logger.Info("restaurant deleted", zap.String("id", id.String()))
	return nil
}

// UpdateSettings updates restaurant settings.
func (uc *RestaurantUseCase) UpdateSettings(ctx context.Context, restaurantID uuid.UUID, settings *domain.RestaurantSettings) error {
	// Verify restaurant exists
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	// Check feature availability based on tier
	if settings.EnableDelivery && !restaurant.HasFeature("delivery") {
		return errors.Forbidden("delivery feature requires PREMIUM tier or higher")
	}
	if settings.EnableLoyaltyProgram && !restaurant.HasFeature("loyalty_program") {
		return errors.Forbidden("loyalty program requires PREMIUM tier or higher")
	}
	if settings.APIKeyEnabled && !restaurant.HasFeature("api_access") {
		return errors.Forbidden("API access requires PREMIUM tier or higher")
	}
	if settings.CustomDomain != "" && !restaurant.HasFeature("custom_domain") {
		return errors.Forbidden("custom domain requires ENTERPRISE tier")
	}

	settings.RestaurantID = restaurantID
	settings.UpdatedAt = time.Now()

	return uc.restaurantRepo.UpdateSettings(ctx, settings)
}

// GetSettings retrieves restaurant settings.
func (uc *RestaurantUseCase) GetSettings(ctx context.Context, restaurantID uuid.UUID) (*domain.RestaurantSettings, error) {
	return uc.restaurantRepo.GetSettings(ctx, restaurantID)
}

// UpdateBusinessHours updates business hours for a restaurant.
func (uc *RestaurantUseCase) UpdateBusinessHours(ctx context.Context, restaurantID uuid.UUID, hours []domain.BusinessHour) error {
	// Verify restaurant exists
	if _, err := uc.restaurantRepo.GetByID(ctx, restaurantID); err != nil {
		return err
	}

	// Validate hours
	if len(hours) != 7 {
		return errors.Validation("businessHours", "must provide hours for all 7 days")
	}

	daysProvided := make(map[int]bool)
	for i := range hours {
		h := &hours[i]
		if h.DayOfWeek < 0 || h.DayOfWeek > 6 {
			return errors.Validation("dayOfWeek", fmt.Sprintf("invalid day of week: %d", h.DayOfWeek))
		}
		if daysProvided[h.DayOfWeek] {
			return errors.Validation("dayOfWeek", fmt.Sprintf("duplicate day of week: %d", h.DayOfWeek))
		}
		daysProvided[h.DayOfWeek] = true

		if h.IsOpen && h.OpenTime.After(h.CloseTime) {
			return errors.Validation("businessHours", fmt.Sprintf("open time must be before close time for %s", h.DayName()))
		}
	}

	return uc.restaurantRepo.SetBusinessHours(ctx, restaurantID, hours)
}

// GetBusinessHours retrieves business hours for a restaurant.
func (uc *RestaurantUseCase) GetBusinessHours(ctx context.Context, restaurantID uuid.UUID) ([]domain.BusinessHour, error) {
	return uc.restaurantRepo.GetBusinessHours(ctx, restaurantID)
}

// IsOpen checks if a restaurant is currently open.
func (uc *RestaurantUseCase) IsOpen(ctx context.Context, restaurantID uuid.UUID, checkTime time.Time) (bool, error) {
	return uc.restaurantRepo.IsOpen(ctx, restaurantID, checkTime)
}

// AssignStaffInput represents input for assigning staff.
type AssignStaffInput struct {
	UserID          uuid.UUID `json:"userId" validate:"required"`
	Role            string    `json:"role" validate:"required,oneof=MANAGER STAFF KITCHEN CASHIER"`
	CanManageOrders bool      `json:"canManageOrders"`
	CanManageMenu   bool      `json:"canManageMenu"`
	CanManageTables bool      `json:"canManageTables"`
	CanViewReports  bool      `json:"canViewReports"`
	Notes           string    `json:"notes"`
}

// AssignStaff assigns a user as staff to a restaurant.
func (uc *RestaurantUseCase) AssignStaff(ctx context.Context, restaurantID uuid.UUID, input *AssignStaffInput, assignedBy uuid.UUID) error {
	// Verify restaurant exists
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	// Security: verify the caller is the owner or a manager of THIS restaurant
	callerIsOwner := restaurant.OwnerID != nil && *restaurant.OwnerID == assignedBy
	if !callerIsOwner {
		callerStaff, _ := uc.restaurantRepo.GetStaffByUserID(ctx, restaurantID, assignedBy) //nolint:errcheck // checking membership
		if callerStaff == nil {
			return errors.Forbidden("you do not have access to manage staff for this restaurant")
		}
		// Managers cannot assign other managers (privilege escalation guard)
		if callerStaff.Role != domain.StaffRoleManager {
			return errors.Forbidden("only managers and owners can assign staff")
		}
		if input.Role == string(domain.StaffRoleManager) {
			return errors.Forbidden("managers cannot assign the MANAGER role; only owners can")
		}
	}

	// Check staff limit
	currentCount, err := uc.restaurantRepo.CountStaff(ctx, restaurantID)
	if err != nil {
		return err
	}
	if !restaurant.CanAddStaff(currentCount) {
		return errors.Forbidden(fmt.Sprintf("staff limit reached for %s tier", restaurant.SubscriptionTier))
	}

	// Verify user exists
	user, err := uc.userRepo.GetByID(ctx, input.UserID)
	if err != nil {
		return errors.Validation("userId", "user not found")
	}

	// Check if already assigned
	existing, _ := uc.restaurantRepo.GetStaffByUserID(ctx, restaurantID, input.UserID) //nolint:errcheck // checking existence only
	if existing != nil {
		return errors.Conflict("staff", "userId", input.UserID.String())
	}

	staff := &domain.RestaurantStaff{
		RestaurantID:    restaurantID,
		UserID:          input.UserID,
		Role:            domain.StaffRole(input.Role),
		CanManageOrders: input.CanManageOrders,
		CanManageMenu:   input.CanManageMenu,
		CanManageTables: input.CanManageTables,
		CanViewReports:  input.CanViewReports,
		Notes:           input.Notes,
		AssignedBy:      &assignedBy,
	}

	if err := uc.restaurantRepo.AssignStaff(ctx, staff); err != nil {
		return err
	}

	// Update user's restaurant_id if they don't have one
	if user.RestaurantID == nil {
		user.RestaurantID = &restaurantID
		user.UpdatedAt = time.Now()
		_ = uc.userRepo.Update(ctx, user) //nolint:errcheck // best-effort, non-critical
	}

	uc.logger.Info("staff assigned",
		zap.String("restaurantId", restaurantID.String()),
		zap.String("userId", input.UserID.String()),
		zap.String("role", input.Role),
	)

	return nil
}

// UpdateStaff updates a staff assignment.
func (uc *RestaurantUseCase) UpdateStaff(ctx context.Context, restaurantID, userID uuid.UUID, input *AssignStaffInput) error {
	existing, err := uc.restaurantRepo.GetStaffByUserID(ctx, restaurantID, userID)
	if err != nil {
		return err
	}
	if existing == nil {
		return errors.NotFound("staff", "userId", userID.String())
	}

	existing.Role = domain.StaffRole(input.Role)
	existing.CanManageOrders = input.CanManageOrders
	existing.CanManageMenu = input.CanManageMenu
	existing.CanManageTables = input.CanManageTables
	existing.CanViewReports = input.CanViewReports
	existing.Notes = input.Notes

	return uc.restaurantRepo.UpdateStaff(ctx, existing)
}

// RemoveStaff removes a staff assignment.
func (uc *RestaurantUseCase) RemoveStaff(ctx context.Context, restaurantID, userID uuid.UUID) error {
	err := uc.restaurantRepo.RemoveStaff(ctx, restaurantID, userID)
	if err != nil {
		return err
	}

	uc.logger.Info("staff removed",
		zap.String("restaurantId", restaurantID.String()),
		zap.String("userId", userID.String()),
	)

	return nil
}

// GetStaff retrieves all staff for a restaurant.
func (uc *RestaurantUseCase) GetStaff(ctx context.Context, restaurantID uuid.UUID) ([]*domain.RestaurantStaff, error) {
	return uc.restaurantRepo.GetStaff(ctx, restaurantID)
}

// CanUserAccessRestaurant checks if a user can access a restaurant.
func (uc *RestaurantUseCase) CanUserAccessRestaurant(ctx context.Context, userID, restaurantID uuid.UUID, user *domain.User) (bool, error) {
	// Super admin can access all
	if user.Role == domain.RoleSuperAdmin {
		return true, nil
	}

	// Check ownership
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return false, err
	}
	if restaurant.OwnerID != nil && *restaurant.OwnerID == userID {
		return true, nil
	}

	// Check staff assignment
	return uc.restaurantRepo.CanUserAccessRestaurant(ctx, userID, restaurantID)
}

// UpgradeSubscription upgrades a restaurant's subscription tier.
func (uc *RestaurantUseCase) UpgradeSubscription(ctx context.Context, restaurantID uuid.UUID, tier domain.SubscriptionTier, expiresAt time.Time) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	restaurant.SubscriptionTier = tier
	restaurant.SubscriptionStatus = domain.SubscriptionActive
	restaurant.SubscriptionExpiresAt = &expiresAt
	restaurant.TrialEndsAt = nil

	// Update limits based on new tier
	limits := domain.GetTierLimits(tier)
	restaurant.TableCount = limits.MaxTables
	restaurant.MaxStaffCount = limits.MaxStaff
	restaurant.FeaturesEnabled = limits.Features

	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	uc.logger.Info("subscription upgraded",
		zap.String("restaurantId", restaurantID.String()),
		zap.String("tier", string(tier)),
	)

	return nil
}

// CompleteOnboarding marks onboarding as complete.
func (uc *RestaurantUseCase) CompleteOnboarding(ctx context.Context, restaurantID uuid.UUID) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	restaurant.OnboardingCompleted = true
	restaurant.UpdatedAt = time.Now()

	return uc.restaurantRepo.Update(ctx, restaurant)
}

// UpdateOnboardingStep updates the current onboarding step.
func (uc *RestaurantUseCase) UpdateOnboardingStep(ctx context.Context, restaurantID uuid.UUID, step int) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	restaurant.OnboardingStep = step
	restaurant.UpdatedAt = time.Now()

	return uc.restaurantRepo.Update(ctx, restaurant)
}

// UpdateLogo updates the restaurant logo.
func (uc *RestaurantUseCase) UpdateLogo(ctx context.Context, restaurantID uuid.UUID, logoURL string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	restaurant.LogoURL = logoURL
	restaurant.UpdatedAt = time.Now()

	return uc.restaurantRepo.Update(ctx, restaurant)
}

// UpdateCoverImage updates the restaurant cover image.
func (uc *RestaurantUseCase) UpdateCoverImage(ctx context.Context, restaurantID uuid.UUID, coverURL string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	restaurant.CoverImageURL = coverURL
	restaurant.UpdatedAt = time.Now()

	return uc.restaurantRepo.Update(ctx, restaurant)
}
