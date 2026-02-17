package usecase

import (
	"context"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/coffee-shop-erp/backend/pkg/security"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// AdminUseCase handles super admin business logic.
type AdminUseCase struct {
	adminRepo          domain.AdminRepository
	restaurantRepo     domain.RestaurantRepository
	userRepo           domain.UserRepository
	subscriptionRepo   domain.SubscriptionRepository
	impersonationRepo  domain.ImpersonationRepository
	auditRepo          domain.AuditRepository
	jwtService         *security.JWTService
	log                *zap.Logger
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

	if err := security.CheckPassword(password, admin.PasswordHash); err != nil {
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

// RestaurantListItem represents a restaurant in list views.
type RestaurantListItem struct {
	ID                 uuid.UUID  `json:"id"`
	Name               string     `json:"name"`
	Slug               string     `json:"slug"`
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
		owner, err := uc.userRepo.GetByID(ctx, r.OwnerID)
		if err != nil {
			uc.log.Warn("failed to get restaurant owner", zap.String("restaurant_id", r.ID.String()), zap.Error(err))
			continue
		}

		sub, _ := uc.subscriptionRepo.GetByRestaurantID(ctx, r.ID)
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
			Status:             r.Status,
			OwnerEmail:         owner.Email,
			OwnerName:          owner.FullName(),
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

	owner, err := uc.userRepo.GetByID(ctx, restaurant.OwnerID)
	if err != nil {
		return nil, err
	}

	sub, _ := uc.subscriptionRepo.GetByRestaurantID(ctx, restaurantID)

	staffCount, _ := uc.restaurantRepo.CountStaff(ctx, restaurantID)

	return &RestaurantDetail{
		Restaurant:   restaurant,
		Owner:        owner,
		Subscription: sub,
		StaffCount:   staffCount,
	}, nil
}

// SuspendRestaurant suspends a restaurant.
func (uc *AdminUseCase) SuspendRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, reason, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	if restaurant.Status == "suspended" {
		return errors.BadRequest("restaurant is already suspended")
	}

	beforeState := map[string]interface{}{"status": restaurant.Status}

	restaurant.Status = "suspended"
	restaurant.IsActive = false
	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{"status": "suspended", "reason": reason}
	uc.logAudit(ctx, &adminID, "restaurant.suspend", "RESTAURANT", &restaurantID, beforeState, afterState, ipAddress, userAgent)

	return nil
}

// ActivateRestaurant activates a suspended restaurant.
func (uc *AdminUseCase) ActivateRestaurant(ctx context.Context, adminID, restaurantID uuid.UUID, ipAddress, userAgent string) error {
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return err
	}

	if restaurant.Status == "active" {
		return errors.BadRequest("restaurant is already active")
	}

	beforeState := map[string]interface{}{"status": restaurant.Status}

	restaurant.Status = "active"
	restaurant.IsActive = true
	if err := uc.restaurantRepo.Update(ctx, restaurant); err != nil {
		return err
	}

	afterState := map[string]interface{}{"status": "active"}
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

// UpdateSubscription updates a restaurant's subscription plan.
func (uc *AdminUseCase) UpdateSubscription(ctx context.Context, adminID, restaurantID, planID uuid.UUID, status string, ipAddress, userAgent string) error {
	// Verify plan exists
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

// StaffMember represents a staff member in admin views.
type StaffMember struct {
	UserID    uuid.UUID `json:"userId"`
	Email     string    `json:"email"`
	FullName  string    `json:"fullName"`
	Role      string    `json:"role"`
	IsActive  bool      `json:"isActive"`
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
			UserID:    user.ID,
			Email:     user.Email,
			FullName:  user.FullName(),
			Role:      string(s.Role),
			IsActive:  user.IsActive,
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

	owner, err := uc.userRepo.GetByID(ctx, restaurant.OwnerID)
	if err != nil {
		return nil, err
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
	if err := uc.impersonationRepo.MarkUsed(ctx, impToken.ID); err != nil {
		uc.log.Error("failed to mark impersonation token as used", zap.Error(err))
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

// GetAuditLogs retrieves audit logs with filtering.
func (uc *AdminUseCase) GetAuditLogs(ctx context.Context, filter *domain.AuditFilter) ([]*domain.AuditLog, int, error) {
	return uc.auditRepo.List(ctx, filter)
}

// DashboardStats contains admin dashboard statistics.
type DashboardStats struct {
	TotalRestaurants    int            `json:"totalRestaurants"`
	ActiveRestaurants   int            `json:"activeRestaurants"`
	SuspendedRestaurants int           `json:"suspendedRestaurants"`
	PendingRestaurants  int            `json:"pendingRestaurants"`
	TotalUsers          int            `json:"totalUsers"`
	PlanDistribution    map[string]int `json:"planDistribution"`
}

// GetDashboardStats retrieves admin dashboard statistics.
func (uc *AdminUseCase) GetDashboardStats(ctx context.Context) (*DashboardStats, error) {
	stats := &DashboardStats{
		PlanDistribution: make(map[string]int),
	}

	// Get all restaurants with different status filters
	allFilter := &domain.RestaurantFilter{PageSize: 1, Page: 1}
	_, total, err := uc.restaurantRepo.List(ctx, allFilter)
	if err != nil {
		return nil, err
	}
	stats.TotalRestaurants = total

	activeStatus := "active"
	activeFilter := &domain.RestaurantFilter{Status: &activeStatus, PageSize: 1, Page: 1}
	_, activeTotal, err := uc.restaurantRepo.List(ctx, activeFilter)
	if err == nil {
		stats.ActiveRestaurants = activeTotal
	}

	suspendedStatus := "suspended"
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

	// Get total users
	userFilter := domain.UserFilter{Limit: 1, Offset: 0}
	_, userTotal, err := uc.userRepo.List(ctx, userFilter)
	if err == nil {
		stats.TotalUsers = userTotal
	}

	// Get plan distribution
	plans, err := uc.subscriptionRepo.ListPlans(ctx)
	if err == nil {
		for _, plan := range plans {
			stats.PlanDistribution[plan.Name] = 0
		}
	}

	return stats, nil
}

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
func (uc *AdminUseCase) logAudit(ctx context.Context, adminID *uuid.UUID, action, targetType string, targetID *uuid.UUID, beforeState, afterState map[string]interface{}, ipAddress, userAgent string) {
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
