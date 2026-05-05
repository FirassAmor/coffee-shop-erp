package usecase

import (
	"context"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	restaurantStatusSuspended = "suspended"
	restaurantStatusActive    = "active"
)

// AdminUseCase handles super admin business logic.
type AdminUseCase struct {
	adminRepo         domain.AdminRepository
	restaurantRepo    domain.RestaurantRepository
	userRepo          domain.UserRepository
	subscriptionRepo  domain.SubscriptionRepository
	impersonationRepo domain.ImpersonationRepository
	auditRepo         domain.AuditRepository
	jwtService        *security.JWTService
	log               *zap.Logger
}

// NewAdminUseCase creates a new AdminUseCase.
func NewAdminUseCase(
	adminRepo domain.AdminRepository,
	restaurantRepo domain.RestaurantRepository,
	userRepo domain.UserRepository,
	subscriptionRepo domain.SubscriptionRepository,
	impersonationRepo domain.ImpersonationRepository,
	auditRepo domain.AuditRepository,
	jwtService *security.JWTService,
	log *zap.Logger,
) *AdminUseCase {
	return &AdminUseCase{
		adminRepo:         adminRepo,
		restaurantRepo:    restaurantRepo,
		userRepo:          userRepo,
		subscriptionRepo:  subscriptionRepo,
		impersonationRepo: impersonationRepo,
		auditRepo:         auditRepo,
		jwtService:        jwtService,
		log:               log,
	}
}

// AdminLoginResult contains the result of an admin login.
type AdminLoginResult struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expiresAt"`
	Admin     AdminInfo `json:"admin"`
}

// AdminInfo contains admin user information for responses.
type AdminInfo struct {
	ID       uuid.UUID `json:"id"`
	Email    string    `json:"email"`
	FullName string    `json:"fullName"`
}

// AdminLogin authenticates an admin user and returns a JWT token.
func (uc *AdminUseCase) AdminLogin(ctx context.Context, email, password, ipAddress, userAgent string) (*AdminLoginResult, error) {
	admin, err := uc.adminRepo.GetByEmail(ctx, email)
	if err != nil {
		return nil, errors.InvalidCredentials()
	}

	if !admin.IsActive {
		return nil, errors.Forbidden("admin account is disabled")
	}

	if checkErr := security.CheckPassword(password, admin.PasswordHash); checkErr != nil {
		return nil, errors.InvalidCredentials()
	}

	token, expiresAt, err := uc.jwtService.GenerateAdminToken(admin.ID, admin.Email)
	if err != nil {
		return nil, errors.Internal("failed to generate admin token")
	}

	// Update last login (fire and forget)
	go func() {
		bgCtx := context.Background()
		if err := uc.adminRepo.UpdateLastLogin(bgCtx, admin.ID); err != nil {
			uc.log.Error("failed to update admin last login", zap.Error(err))
		}
	}()

	// Audit log
	uc.logAudit(ctx, &admin.ID, "admin.login", "USER", &admin.ID, nil, nil, ipAddress, userAgent)

	return &AdminLoginResult{
		Token:     token,
		ExpiresAt: expiresAt,
		Admin: AdminInfo{
			ID:       admin.ID,
			Email:    admin.Email,
			FullName: admin.FullName,
		},
	}, nil
}

// ════════════════════════════════════════════
// Restaurant Management
// ════════════════════════════════════════════

// RestaurantListItem represents a restaurant in list views.
type RestaurantListItem struct {
	ID                 uuid.UUID  `json:"id"`
	Name               string     `json:"name"`
	Slug               string     `json:"slug"`
	Type               string     `json:"type"`
	Status             string     `json:"status"`
	OwnerEmail         string     `json:"ownerEmail"`
	OwnerName          string     `json:"ownerName"`
	SubscriptionPlan   string     `json:"subscriptionPlan"`
	SubscriptionStatus string     `json:"subscriptionStatus"`
	ActiveFrom         *time.Time `json:"activeFrom,omitempty"`
	ActiveUntil        *time.Time `json:"activeUntil,omitempty"`
	CreatedAt          time.Time  `json:"createdAt"`
}

// RestaurantDetail represents a detailed restaurant view for admins.
type RestaurantDetail struct {
	Restaurant   *domain.Restaurant   `json:"restaurant"`
	Owner        *domain.User         `json:"owner"`
	Subscription *domain.Subscription `json:"subscription"`
	StaffCount   int                  `json:"staffCount"`
}

// ListRestaurants retrieves all restaurants with pagination.
func (uc *AdminUseCase) ListRestaurants(ctx context.Context, filter *domain.RestaurantFilter) ([]*RestaurantListItem, int, error) {
	restaurants, total, err := uc.restaurantRepo.List(ctx, filter)
	if err != nil {
		return nil, 0, err
	}

	items := make([]*RestaurantListItem, 0, len(restaurants))
	for _, r := range restaurants {
		var ownerEmail, ownerName string
		if r.OwnerID != nil {
			owner, err := uc.userRepo.GetByID(ctx, *r.OwnerID)
			if err != nil {
				uc.log.Warn("failed to get restaurant owner", zap.String("restaurant_id", r.ID.String()), zap.Error(err))
			} else {
				ownerEmail = owner.Email
				ownerName = owner.FullName()
			}
		}

		sub, subErr := uc.subscriptionRepo.GetByRestaurantID(ctx, r.ID)
		if subErr != nil {
			uc.log.Warn("failed to get subscription for restaurant", zap.Error(subErr))
		}
		planName := string(r.SubscriptionTier)
		subStatus := string(r.SubscriptionStatus)
		if sub != nil {
			subStatus = sub.Status
			if sub.Plan != nil {
				planName = sub.Plan.DisplayName
			}
		}

		items = append(items, &RestaurantListItem{
			ID:                 r.ID,
			Name:               r.Name,
			Slug:               r.Slug,
			Type:               r.Type,
			Status:             r.Status,
			OwnerEmail:         ownerEmail,
			OwnerName:          ownerName,
			SubscriptionPlan:   planName,
			SubscriptionStatus: subStatus,
			ActiveFrom:         r.ActiveFrom,
			ActiveUntil:        r.ActiveUntil,
			CreatedAt:          r.CreatedAt,
		})
	}

	return items, total, nil
}

// GetRestaurant retrieves detailed information about a restaurant.
func (uc *AdminUseCase) GetRestaurant(ctx context.Context, restaurantID uuid.UUID) (*RestaurantDetail, error) {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return nil, err
	}

	var owner *domain.User
	if restaurant.OwnerID != nil {
		ownerUser, ownerErr := uc.userRepo.GetByID(ctx, *restaurant.OwnerID)
		if ownerErr != nil {
			uc.log.Warn("failed to get restaurant owner", zap.Error(ownerErr))
		} else {
			owner = ownerUser
		}
	}
	// If no owner_id, try to find OWNER from restaurant_staff
	if owner == nil {
		staff, err := uc.restaurantRepo.GetStaff(ctx, restaurantID)
		if err == nil {
			for _, s := range staff {
				if s.Role == domain.StaffRoleOwner && s.User != nil {
					owner = s.User
					break
				}
			}
		}
	}

	sub, subErr := uc.subscriptionRepo.GetByRestaurantID(ctx, restaurantID)
	if subErr != nil {
		uc.log.Warn("failed to get subscription", zap.Error(subErr))
	}
	staffCount, staffCountErr := uc.restaurantRepo.CountStaff(ctx, restaurantID)
	if staffCountErr != nil {
		uc.log.Warn("failed to get staff count", zap.Error(staffCountErr))
	}

	return &RestaurantDetail{
		Restaurant:   restaurant,
		Owner:        owner,
		Subscription: sub,
		StaffCount:   staffCount,
	}, nil
}

// AdminCreateRestaurantInput contains the input for creating a restaurant from the admin panel.
type AdminCreateRestaurantInput struct {
	Name         string `json:"name"`
	Type         string `json:"type"`
	Phone        string `json:"phone"`
	Email        string `json:"email"`
	AddressLine1 string `json:"addressLine1"`
	AddressLine2 string `json:"addressLine2"`
	City         string `json:"city"`
	State        string `json:"state"`
	ZipCode      string `json:"zipCode"`
	Country      string `json:"country"`
	Timezone     string `json:"timezone"`
	Currency     string `json:"currency"`
	Description  string `json:"description"`
	Website      string `json:"website"`
	LogoURL      string `json:"logoUrl"`
}

// CreateRestaurant creates a new restaurant from the admin panel.
func (uc *AdminUseCase) CreateRestaurant(ctx context.Context, adminID uuid.UUID, input *AdminCreateRestaurantInput, ipAddress, userAgent string) (*domain.Restaurant, error) {
	// Check for duplicate name
	exists, err := uc.restaurantRepo.NameExists(ctx, input.Name)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, errors.Conflict("restaurant", "name", input.Name)
	}

	// Generate slug
	slug, err := uc.restaurantRepo.GenerateSlug(ctx, input.Name)
	if err != nil {
		return nil, errors.Wrap(err, "failed to generate slug")
	}

	restaurantType := input.Type
	if restaurantType == "" {
		restaurantType = "coffee_shop"
	}

	tier := domain.TierFree
	restaurant := &domain.Restaurant{
		ID:   uuid.New(),
		Name: strings.TrimSpace(input.Name),
		Slug: slug,
		Type: restaurantType,
		Address: domain.Address{
			Line1:   strings.TrimSpace(input.AddressLine1),
			Line2:   strings.TrimSpace(input.AddressLine2),
			City:    strings.TrimSpace(input.City),
			State:   strings.TrimSpace(input.State),
			ZipCode: strings.TrimSpace(input.ZipCode),
			Country: strings.ToUpper(strings.TrimSpace(input.Country)),
		},
		Email:              strings.ToLower(strings.TrimSpace(input.Email)),
		Phone:              strings.TrimSpace(input.Phone),
		Website:            strings.TrimSpace(input.Website),
		Description:        strings.TrimSpace(input.Description),
		LogoURL:            input.LogoURL,
		Timezone:           input.Timezone,
		Currency:           strings.ToUpper(input.Currency),
		SubscriptionTier:   tier,
		SubscriptionStatus: domain.SubscriptionTrial,
		TableCount:         domain.GetTierLimits(tier).MaxTables,
		MaxStaffCount:      domain.GetTierLimits(tier).MaxStaff,
		Status:             restaurantStatusActive,
		IsActive:           true,
		FeaturesEnabled:    domain.GetTierLimits(tier).Features,
		CreatedAt:          time.Now(),
		UpdatedAt:          time.Now(),
	}

	if err := uc.restaurantRepo.Create(ctx, restaurant); err != nil {
		return nil, err
	}

	afterState := map[string]interface{}{
		"id":   restaurant.ID.String(),
		"name": restaurant.Name,
		"type": restaurant.Type,
	}
	uc.logAudit(ctx, &adminID, "restaurant.create", "RESTAURANT", &restaurant.ID, nil, afterState, ipAddress, userAgent)

	return restaurant, nil
}

// AdminUpdateRestaurantInput contains partial update data for a restaurant.
type AdminUpdateRestaurantInput struct {
	Name         *string `json:"name"`
	Type         *string `json:"type"`
	Phone        *string `json:"phone"`
	Email        *string `json:"email"`
	AddressLine1 *string `json:"addressLine1"`
	AddressLine2 *string `json:"addressLine2"`
	City         *string `json:"city"`
	State        *string `json:"state"`
	ZipCode      *string `json:"zipCode"`
	Country      *string `json:"country"`
	Description  *string `json:"description"`
	Website      *string `json:"website"`
	LogoURL      *string `json:"logoUrl"`
}

// UpdateRestaurant performs a partial update of a restaurant from the admin panel.
func (uc *AdminUseCase) UpdateRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, input *AdminUpdateRestaurantInput, ipAddress, userAgent string) error { //nolint:gocyclo,gocognit
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{"name": restaurant.Name, "type": restaurant.Type}

	if input.Name != nil {
		restaurant.Name = strings.TrimSpace(*input.Name)
		// Regenerate slug when name changes
		slug, err := uc.restaurantRepo.GenerateSlug(ctx, restaurant.Name)
		if err == nil {
			restaurant.Slug = slug
		}
	}
	if input.Type != nil {
		restaurant.Type = *input.Type
	}
	if input.Phone != nil {
		restaurant.Phone = strings.TrimSpace(*input.Phone)
	}
	if input.Email != nil {
		restaurant.Email = strings.ToLower(strings.TrimSpace(*input.Email))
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
	if input.Description != nil {
		restaurant.Description = strings.TrimSpace(*input.Description)
	}
	if input.Website != nil {
		restaurant.Website = strings.TrimSpace(*input.Website)
	}
	if input.LogoURL != nil {
		restaurant.LogoURL = *input.LogoURL
	}

	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{"name": restaurant.Name, "type": restaurant.Type}
	uc.logAudit(ctx, &adminID, "restaurant.update", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// SuspendRestaurant suspends a restaurant.
func (uc *AdminUseCase) SuspendRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, reason, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	if restaurant.Status == restaurantStatusSuspended {
		return errors.BadRequest("restaurant is already suspended")
	}

	beforeState := map[string]interface{}{"status": restaurant.Status}

	restaurant.Status = restaurantStatusSuspended
	restaurant.IsActive = false
	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{"status": restaurantStatusSuspended, "reason": reason}
	uc.logAudit(ctx, &adminID, "restaurant.suspend", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// ActivateRestaurant activates a suspended restaurant.
func (uc *AdminUseCase) ActivateRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	if restaurant.Status == restaurantStatusActive {
		return errors.BadRequest("restaurant is already active")
	}

	beforeState := map[string]interface{}{"status": restaurant.Status}

	restaurant.Status = restaurantStatusActive
	restaurant.IsActive = true
	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{"status": restaurantStatusActive}
	uc.logAudit(ctx, &adminID, "restaurant.activate", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// DeleteRestaurant soft-deletes a restaurant.
func (uc *AdminUseCase) DeleteRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{"status": restaurant.Status, "name": restaurant.Name}

	if err := uc.restaurantRepo.Delete(ctx, restaurantID); err != nil {
		return err
	}

	afterState := map[string]interface{}{"status": "deleted"}
	uc.logAudit(ctx, &adminID, "restaurant.delete", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// ════════════════════════════════════════════
// Subscription Management
// ════════════════════════════════════════════

// UpdateSubscription updates a restaurant's subscription plan.
func (uc *AdminUseCase) UpdateSubscription(ctx context.Context, adminID, restaurantID, planID uuid.UUID, status, ipAddress, userAgent string) error {
	plan, err := uc.subscriptionRepo.GetPlanByID(ctx, planID)
	if err != nil {
		return err
	}

	sub, err := uc.subscriptionRepo.GetByRestaurantID(ctx, restaurantID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{
		"planId": sub.PlanID.String(),
		"status": sub.Status,
	}

	sub.PlanID = plan.ID
	if status != "" {
		sub.Status = status
	}
	now := time.Now()
	sub.CurrentPeriodStart = now
	periodEnd := now.AddDate(0, 1, 0)
	sub.CurrentPeriodEnd = &periodEnd

	if err := uc.subscriptionRepo.Update(ctx, sub); err != nil {
		return err
	}

	afterState := map[string]interface{}{
		"planId":   plan.ID.String(),
		"planName": plan.Name,
		"status":   sub.Status,
	}
	uc.logAudit(ctx, &adminID, "subscription.update", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// GetSubscriptionPlans retrieves all subscription plans.
func (uc *AdminUseCase) GetSubscriptionPlans(ctx context.Context) ([]*domain.SubscriptionPlan, error) {
	return uc.subscriptionRepo.ListPlans(ctx)
}

// ════════════════════════════════════════════
// Staff Management
// ════════════════════════════════════════════

// StaffMember represents a staff member in admin views.
type StaffMember struct {
	ID        uuid.UUID `json:"id"`
	Email     string    `json:"email"`
	FirstName string    `json:"firstName"`
	LastName  string    `json:"lastName"`
	Role      string    `json:"role"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"createdAt"`
}

// ListStaff retrieves staff members for a restaurant.
func (uc *AdminUseCase) ListStaff(ctx context.Context, restaurantID uuid.UUID) ([]*StaffMember, error) {
	staff, err := uc.restaurantRepo.GetStaff(ctx, restaurantID)
	if err != nil {
		return nil, err
	}

	members := make([]*StaffMember, 0, len(staff))
	for _, s := range staff {
		user, err := uc.userRepo.GetByID(ctx, s.UserID)
		if err != nil {
			uc.log.Warn("failed to get staff user", zap.String("user_id", s.UserID.String()), zap.Error(err))
			continue
		}

		members = append(members, &StaffMember{
			ID:        user.ID,
			Email:     user.Email,
			FirstName: user.FirstName,
			LastName:  user.LastName,
			Role:      string(s.Role),
			Status:    map[bool]string{true: "active", false: "inactive"}[user.IsActive],
			CreatedAt: s.CreatedAt,
		})
	}

	return members, nil
}

// AddStaff adds a staff member to a restaurant.
func (uc *AdminUseCase) AddStaff(ctx context.Context, adminID, restaurantID uuid.UUID, email string, role domain.StaffRole, ipAddress, userAgent string) error {
	user, err := uc.userRepo.GetByEmail(ctx, email)
	if err != nil {
		return errors.NotFound("user", "email", email)
	}

	now := time.Now()
	staff := &domain.RestaurantStaff{
		ID:           uuid.New(),
		RestaurantID: restaurantID,
		UserID:       user.ID,
		Role:         role,
		AssignedAt:   now,
		CreatedAt:    now,
		UpdatedAt:    now,
	}

	if err := uc.restaurantRepo.AssignStaff(ctx, staff); err != nil {
		return err
	}

	// If assigning OWNER role, also update restaurants.owner_id for backward compat
	if role == domain.StaffRoleOwner {
		restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
		if err == nil {
			restaurant.OwnerID = &user.ID
			if updateErr := uc.restaurantRepo.Update(ctx, restaurant); updateErr != nil {
				uc.log.Warn("failed to update restaurant owner_id", zap.Error(updateErr))
			}
		}
	}

	// Sync users.restaurant_id so JWT/tenant middleware can resolve it on next login.
	// Set on first assignment, or upgrade when assigning the OWNER role.
	if user.RestaurantID == nil || role == domain.StaffRoleOwner {
		user.RestaurantID = &restaurantID
		if err := uc.userRepo.Update(ctx, user); err != nil {
			uc.log.Warn("failed to sync user restaurant_id on staff add", zap.Error(err))
		}
	}

	afterState := map[string]interface{}{
		"userId": user.ID.String(),
		"email":  email,
		"role":   string(role),
	}
	uc.logAudit(ctx, &adminID, "staff.add", "RESTAURANT", &restaurantID, nil, afterState, ipAddress, userAgent)

	return nil
}

// RemoveStaff removes a staff member from a restaurant.
func (uc *AdminUseCase) RemoveStaff(ctx context.Context, adminID, restaurantID, userID uuid.UUID, ipAddress, userAgent string) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{
		"userId": userID.String(),
		"email":  user.Email,
	}

	if err := uc.restaurantRepo.RemoveStaff(ctx, restaurantID, userID); err != nil {
		return err
	}

	// If the removed restaurant was the user's primary, point users.restaurant_id at
	// another assignment if any exist, otherwise clear it.
	if user.RestaurantID != nil && *user.RestaurantID == restaurantID {
		remaining, _ := uc.restaurantRepo.GetUserRestaurants(ctx, userID)
		if len(remaining) > 0 {
			rid := remaining[0].ID
			user.RestaurantID = &rid
		} else {
			user.RestaurantID = nil
		}
		if err := uc.userRepo.Update(ctx, user); err != nil {
			uc.log.Warn("failed to sync user restaurant_id on staff remove", zap.Error(err))
		}
	}

	uc.logAudit(ctx, &adminID, "staff.remove", "RESTAURANT", &restaurantID, beforeState, nil, ipAddress, userAgent)

	return nil
}

// ChangeStaffRole changes a staff member's role.
func (uc *AdminUseCase) ChangeStaffRole(ctx context.Context, adminID, restaurantID, userID uuid.UUID, newRole domain.StaffRole, ipAddress, userAgent string) error {
	staff, err := uc.restaurantRepo.GetStaffByUserID(ctx, restaurantID, userID)
	if err != nil {
		return errors.NotFound("staff member")
	}

	beforeState := map[string]interface{}{"role": string(staff.Role)}

	staff.Role = newRole
	if err := uc.restaurantRepo.UpdateStaff(ctx, staff); err != nil {
		return err
	}

	afterState := map[string]interface{}{"role": string(newRole)}
	uc.logAudit(ctx, &adminID, "staff.change_role", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// ════════════════════════════════════════════
// User Management
// ════════════════════════════════════════════

// AdminUserListItem represents a user in the admin user list.
type AdminUserListItem struct {
	ID              uuid.UUID  `json:"id"`
	Email           string     `json:"email"`
	FirstName       string     `json:"firstName"`
	LastName        string     `json:"lastName"`
	Role            string     `json:"role"`
	Status          string     `json:"status"`
	IsActive        bool       `json:"isActive"`
	RestaurantCount int        `json:"restaurantCount"`
	CreatedAt       time.Time  `json:"createdAt"`
	LastLoginAt     *time.Time `json:"lastLoginAt,omitempty"`
}

// AdminUserDetail represents a detailed user view.
type AdminUserDetail struct {
	User        *AdminUserView              `json:"user"`
	Restaurants []*UserRestaurantAssignment `json:"restaurants"`
}

// AdminUserView is a camelCase DTO for a user in admin responses.
type AdminUserView struct {
	ID          string     `json:"id"`
	Email       string     `json:"email"`
	FirstName   string     `json:"firstName"`
	LastName    string     `json:"lastName"`
	Phone       *string    `json:"phone,omitempty"`
	Role        string     `json:"role"`
	Status      string     `json:"status"`
	IsActive    bool       `json:"isActive"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
	LastLoginAt *time.Time `json:"lastLoginAt,omitempty"`
}

// UserRestaurantAssignment represents a user's restaurant assignment.
type UserRestaurantAssignment struct {
	RestaurantID   uuid.UUID `json:"restaurantId"`
	RestaurantName string    `json:"restaurantName"`
	Role           string    `json:"role"`
}

// ListUsers retrieves users with pagination and filters.
func (uc *AdminUseCase) ListUsers(ctx context.Context, filter domain.UserFilter) ([]*AdminUserListItem, int, error) {
	users, total, err := uc.userRepo.List(ctx, filter)
	if err != nil {
		return nil, 0, err
	}

	items := make([]*AdminUserListItem, 0, len(users))
	for _, u := range users {
		// Count restaurants assigned to this user
		restaurants, restErr := uc.restaurantRepo.GetUserRestaurants(ctx, u.ID)
		if restErr != nil {
			uc.log.Warn("failed to get user restaurants", zap.Error(restErr))
		}
		restaurantCount := len(restaurants)

		items = append(items, &AdminUserListItem{
			ID:              u.ID,
			Email:           u.Email,
			FirstName:       u.FirstName,
			LastName:        u.LastName,
			Role:            string(u.Role),
			Status:          string(u.Status),
			IsActive:        u.IsActive,
			RestaurantCount: restaurantCount,
			CreatedAt:       u.CreatedAt,
			LastLoginAt:     u.LastLoginAt,
		})
	}

	return items, total, nil
}

// GetUser retrieves a user's details including restaurant assignments.
func (uc *AdminUseCase) GetUser(ctx context.Context, userID uuid.UUID) (*AdminUserDetail, error) {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	// Get restaurant assignments from restaurant_staff
	restaurants, restErr := uc.restaurantRepo.GetUserRestaurants(ctx, userID)
	if restErr != nil {
		uc.log.Warn("failed to get user restaurants", zap.Error(restErr))
	}
	var assignments []*UserRestaurantAssignment
	for _, r := range restaurants {
		staff, staffErr := uc.restaurantRepo.GetStaffByUserID(ctx, r.ID, userID)
		if staffErr != nil {
			uc.log.Warn("failed to get staff assignment", zap.Error(staffErr))
		}
		role := "OWNER" // fallback if user is the owner
		if staff != nil {
			role = string(staff.Role)
		}
		assignments = append(assignments, &UserRestaurantAssignment{
			RestaurantID:   r.ID,
			RestaurantName: r.Name,
			Role:           role,
		})
	}

	return &AdminUserDetail{
		User: &AdminUserView{
			ID:          user.ID.String(),
			Email:       user.Email,
			FirstName:   user.FirstName,
			LastName:    user.LastName,
			Phone:       user.Phone,
			Role:        string(user.Role),
			Status:      string(user.Status),
			IsActive:    user.IsActive,
			CreatedAt:   user.CreatedAt,
			UpdatedAt:   user.UpdatedAt,
			LastLoginAt: user.LastLoginAt,
		},
		Restaurants: assignments,
	}, nil
}

// CreateUserInput contains the input for creating a user from the admin panel.
type CreateUserInput struct {
	Email     string `json:"email"`
	Password  string `json:"password"`
	FirstName string `json:"firstName"`
	LastName  string `json:"lastName"`
	Phone     string `json:"phone"`
	Role      string `json:"role"`
}

// CreateUser creates a new user from the admin panel.
func (uc *AdminUseCase) CreateUser(ctx context.Context, adminID uuid.UUID, input *CreateUserInput, ipAddress, userAgent string) (*domain.User, error) {
	email := strings.ToLower(strings.TrimSpace(input.Email))

	// If creating a super_admin, use admin_users table
	if input.Role == "super_admin" {
		// Check uniqueness across both tables
		adminExists, adminExErr := uc.adminRepo.ExistsByEmail(ctx, email)
		if adminExErr != nil {
			return nil, errors.Wrap(adminExErr, "failed to check admin existence")
		}
		if adminExists {
			return nil, errors.Conflict("user", "email", email)
		}
		userExists, userExErr := uc.userRepo.ExistsByEmail(ctx, email)
		if userExErr != nil {
			return nil, errors.Wrap(userExErr, "failed to check user existence")
		}
		if userExists {
			return nil, errors.Conflict("user", "email", email)
		}

		hash, err := security.HashPassword(input.Password)
		if err != nil {
			return nil, errors.Internal("failed to hash password")
		}

		admin := &domain.AdminUser{
			ID:           uuid.New(),
			Email:        email,
			PasswordHash: hash,
			FullName:     strings.TrimSpace(input.FirstName) + " " + strings.TrimSpace(input.LastName),
			IsActive:     true,
		}

		if err := uc.adminRepo.Create(ctx, admin); err != nil {
			return nil, err
		}

		uc.logAudit(ctx, &adminID, "user.create", "ADMIN_USER", &admin.ID, nil,
			map[string]interface{}{"email": email, "role": "super_admin"}, ipAddress, userAgent)

		// Return as a User-shaped response for consistency
		return &domain.User{
			ID:        admin.ID,
			Email:     admin.Email,
			FirstName: strings.TrimSpace(input.FirstName),
			LastName:  strings.TrimSpace(input.LastName),
			Role:      domain.RoleSuperAdmin,
			Status:    domain.UserStatusActive,
			IsActive:  true,
			CreatedAt: admin.CreatedAt,
			UpdatedAt: admin.UpdatedAt,
		}, nil
	}

	// Regular user creation
	adminExists, adminExErr := uc.adminRepo.ExistsByEmail(ctx, email)
	if adminExErr != nil {
		return nil, errors.Wrap(adminExErr, "failed to check admin existence")
	}
	if adminExists {
		return nil, errors.Conflict("user", "email", email)
	}
	userExists, userExErr := uc.userRepo.ExistsByEmail(ctx, email)
	if userExErr != nil {
		return nil, errors.Wrap(userExErr, "failed to check user existence")
	}
	if userExists {
		return nil, errors.Conflict("user", "email", email)
	}

	hash, err := security.HashPassword(input.Password)
	if err != nil {
		return nil, errors.Internal("failed to hash password")
	}

	var phone *string
	if input.Phone != "" {
		p := strings.TrimSpace(input.Phone)
		phone = &p
	}

	user := &domain.User{
		ID:           uuid.New(),
		Email:        email,
		PasswordHash: hash,
		FirstName:    strings.TrimSpace(input.FirstName),
		LastName:     strings.TrimSpace(input.LastName),
		Phone:        phone,
		Role:         domain.UserRole(input.Role),
		Status:       domain.UserStatusActive,
		IsActive:     true,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	if err := uc.userRepo.Create(ctx, user); err != nil {
		return nil, err
	}

	uc.logAudit(ctx, &adminID, "user.create", "USER", &user.ID, nil,
		map[string]interface{}{"email": email, "role": input.Role}, ipAddress, userAgent)

	return user, nil
}

// UpdateUserInput contains partial update data for a user.
type UpdateUserInput struct {
	FirstName *string `json:"firstName"`
	LastName  *string `json:"lastName"`
	Phone     *string `json:"phone"`
	Email     *string `json:"email"`
	Status    *string `json:"status"`
	Password  *string `json:"password"`
}

// UpdateUser updates a user from the admin panel.
func (uc *AdminUseCase) UpdateUser(ctx context.Context, adminID, userID uuid.UUID, input *UpdateUserInput, ipAddress, userAgent string) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{"email": user.Email, "status": string(user.Status)}

	if input.FirstName != nil {
		user.FirstName = strings.TrimSpace(*input.FirstName)
	}
	if input.LastName != nil {
		user.LastName = strings.TrimSpace(*input.LastName)
	}
	if input.Phone != nil {
		p := strings.TrimSpace(*input.Phone)
		if p == "" {
			user.Phone = nil
		} else {
			user.Phone = &p
		}
	}
	if input.Email != nil {
		user.Email = strings.ToLower(strings.TrimSpace(*input.Email))
	}
	if input.Status != nil {
		user.Status = domain.UserStatus(*input.Status)
		user.IsActive = user.Status == domain.UserStatusActive
	}
	if input.Password != nil && *input.Password != "" {
		hash, err := security.HashPassword(*input.Password)
		if err != nil {
			return errors.Internal("failed to hash password")
		}
		user.PasswordHash = hash
	}

	if err := uc.userRepo.Update(ctx, user); err != nil {
		return err
	}

	afterState := map[string]interface{}{"email": user.Email, "status": string(user.Status)}
	uc.logAudit(ctx, &adminID, "user.update", "USER", &userID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// DeleteUser soft-deletes a user.
func (uc *AdminUseCase) DeleteUser(ctx context.Context, adminID, userID uuid.UUID, ipAddress, userAgent string) error {
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{"email": user.Email, "status": string(user.Status)}

	if err := uc.userRepo.Delete(ctx, userID); err != nil {
		return err
	}

	uc.logAudit(ctx, &adminID, "user.delete", "USER", &userID, beforeState, nil, ipAddress, userAgent)

	return nil
}

// AssignRestaurantsInput contains the input for assigning restaurants to a user.
type AssignRestaurantsInput struct {
	Assignments []RestaurantRoleAssignment `json:"assignments"`
}

// RestaurantRoleAssignment represents a single restaurant-role pair.
type RestaurantRoleAssignment struct {
	RestaurantID uuid.UUID `json:"restaurantId"`
	Role         string    `json:"role"`
}

// AssignUserRestaurants replaces all restaurant assignments for a user.
func (uc *AdminUseCase) AssignUserRestaurants(ctx context.Context, adminID, userID uuid.UUID, input *AssignRestaurantsInput, ipAddress, userAgent string) error { //nolint:gocognit,gocyclo
	user, err := uc.userRepo.GetByID(ctx, userID)
	if err != nil {
		return err
	}

	// Get current assignments
	currentRestaurants, curRestErr := uc.restaurantRepo.GetUserRestaurants(ctx, userID)
	if curRestErr != nil {
		uc.log.Warn("failed to get current restaurant assignments", zap.Error(curRestErr))
	}

	// Remove all existing assignments
	for _, r := range currentRestaurants {
		if removeErr := uc.restaurantRepo.RemoveStaff(ctx, r.ID, userID); removeErr != nil {
			uc.log.Warn("failed to remove staff assignment", zap.Error(removeErr))
		}
		// Clear owner_id if this user was the owner
		if r.OwnerID != nil && *r.OwnerID == userID {
			r.OwnerID = nil
			if updateErr := uc.restaurantRepo.Update(ctx, r); updateErr != nil {
				uc.log.Warn("failed to clear restaurant owner_id", zap.Error(updateErr))
			}
		}
	}

	// Add new assignments
	for _, a := range input.Assignments {
		now := time.Now()
		staff := &domain.RestaurantStaff{
			ID:           uuid.New(),
			RestaurantID: a.RestaurantID,
			UserID:       userID,
			Role:         domain.StaffRole(a.Role),
			AssignedAt:   now,
			CreatedAt:    now,
			UpdatedAt:    now,
		}

		if err := uc.restaurantRepo.AssignStaff(ctx, staff); err != nil {
			uc.log.Warn("failed to assign restaurant", zap.Error(err), zap.String("restaurant_id", a.RestaurantID.String()))
			continue
		}

		// Backward compat: set owner_id if role is OWNER
		if domain.StaffRole(a.Role) == domain.StaffRoleOwner {
			restaurant, getErr := uc.restaurantRepo.GetByID(ctx, a.RestaurantID)
			if getErr == nil {
				restaurant.OwnerID = &userID
				if updateErr := uc.restaurantRepo.Update(ctx, restaurant); updateErr != nil {
					uc.log.Warn("failed to update restaurant owner_id", zap.Error(updateErr))
				}
			}
		}
	}

	// Update user's restaurant_id to the first assignment so tenant middleware can resolve it
	if len(input.Assignments) > 0 {
		restID := input.Assignments[0].RestaurantID
		user.RestaurantID = &restID
		if err := uc.userRepo.Update(ctx, user); err != nil {
			uc.log.Warn("failed to update user restaurant_id", zap.Error(err))
		}
	} else {
		user.RestaurantID = nil
		if err := uc.userRepo.Update(ctx, user); err != nil {
			uc.log.Warn("failed to clear user restaurant_id", zap.Error(err))
		}
	}

	afterState := map[string]interface{}{
		"userId":      userID.String(),
		"email":       user.Email,
		"assignments": input.Assignments,
	}
	uc.logAudit(ctx, &adminID, "user.assign_restaurants", "USER", &userID, nil, afterState, ipAddress, userAgent)

	return nil
}

// ════════════════════════════════════════════
// Impersonation
// ════════════════════════════════════════════

// ImpersonationResult contains the result of creating an impersonation token.
type ImpersonationResult struct {
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// CreateImpersonationToken creates an impersonation token for a restaurant owner.
func (uc *AdminUseCase) CreateImpersonationToken(ctx context.Context, adminID, restaurantID uuid.UUID, ipAddress, userAgent string) (*ImpersonationResult, error) {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return nil, err
	}

	// Find owner: first try owner_id, then look for OWNER in restaurant_staff
	var owner *domain.User
	if restaurant.OwnerID != nil {
		owner, err = uc.userRepo.GetByID(ctx, *restaurant.OwnerID)
		if err != nil {
			return nil, err
		}
	} else {
		staff, staffErr := uc.restaurantRepo.GetStaff(ctx, restaurantID)
		if staffErr != nil {
			return nil, staffErr
		}
		for _, s := range staff {
			if s.Role == domain.StaffRoleOwner {
				owner, err = uc.userRepo.GetByID(ctx, s.UserID)
				if err != nil {
					return nil, err
				}
				break
			}
		}
	}
	if owner == nil {
		return nil, errors.NotFound("owner for restaurant")
	}

	tokenStr, err := security.GenerateRandomToken(32)
	if err != nil {
		return nil, errors.Internal("failed to generate impersonation token")
	}

	expiresAt := time.Now().Add(1 * time.Hour)

	impToken := &domain.ImpersonationToken{
		ID:           uuid.New(),
		AdminID:      adminID,
		RestaurantID: restaurantID,
		TargetUserID: owner.ID,
		Token:        tokenStr,
		ExpiresAt:    expiresAt,
		CreatedAt:    time.Now(),
	}

	if err := uc.impersonationRepo.Create(ctx, impToken); err != nil {
		return nil, err
	}

	afterState := map[string]interface{}{
		"targetUserId": owner.ID.String(),
		"targetEmail":  owner.Email,
		"expiresAt":    expiresAt.Format(time.RFC3339),
	}
	uc.logAudit(ctx, &adminID, "impersonation.create", "RESTAURANT", &restaurantID, nil, afterState, ipAddress, userAgent)

	return &ImpersonationResult{
		Token:     tokenStr,
		ExpiresAt: expiresAt,
	}, nil
}

// UseImpersonationToken validates and uses an impersonation token, returning a user JWT.
func (uc *AdminUseCase) UseImpersonationToken(ctx context.Context, tokenStr string) (string, time.Time, error) {
	impToken, err := uc.impersonationRepo.GetByToken(ctx, tokenStr)
	if err != nil {
		return "", time.Time{}, err
	}

	if !impToken.IsValid() {
		return "", time.Time{}, errors.New(errors.CodeTokenInvalid, "impersonation token is invalid or expired")
	}

	user, err := uc.userRepo.GetByID(ctx, impToken.TargetUserID)
	if err != nil {
		return "", time.Time{}, err
	}

	// Mark token as used
	if markErr := uc.impersonationRepo.MarkUsed(ctx, impToken.ID); markErr != nil {
		uc.log.Error("failed to mark impersonation token as used", zap.Error(markErr))
	}

	// Generate a regular user access token
	accessToken, expiresAt, err := uc.jwtService.GenerateAccessToken(
		user.ID, user.Email, string(user.Role), user.RestaurantID, "",
	)
	if err != nil {
		return "", time.Time{}, errors.Internal("failed to generate access token")
	}

	return accessToken, expiresAt, nil
}

// ════════════════════════════════════════════
// Dashboard & Audit
// ════════════════════════════════════════════

// GetAuditLogs retrieves audit logs with filtering.
func (uc *AdminUseCase) GetAuditLogs(ctx context.Context, filter *domain.AuditFilter) ([]*domain.AuditLog, int, error) {
	return uc.auditRepo.List(ctx, filter)
}

// DashboardStats contains admin dashboard statistics.
type DashboardStats struct {
	TotalRestaurants     int            `json:"totalRestaurants"`
	ActiveRestaurants    int            `json:"activeRestaurants"`
	SuspendedRestaurants int            `json:"suspendedRestaurants"`
	PendingRestaurants   int            `json:"pendingRestaurants"`
	TotalUsers           int            `json:"totalUsers"`
	PlanDistribution     map[string]int `json:"planDistribution"`
}

// GetDashboardStats retrieves admin dashboard statistics.
func (uc *AdminUseCase) GetDashboardStats(ctx context.Context) (*DashboardStats, error) {
	stats := &DashboardStats{
		PlanDistribution: make(map[string]int),
	}

	allFilter := &domain.RestaurantFilter{PageSize: 1, Page: 1}
	_, total, err := uc.restaurantRepo.List(ctx, allFilter)
	if err != nil {
		return nil, err
	}
	stats.TotalRestaurants = total

	activeStatus := restaurantStatusActive
	activeFilter := &domain.RestaurantFilter{Status: &activeStatus, PageSize: 1, Page: 1}
	_, activeTotal, err := uc.restaurantRepo.List(ctx, activeFilter)
	if err == nil {
		stats.ActiveRestaurants = activeTotal
	}

	suspendedStatus := restaurantStatusSuspended
	suspendedFilter := &domain.RestaurantFilter{Status: &suspendedStatus, PageSize: 1, Page: 1}
	_, suspendedTotal, err := uc.restaurantRepo.List(ctx, suspendedFilter)
	if err == nil {
		stats.SuspendedRestaurants = suspendedTotal
	}

	pendingStatus := "pending"
	pendingFilter := &domain.RestaurantFilter{Status: &pendingStatus, PageSize: 1, Page: 1}
	_, pendingTotal, err := uc.restaurantRepo.List(ctx, pendingFilter)
	if err == nil {
		stats.PendingRestaurants = pendingTotal
	}

	userFilter := domain.UserFilter{Limit: 1, Offset: 0}
	_, userTotal, err := uc.userRepo.List(ctx, userFilter)
	if err == nil {
		stats.TotalUsers = userTotal
	}

	plans, err := uc.subscriptionRepo.ListPlans(ctx)
	if err == nil {
		for _, plan := range plans {
			stats.PlanDistribution[plan.Name] = 0
		}
	}

	return stats, nil
}

// ════════════════════════════════════════════
// Access Scheduling
// ════════════════════════════════════════════

// SetAccessScheduleInput represents the input for setting a restaurant's access schedule.
type SetAccessScheduleInput struct {
	RestaurantID uuid.UUID  `json:"restaurantId"`
	ActiveFrom   *time.Time `json:"activeFrom"`
	ActiveUntil  *time.Time `json:"activeUntil"`
	Notes        string     `json:"notes"`
}

// SetAccessSchedule sets the access schedule for a restaurant.
func (uc *AdminUseCase) SetAccessSchedule(ctx context.Context, adminID uuid.UUID, input *SetAccessScheduleInput, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, input.RestaurantID)
	if err != nil {
		return err
	}

	beforeState := map[string]interface{}{
		"activeFrom":  restaurant.ActiveFrom,
		"activeUntil": restaurant.ActiveUntil,
	}

	restaurant.ActiveFrom = input.ActiveFrom
	restaurant.ActiveUntil = input.ActiveUntil

	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{
		"activeFrom":  input.ActiveFrom,
		"activeUntil": input.ActiveUntil,
		"notes":       input.Notes,
	}
	uc.logAudit(ctx, &adminID, "restaurant.access_schedule", "RESTAURANT", &input.RestaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// AccessStatusResult contains the access status for a restaurant.
type AccessStatusResult struct {
	*domain.AccessCheckResult
	LastAccessCheck *time.Time `json:"lastAccessCheck,omitempty"`
}

// GetAccessStatus retrieves the access status for a restaurant.
func (uc *AdminUseCase) GetAccessStatus(ctx context.Context, restaurantID uuid.UUID) (*AccessStatusResult, error) {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return nil, err
	}

	checkResult := restaurant.CheckAccess()

	return &AccessStatusResult{
		AccessCheckResult: checkResult,
		LastAccessCheck:   restaurant.LastAccessCheck,
	}, nil
}

// logAudit creates an audit log entry asynchronously.
func (uc *AdminUseCase) logAudit(_ context.Context, adminID *uuid.UUID, action, targetType string, targetID *uuid.UUID, beforeState, afterState map[string]interface{}, ipAddress, userAgent string) {
	go func() {
		bgCtx := context.Background()
		log := &domain.AuditLog{
			ID:          uuid.New(),
			AdminID:     adminID,
			Action:      action,
			TargetType:  targetType,
			TargetID:    targetID,
			BeforeState: beforeState,
			AfterState:  afterState,
			IPAddress:   ipAddress,
			UserAgent:   userAgent,
			CreatedAt:   time.Now(),
		}
		if err := uc.auditRepo.Create(bgCtx, log); err != nil {
			uc.log.Error("failed to create audit log", zap.Error(err), zap.String("action", action))
		}
	}()
}
