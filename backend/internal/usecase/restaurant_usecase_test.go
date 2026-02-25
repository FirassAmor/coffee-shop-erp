package usecase

import (
	"context"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.uber.org/zap"
)

// ============================================================================
// Mock Repositories
// ============================================================================

type MockRestaurantRepository struct {
	mock.Mock
}

func (m *MockRestaurantRepository) Create(ctx context.Context, restaurant *domain.Restaurant) error {
	args := m.Called(ctx, restaurant)
	return args.Error(0)
}

func (m *MockRestaurantRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Restaurant, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Restaurant), args.Error(1)
}

func (m *MockRestaurantRepository) GetBySlug(ctx context.Context, slug string) (*domain.Restaurant, error) {
	args := m.Called(ctx, slug)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Restaurant), args.Error(1)
}

func (m *MockRestaurantRepository) GetByOwnerID(ctx context.Context, ownerID uuid.UUID) ([]*domain.Restaurant, error) {
	args := m.Called(ctx, ownerID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.Restaurant), args.Error(1)
}

func (m *MockRestaurantRepository) List(ctx context.Context, filter *domain.RestaurantFilter) ([]*domain.Restaurant, int, error) {
	args := m.Called(ctx, filter)
	if args.Get(0) == nil {
		return nil, 0, args.Error(2)
	}
	return args.Get(0).([]*domain.Restaurant), args.Int(1), args.Error(2)
}

func (m *MockRestaurantRepository) Update(ctx context.Context, restaurant *domain.Restaurant) error {
	args := m.Called(ctx, restaurant)
	return args.Error(0)
}

func (m *MockRestaurantRepository) Delete(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockRestaurantRepository) SlugExists(ctx context.Context, slug string, excludeID *uuid.UUID) (bool, error) {
	args := m.Called(ctx, slug, excludeID)
	return args.Bool(0), args.Error(1)
}

func (m *MockRestaurantRepository) GenerateSlug(ctx context.Context, name string) (string, error) {
	args := m.Called(ctx, name)
	return args.String(0), args.Error(1)
}

func (m *MockRestaurantRepository) GetSettings(ctx context.Context, restaurantID uuid.UUID) (*domain.RestaurantSettings, error) {
	args := m.Called(ctx, restaurantID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.RestaurantSettings), args.Error(1)
}

func (m *MockRestaurantRepository) UpdateSettings(ctx context.Context, settings *domain.RestaurantSettings) error {
	args := m.Called(ctx, settings)
	return args.Error(0)
}

func (m *MockRestaurantRepository) GetBusinessHours(ctx context.Context, restaurantID uuid.UUID) ([]domain.BusinessHour, error) {
	args := m.Called(ctx, restaurantID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]domain.BusinessHour), args.Error(1)
}

func (m *MockRestaurantRepository) SetBusinessHours(ctx context.Context, restaurantID uuid.UUID, hours []domain.BusinessHour) error {
	args := m.Called(ctx, restaurantID, hours)
	return args.Error(0)
}

func (m *MockRestaurantRepository) GetSpecialHours(ctx context.Context, restaurantID uuid.UUID, from, to time.Time) ([]domain.SpecialHour, error) {
	args := m.Called(ctx, restaurantID, from, to)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]domain.SpecialHour), args.Error(1)
}

func (m *MockRestaurantRepository) SetSpecialHour(ctx context.Context, hour *domain.SpecialHour) error {
	args := m.Called(ctx, hour)
	return args.Error(0)
}

func (m *MockRestaurantRepository) DeleteSpecialHour(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockRestaurantRepository) IsOpen(ctx context.Context, restaurantID uuid.UUID, checkTime time.Time) (bool, error) {
	args := m.Called(ctx, restaurantID, checkTime)
	return args.Bool(0), args.Error(1)
}

func (m *MockRestaurantRepository) GetStaff(ctx context.Context, restaurantID uuid.UUID) ([]*domain.RestaurantStaff, error) {
	args := m.Called(ctx, restaurantID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.RestaurantStaff), args.Error(1)
}

func (m *MockRestaurantRepository) GetStaffByUserID(ctx context.Context, restaurantID, userID uuid.UUID) (*domain.RestaurantStaff, error) {
	args := m.Called(ctx, restaurantID, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.RestaurantStaff), args.Error(1)
}

func (m *MockRestaurantRepository) AssignStaff(ctx context.Context, staff *domain.RestaurantStaff) error {
	args := m.Called(ctx, staff)
	return args.Error(0)
}

func (m *MockRestaurantRepository) UpdateStaff(ctx context.Context, staff *domain.RestaurantStaff) error {
	args := m.Called(ctx, staff)
	return args.Error(0)
}

func (m *MockRestaurantRepository) RemoveStaff(ctx context.Context, restaurantID, userID uuid.UUID) error {
	args := m.Called(ctx, restaurantID, userID)
	return args.Error(0)
}

func (m *MockRestaurantRepository) CountStaff(ctx context.Context, restaurantID uuid.UUID) (int, error) {
	args := m.Called(ctx, restaurantID)
	return args.Int(0), args.Error(1)
}

func (m *MockRestaurantRepository) GetUserRestaurants(ctx context.Context, userID uuid.UUID) ([]*domain.Restaurant, error) {
	args := m.Called(ctx, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.Restaurant), args.Error(1)
}

func (m *MockRestaurantRepository) CanUserAccessRestaurant(ctx context.Context, userID, restaurantID uuid.UUID) (bool, error) {
	args := m.Called(ctx, userID, restaurantID)
	return args.Bool(0), args.Error(1)
}

func (m *MockRestaurantRepository) NameExists(ctx context.Context, name string) (bool, error) {
	args := m.Called(ctx, name)
	return args.Bool(0), args.Error(1)
}

func (m *MockRestaurantRepository) CreateWithTx(ctx context.Context, tx *sqlx.Tx, restaurant *domain.Restaurant) error {
	args := m.Called(ctx, tx, restaurant)
	return args.Error(0)
}

func (m *MockRestaurantRepository) UpdateStatusWithTx(ctx context.Context, tx *sqlx.Tx, restaurantID uuid.UUID, status string) error {
	args := m.Called(ctx, tx, restaurantID, status)
	return args.Error(0)
}

func (m *MockRestaurantRepository) UpdateLastAccessCheck(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

type MockUserRepository struct {
	mock.Mock
}

func (m *MockUserRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.User), args.Error(1)
}

func (m *MockUserRepository) Create(ctx context.Context, user *domain.User) error {
	return nil
}
func (m *MockUserRepository) GetByEmail(ctx context.Context, email string) (*domain.User, error) {
	return nil, nil
}
func (m *MockUserRepository) Update(ctx context.Context, user *domain.User) error {
	return nil
}
func (m *MockUserRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return nil
}
func (m *MockUserRepository) List(ctx context.Context, filter domain.UserFilter) ([]*domain.User, int, error) {
	args := m.Called(ctx, filter)
	if args.Get(0) == nil {
		return nil, args.Int(1), args.Error(2)
	}
	return args.Get(0).([]*domain.User), args.Int(1), args.Error(2)
}
func (m *MockUserRepository) ExistsByEmail(ctx context.Context, email string) (bool, error) {
	args := m.Called(ctx, email)
	return args.Bool(0), args.Error(1)
}
func (m *MockUserRepository) UpdateLastLogin(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockUserRepository) CreateWithTx(ctx context.Context, tx *sqlx.Tx, user *domain.User) error {
	args := m.Called(ctx, tx, user)
	return args.Error(0)
}

func (m *MockUserRepository) IncrementFailedAttempts(ctx context.Context, id uuid.UUID, lockUntil *time.Time) error {
	args := m.Called(ctx, id, lockUntil)
	return args.Error(0)
}

func (m *MockUserRepository) ResetFailedAttempts(ctx context.Context, id uuid.UUID) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

// ============================================================================
// Tests
// ============================================================================

func TestRestaurantUseCase_Create(t *testing.T) {
	logger := zap.NewNop()
	ctx := context.Background()

	t.Run("successful creation", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		ownerID := uuid.New()
		owner := &domain.User{
			ID:    ownerID,
			Email: "owner@test.com",
			Role:  domain.RoleOwner,
		}

		mockUserRepo.On("GetByID", ctx, ownerID).Return(owner, nil)
		mockRestaurantRepo.On("GenerateSlug", ctx, "Test Restaurant").Return("test-restaurant", nil)
		mockRestaurantRepo.On("Create", ctx, mock.AnythingOfType("*domain.Restaurant")).Return(nil)

		input := &CreateRestaurantInput{
			OwnerID:      ownerID,
			Name:         "Test Restaurant",
			Email:        "contact@test.com",
			Phone:        "+1234567890",
			AddressLine1: "123 Main St",
			City:         "New York",
			State:        "NY",
			ZipCode:      "10001",
			Country:      "US",
			Timezone:     "America/New_York",
			Currency:     "USD",
			TaxRate:      8.25,
		}

		restaurant, err := uc.Create(ctx, input)

		assert.NoError(t, err)
		assert.NotNil(t, restaurant)
		assert.Equal(t, "Test Restaurant", restaurant.Name)
		assert.Equal(t, "test-restaurant", restaurant.Slug)
		assert.Equal(t, &ownerID, restaurant.OwnerID)
		assert.Equal(t, domain.TierFree, restaurant.SubscriptionTier)
		assert.Equal(t, domain.SubscriptionTrial, restaurant.SubscriptionStatus)
		assert.True(t, restaurant.IsActive)
		mockRestaurantRepo.AssertExpectations(t)
		mockUserRepo.AssertExpectations(t)
	})

	t.Run("owner not found", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		ownerID := uuid.New()
		mockUserRepo.On("GetByID", ctx, ownerID).Return(nil, assert.AnError)

		input := &CreateRestaurantInput{
			OwnerID:      ownerID,
			Name:         "Test Restaurant",
			Email:        "contact@test.com",
			Phone:        "+1234567890",
			AddressLine1: "123 Main St",
			City:         "New York",
			State:        "NY",
			ZipCode:      "10001",
			Country:      "US",
			Timezone:     "America/New_York",
			Currency:     "USD",
		}

		restaurant, err := uc.Create(ctx, input)

		assert.Error(t, err)
		assert.Nil(t, restaurant)
		assert.Contains(t, err.Error(), "owner not found")
	})

	t.Run("invalid owner role", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		ownerID := uuid.New()
		owner := &domain.User{
			ID:    ownerID,
			Email: "staff@test.com",
			Role:  domain.RoleStaff, // Staff can't own restaurants
		}

		mockUserRepo.On("GetByID", ctx, ownerID).Return(owner, nil)

		input := &CreateRestaurantInput{
			OwnerID:      ownerID,
			Name:         "Test Restaurant",
			Email:        "contact@test.com",
			Phone:        "+1234567890",
			AddressLine1: "123 Main St",
			City:         "New York",
			State:        "NY",
			ZipCode:      "10001",
			Country:      "US",
			Timezone:     "America/New_York",
			Currency:     "USD",
		}

		restaurant, err := uc.Create(ctx, input)

		assert.Error(t, err)
		assert.Nil(t, restaurant)
		assert.Contains(t, err.Error(), "OWNER role")
	})

	t.Run("duplicate slug provided", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		ownerID := uuid.New()
		owner := &domain.User{
			ID:    ownerID,
			Email: "owner@test.com",
			Role:  domain.RoleOwner,
		}

		mockUserRepo.On("GetByID", ctx, ownerID).Return(owner, nil)
		mockRestaurantRepo.On("SlugExists", ctx, "existing-slug", (*uuid.UUID)(nil)).Return(true, nil)

		input := &CreateRestaurantInput{
			OwnerID:      ownerID,
			Name:         "Test Restaurant",
			Slug:         "existing-slug",
			Email:        "contact@test.com",
			Phone:        "+1234567890",
			AddressLine1: "123 Main St",
			City:         "New York",
			State:        "NY",
			ZipCode:      "10001",
			Country:      "US",
			Timezone:     "America/New_York",
			Currency:     "USD",
		}

		restaurant, err := uc.Create(ctx, input)

		assert.Error(t, err)
		assert.Nil(t, restaurant)
	})
}

func TestRestaurantUseCase_Update(t *testing.T) {
	logger := zap.NewNop()
	ctx := context.Background()

	t.Run("successful update", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		existing := &domain.Restaurant{
			ID:       restaurantID,
			Name:     "Old Name",
			Email:    "old@test.com",
			Phone:    "1234567890",
			IsActive: true,
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(existing, nil)
		mockRestaurantRepo.On("Update", ctx, mock.AnythingOfType("*domain.Restaurant")).Return(nil)

		newName := "New Name"
		newEmail := "new@test.com"
		input := &UpdateRestaurantInput{
			Name:  &newName,
			Email: &newEmail,
		}

		restaurant, err := uc.Update(ctx, restaurantID, input)

		assert.NoError(t, err)
		assert.NotNil(t, restaurant)
		assert.Equal(t, "New Name", restaurant.Name)
		assert.Equal(t, "new@test.com", restaurant.Email)
		mockRestaurantRepo.AssertExpectations(t)
	})

	t.Run("restaurant not found", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(nil, assert.AnError)

		newName := "New Name"
		input := &UpdateRestaurantInput{Name: &newName}

		restaurant, err := uc.Update(ctx, restaurantID, input)

		assert.Error(t, err)
		assert.Nil(t, restaurant)
	})
}

func TestRestaurantUseCase_AssignStaff(t *testing.T) {
	logger := zap.NewNop()
	ctx := context.Background()

	t.Run("successful staff assignment", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		userID := uuid.New()
		assignedBy := uuid.New()

		restaurant := &domain.Restaurant{
			ID:               restaurantID,
			SubscriptionTier: domain.TierBasic, // Max 10 staff
		}
		user := &domain.User{
			ID:    userID,
			Email: "staff@test.com",
			Role:  domain.RoleStaff,
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("CountStaff", ctx, restaurantID).Return(5, nil) // 5 existing staff
		mockUserRepo.On("GetByID", ctx, userID).Return(user, nil)
		mockRestaurantRepo.On("GetStaffByUserID", ctx, restaurantID, userID).Return(nil, nil) // Not already assigned
		mockRestaurantRepo.On("AssignStaff", ctx, mock.AnythingOfType("*domain.RestaurantStaff")).Return(nil)

		input := &AssignStaffInput{
			UserID:          userID,
			Role:            "STAFF",
			CanManageOrders: true,
		}

		err := uc.AssignStaff(ctx, restaurantID, input, assignedBy)

		assert.NoError(t, err)
		mockRestaurantRepo.AssertExpectations(t)
		mockUserRepo.AssertExpectations(t)
	})

	t.Run("staff limit reached", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		userID := uuid.New()
		assignedBy := uuid.New()

		restaurant := &domain.Restaurant{
			ID:               restaurantID,
			SubscriptionTier: domain.TierFree, // Max 2 staff
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("CountStaff", ctx, restaurantID).Return(2, nil) // Already at limit

		input := &AssignStaffInput{
			UserID:          userID,
			Role:            "STAFF",
			CanManageOrders: true,
		}

		err := uc.AssignStaff(ctx, restaurantID, input, assignedBy)

		assert.Error(t, err)
		assert.Contains(t, err.Error(), "staff limit reached")
	})

	t.Run("user already assigned", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		userID := uuid.New()
		assignedBy := uuid.New()

		restaurant := &domain.Restaurant{
			ID:               restaurantID,
			SubscriptionTier: domain.TierBasic,
		}
		user := &domain.User{
			ID:    userID,
			Email: "staff@test.com",
			Role:  domain.RoleStaff,
		}
		existingStaff := &domain.RestaurantStaff{
			RestaurantID: restaurantID,
			UserID:       userID,
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("CountStaff", ctx, restaurantID).Return(5, nil)
		mockUserRepo.On("GetByID", ctx, userID).Return(user, nil)
		mockRestaurantRepo.On("GetStaffByUserID", ctx, restaurantID, userID).Return(existingStaff, nil)

		input := &AssignStaffInput{
			UserID:          userID,
			Role:            "STAFF",
			CanManageOrders: true,
		}

		err := uc.AssignStaff(ctx, restaurantID, input, assignedBy)

		assert.Error(t, err)
	})
}

func TestRestaurantUseCase_UpdateBusinessHours(t *testing.T) {
	logger := zap.NewNop()
	ctx := context.Background()

	t.Run("successful update", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		restaurant := &domain.Restaurant{ID: restaurantID}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("SetBusinessHours", ctx, restaurantID, mock.Anything).Return(nil)

		hours := make([]domain.BusinessHour, 7)
		for i := 0; i < 7; i++ {
			hours[i] = domain.BusinessHour{
				DayOfWeek: i,
				IsOpen:    true,
				OpenTime:  time.Date(0, 1, 1, 9, 0, 0, 0, time.UTC),
				CloseTime: time.Date(0, 1, 1, 21, 0, 0, 0, time.UTC),
			}
		}

		err := uc.UpdateBusinessHours(ctx, restaurantID, hours)

		assert.NoError(t, err)
		mockRestaurantRepo.AssertExpectations(t)
	})

	t.Run("incomplete hours", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		restaurant := &domain.Restaurant{ID: restaurantID}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)

		// Only 5 days instead of 7
		hours := make([]domain.BusinessHour, 5)
		for i := 0; i < 5; i++ {
			hours[i] = domain.BusinessHour{DayOfWeek: i, IsOpen: true}
		}

		err := uc.UpdateBusinessHours(ctx, restaurantID, hours)

		assert.Error(t, err)
		assert.Contains(t, err.Error(), "all 7 days")
	})

	t.Run("duplicate day of week", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		restaurantID := uuid.New()
		restaurant := &domain.Restaurant{ID: restaurantID}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)

		hours := make([]domain.BusinessHour, 7)
		for i := 0; i < 7; i++ {
			hours[i] = domain.BusinessHour{
				DayOfWeek: 0, // All same day - should fail
				IsOpen:    true,
			}
		}

		err := uc.UpdateBusinessHours(ctx, restaurantID, hours)

		assert.Error(t, err)
		assert.Contains(t, err.Error(), "duplicate")
	})
}

func TestRestaurantUseCase_CanUserAccessRestaurant(t *testing.T) {
	logger := zap.NewNop()
	ctx := context.Background()

	t.Run("super admin can access any restaurant", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		userID := uuid.New()
		restaurantID := uuid.New()
		user := &domain.User{
			ID:   userID,
			Role: domain.RoleSuperAdmin,
		}

		canAccess, err := uc.CanUserAccessRestaurant(ctx, userID, restaurantID, user)

		assert.NoError(t, err)
		assert.True(t, canAccess)
	})

	t.Run("owner can access own restaurant", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		userID := uuid.New()
		restaurantID := uuid.New()
		user := &domain.User{
			ID:   userID,
			Role: domain.RoleOwner,
		}
		restaurant := &domain.Restaurant{
			ID:      restaurantID,
			OwnerID: &userID,
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)

		canAccess, err := uc.CanUserAccessRestaurant(ctx, userID, restaurantID, user)

		assert.NoError(t, err)
		assert.True(t, canAccess)
	})

	t.Run("staff can access assigned restaurant", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		userID := uuid.New()
		ownerID := uuid.New()
		restaurantID := uuid.New()
		user := &domain.User{
			ID:   userID,
			Role: domain.RoleStaff,
		}
		restaurant := &domain.Restaurant{
			ID:      restaurantID,
			OwnerID: &ownerID, // Different owner
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("CanUserAccessRestaurant", ctx, userID, restaurantID).Return(true, nil)

		canAccess, err := uc.CanUserAccessRestaurant(ctx, userID, restaurantID, user)

		assert.NoError(t, err)
		assert.True(t, canAccess)
	})

	t.Run("unauthorized user cannot access", func(t *testing.T) {
		mockRestaurantRepo := new(MockRestaurantRepository)
		mockUserRepo := new(MockUserRepository)

		uc := NewRestaurantUseCase(mockRestaurantRepo, mockUserRepo, logger)

		userID := uuid.New()
		ownerID := uuid.New()
		restaurantID := uuid.New()
		user := &domain.User{
			ID:   userID,
			Role: domain.RoleStaff,
		}
		restaurant := &domain.Restaurant{
			ID:      restaurantID,
			OwnerID: &ownerID,
		}

		mockRestaurantRepo.On("GetByID", ctx, restaurantID).Return(restaurant, nil)
		mockRestaurantRepo.On("CanUserAccessRestaurant", ctx, userID, restaurantID).Return(false, nil)

		canAccess, err := uc.CanUserAccessRestaurant(ctx, userID, restaurantID, user)

		assert.NoError(t, err)
		assert.False(t, canAccess)
	})
}

func TestSubscriptionTierLimits(t *testing.T) {
	t.Run("free tier limits", func(t *testing.T) {
		limits := domain.GetTierLimits(domain.TierFree)

		assert.Equal(t, 5, limits.MaxTables)
		assert.Equal(t, 2, limits.MaxStaff)
		assert.Equal(t, 25, limits.MaxMenuItems)
		assert.False(t, limits.Features["online_ordering"])
		assert.False(t, limits.Features["delivery"])
		assert.Equal(t, float64(0), limits.PriceMonthly)
	})

	t.Run("premium tier limits", func(t *testing.T) {
		limits := domain.GetTierLimits(domain.TierPremium)

		assert.Equal(t, 100, limits.MaxTables)
		assert.Equal(t, 50, limits.MaxStaff)
		assert.Equal(t, 500, limits.MaxMenuItems)
		assert.True(t, limits.Features["online_ordering"])
		assert.True(t, limits.Features["delivery"])
		assert.True(t, limits.Features["loyalty_program"])
		assert.Equal(t, 79.99, limits.PriceMonthly)
	})

	t.Run("enterprise tier unlimited", func(t *testing.T) {
		limits := domain.GetTierLimits(domain.TierEnterprise)

		assert.Equal(t, -1, limits.MaxTables)
		assert.Equal(t, -1, limits.MaxStaff)
		assert.Equal(t, -1, limits.MaxMenuItems)
		assert.True(t, limits.Features["custom_domain"])
		assert.True(t, limits.Features["white_label"])
	})
}

func TestRestaurant_CanAddStaff(t *testing.T) {
	t.Run("can add when under limit", func(t *testing.T) {
		restaurant := &domain.Restaurant{
			SubscriptionTier: domain.TierBasic, // Max 10
		}

		assert.True(t, restaurant.CanAddStaff(5))
		assert.True(t, restaurant.CanAddStaff(9))
	})

	t.Run("cannot add at limit", func(t *testing.T) {
		restaurant := &domain.Restaurant{
			SubscriptionTier: domain.TierBasic, // Max 10
		}

		assert.False(t, restaurant.CanAddStaff(10))
		assert.False(t, restaurant.CanAddStaff(15))
	})

	t.Run("enterprise unlimited", func(t *testing.T) {
		restaurant := &domain.Restaurant{
			SubscriptionTier: domain.TierEnterprise, // Unlimited (-1)
		}

		assert.True(t, restaurant.CanAddStaff(100))
		assert.True(t, restaurant.CanAddStaff(1000))
	})
}
