package usecase

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/service/qrcode"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

// ============================================================================
// Mock Repositories (MockRestaurantRepository is in restaurant_usecase_test.go)
// ============================================================================

type MockTableRepository struct {
	mock.Mock
}

func (m *MockTableRepository) Create(table *domain.Table) error {
	args := m.Called(table)
	return args.Error(0)
}

func (m *MockTableRepository) GetByID(id uuid.UUID) (*domain.Table, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Table), args.Error(1)
}

func (m *MockTableRepository) GetByQRCode(qrCode string) (*domain.Table, error) {
	args := m.Called(qrCode)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Table), args.Error(1)
}

func (m *MockTableRepository) GetByNumber(restaurantID uuid.UUID, tableNumber int) (*domain.Table, error) {
	args := m.Called(restaurantID, tableNumber)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Table), args.Error(1)
}

func (m *MockTableRepository) Update(table *domain.Table) error {
	args := m.Called(table)
	return args.Error(0)
}

func (m *MockTableRepository) UpdateStatus(id uuid.UUID, status domain.TableStatus) error {
	args := m.Called(id, status)
	return args.Error(0)
}

func (m *MockTableRepository) Delete(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockTableRepository) List(filter domain.TableFilter) ([]*domain.Table, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.Table), args.Error(1)
}

func (m *MockTableRepository) GetByRestaurant(restaurantID uuid.UUID) ([]*domain.Table, error) {
	args := m.Called(restaurantID)
	return args.Get(0).([]*domain.Table), args.Error(1)
}

func (m *MockTableRepository) QRCodeExists(qrCode string, excludeID *uuid.UUID) (bool, error) {
	args := m.Called(qrCode, excludeID)
	return args.Bool(0), args.Error(1)
}

func (m *MockTableRepository) TableNumberExists(restaurantID uuid.UUID, tableNumber int, excludeID *uuid.UUID) (bool, error) {
	args := m.Called(restaurantID, tableNumber, excludeID)
	return args.Bool(0), args.Error(1)
}

func (m *MockTableRepository) SetCurrentOrder(tableID uuid.UUID, orderID *uuid.UUID) error {
	args := m.Called(tableID, orderID)
	return args.Error(0)
}

func (m *MockTableRepository) CreateSession(session *domain.TableSession) error {
	args := m.Called(session)
	return args.Error(0)
}

func (m *MockTableRepository) GetActiveSession(tableID uuid.UUID) (*domain.TableSession, error) {
	args := m.Called(tableID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.TableSession), args.Error(1)
}

func (m *MockTableRepository) GetSessionByID(sessionID uuid.UUID) (*domain.TableSession, error) {
	args := m.Called(sessionID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.TableSession), args.Error(1)
}

func (m *MockTableRepository) UpdateSession(session *domain.TableSession) error {
	args := m.Called(session)
	return args.Error(0)
}

func (m *MockTableRepository) EndSession(sessionID uuid.UUID) error {
	args := m.Called(sessionID)
	return args.Error(0)
}

func (m *MockTableRepository) ListSessions(filter domain.SessionFilter) ([]*domain.TableSession, int, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.TableSession), args.Int(1), args.Error(2)
}

func (m *MockTableRepository) GetAverageSessionDuration(restaurantID uuid.UUID) (float64, error) {
	args := m.Called(restaurantID)
	return args.Get(0).(float64), args.Error(1)
}

func (m *MockTableRepository) GetTableSessionCount(tableID uuid.UUID) (int, error) {
	args := m.Called(tableID)
	return args.Int(0), args.Error(1)
}

func (m *MockTableRepository) CreateWaiterRequest(request *domain.WaiterRequest) error {
	args := m.Called(request)
	return args.Error(0)
}

func (m *MockTableRepository) GetWaiterRequest(id uuid.UUID) (*domain.WaiterRequest, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.WaiterRequest), args.Error(1)
}

func (m *MockTableRepository) ListWaiterRequests(filter domain.WaiterRequestFilter) ([]*domain.WaiterRequest, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.WaiterRequest), args.Error(1)
}

func (m *MockTableRepository) UpdateWaiterRequestStatus(id uuid.UUID, status domain.WaiterRequestStatus, acknowledgedBy *uuid.UUID) error {
	args := m.Called(id, status, acknowledgedBy)
	return args.Error(0)
}

func (m *MockTableRepository) GetPendingWaiterRequest(tableID uuid.UUID) (*domain.WaiterRequest, error) {
	args := m.Called(tableID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.WaiterRequest), args.Error(1)
}

// ============================================================================
// Test Helpers
// ============================================================================

func newTestTableUseCase(tableRepo *MockTableRepository, restaurantRepo *MockRestaurantRepository) *TableUseCase {
	gen := qrcode.NewGenerator(qrcode.Config{BaseURL: "http://localhost:3000"})
	return NewTableUseCase(tableRepo, restaurantRepo, gen, zap.NewNop())
}

func newTestTable(restaurantID uuid.UUID, status domain.TableStatus) *domain.Table {
	return &domain.Table{
		ID:           uuid.New(),
		RestaurantID: restaurantID,
		TableNumber:  1,
		QRCode:       uuid.New().String(),
		Capacity:     4,
		Status:       status,
		IsActive:     true,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
}

func newTestSession(tableID uuid.UUID, restaurantID uuid.UUID) *domain.TableSession {
	return &domain.TableSession{
		ID:           uuid.New(),
		TableID:      tableID,
		RestaurantID: &restaurantID,
		PartySize:    2,
		StartedAt:    time.Now().Add(-30 * time.Minute),
		Status:       domain.SessionStatusActive,
		CreatedAt:    time.Now().Add(-30 * time.Minute),
	}
}

// ============================================================================
// Create Tests
// ============================================================================

func TestTableUseCase_Create(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableRepo.On("TableNumberExists", restaurantID, 1, (*uuid.UUID)(nil)).Return(false, nil)
		tableRepo.On("Create", mock.AnythingOfType("*domain.Table")).Return(nil)

		input := &CreateTableInput{
			RestaurantID: restaurantID,
			TableNumber:  1,
			Name:         "Window Table",
			Capacity:     4,
			Section:      "patio",
			Location:     "near window",
		}

		table, err := uc.Create(ctx, input)
		require.NoError(t, err)
		assert.Equal(t, restaurantID, table.RestaurantID)
		assert.Equal(t, 1, table.TableNumber)
		assert.Equal(t, "Window Table", *table.Name)
		assert.Equal(t, "patio", *table.Section)
		assert.Equal(t, "near window", *table.Location)
		assert.Equal(t, domain.TableStatusAvailable, table.Status)
		assert.True(t, table.IsActive)
		tableRepo.AssertExpectations(t)
	})

	t.Run("duplicate table number", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableRepo.On("TableNumberExists", restaurantID, 1, (*uuid.UUID)(nil)).Return(true, nil)

		input := &CreateTableInput{
			RestaurantID: restaurantID,
			TableNumber:  1,
			Capacity:     4,
		}

		_, err := uc.Create(ctx, input)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
		tableRepo.AssertExpectations(t)
	})

	t.Run("repo error on create", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableRepo.On("TableNumberExists", restaurantID, 1, (*uuid.UUID)(nil)).Return(false, nil)
		tableRepo.On("Create", mock.AnythingOfType("*domain.Table")).Return(fmt.Errorf("db error"))

		input := &CreateTableInput{
			RestaurantID: restaurantID,
			TableNumber:  1,
			Capacity:     4,
		}

		_, err := uc.Create(ctx, input)
		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// GetByID Tests
// ============================================================================

func TestTableUseCase_GetByID(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		expected := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByID", expected.ID).Return(expected, nil)

		table, err := uc.GetByID(ctx, expected.ID)
		require.NoError(t, err)
		assert.Equal(t, expected.ID, table.ID)
		tableRepo.AssertExpectations(t)
	})

	t.Run("not found", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		id := uuid.New()
		tableRepo.On("GetByID", id).Return(nil, domain.ErrTableNotFound)

		_, err := uc.GetByID(ctx, id)
		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// UpdateStatus Tests
// ============================================================================

func TestTableUseCase_UpdateStatus(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("valid transition available to occupied", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		updatedTable := *table
		updatedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&updatedTable, nil).Once()

		result, err := uc.UpdateStatus(ctx, table.ID, domain.TableStatusOccupied)
		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusOccupied, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("valid transition occupied to cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		updatedTable := *table
		updatedTable.Status = domain.TableStatusCleaning

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusCleaning).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&updatedTable, nil).Once()

		result, err := uc.UpdateStatus(ctx, table.ID, domain.TableStatusCleaning)
		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusCleaning, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("invalid transition available to cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByID", table.ID).Return(table, nil)

		_, err := uc.UpdateStatus(ctx, table.ID, domain.TableStatusCleaning)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "cannot transition")
		tableRepo.AssertExpectations(t)
	})

	t.Run("invalid status value", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		_, err := uc.UpdateStatus(ctx, uuid.New(), domain.TableStatus("invalid"))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "invalid table status")
	})

	t.Run("table not found", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		id := uuid.New()
		tableRepo.On("GetByID", id).Return(nil, domain.ErrTableNotFound)

		_, err := uc.UpdateStatus(ctx, id, domain.TableStatusOccupied)
		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// Update Tests
// ============================================================================

func TestTableUseCase_Update(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success with all fields", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		newNumber := 5
		newName := "VIP Table"
		newCapacity := 8
		newSection := "vip"
		newLocation := "corner"
		isActive := false

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("TableNumberExists", restaurantID, 5, &table.ID).Return(false, nil)
		tableRepo.On("Update", mock.AnythingOfType("*domain.Table")).Return(nil)

		result, err := uc.Update(ctx, table.ID, &UpdateTableInput{
			TableNumber: &newNumber,
			Name:        &newName,
			Capacity:    &newCapacity,
			Section:     &newSection,
			Location:    &newLocation,
			IsActive:    &isActive,
		})

		require.NoError(t, err)
		assert.Equal(t, 5, result.TableNumber)
		assert.Equal(t, "VIP Table", *result.Name)
		assert.Equal(t, 8, result.Capacity)
		assert.Equal(t, "vip", *result.Section)
		assert.Equal(t, "corner", *result.Location)
		assert.False(t, result.IsActive)
		tableRepo.AssertExpectations(t)
	})

	t.Run("duplicate table number on update", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		newNumber := 5

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("TableNumberExists", restaurantID, 5, &table.ID).Return(true, nil)

		_, err := uc.Update(ctx, table.ID, &UpdateTableInput{
			TableNumber: &newNumber,
		})

		require.Error(t, err)
		assert.Contains(t, err.Error(), "already exists")
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// Delete Tests
// ============================================================================

func TestTableUseCase_Delete(t *testing.T) {
	ctx := context.Background()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		id := uuid.New()
		tableRepo.On("Delete", id).Return(nil)

		err := uc.Delete(ctx, id)
		require.NoError(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// OccupyTable Tests
// ============================================================================

func TestTableUseCase_OccupyTable(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success from available", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		orderID := uuid.New()
		occupiedTable := *table
		occupiedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound).Once()
		tableRepo.On("CreateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("SetCurrentOrder", table.ID, &orderID).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&occupiedTable, nil).Once()

		result, err := uc.OccupyTable(ctx, &OccupyTableInput{
			TableID:      table.ID,
			OrderID:      &orderID,
			OccupiedBy:   "staff",
			CustomerName: "John",
			PartySize:    4,
		})

		require.NoError(t, err)
		assert.NotNil(t, result.Table)
		assert.NotNil(t, result.Session)
		tableRepo.AssertExpectations(t)
	})

	t.Run("success from reserved", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusReserved)
		occupiedTable := *table
		occupiedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)
		tableRepo.On("CreateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&occupiedTable, nil).Once()

		result, err := uc.OccupyTable(ctx, &OccupyTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.NoError(t, err)
		assert.NotNil(t, result)
		tableRepo.AssertExpectations(t)
	})

	t.Run("already has active session", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		session := newTestSession(table.ID, restaurantID)

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetActiveSession", table.ID).Return(session, nil)

		_, err := uc.OccupyTable(ctx, &OccupyTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.Error(t, err)
		assert.Contains(t, err.Error(), "active session")
		tableRepo.AssertExpectations(t)
	})

	t.Run("invalid transition from cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusCleaning)

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)

		_, err := uc.OccupyTable(ctx, &OccupyTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.Error(t, err)
		assert.Contains(t, err.Error(), "cannot occupy")
		tableRepo.AssertExpectations(t)
	})

	t.Run("defaults party size to 1", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		occupiedTable := *table
		occupiedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)
		tableRepo.On("CreateSession", mock.MatchedBy(func(s *domain.TableSession) bool {
			return s.PartySize == 1
		})).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&occupiedTable, nil).Once()

		result, err := uc.OccupyTable(ctx, &OccupyTableInput{
			TableID:   table.ID,
			PartySize: 0, // should default to 1
		})

		require.NoError(t, err)
		assert.NotNil(t, result)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// ReleaseTable Tests
// ============================================================================

func TestTableUseCase_ReleaseTable(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("release with cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		session := newTestSession(table.ID, restaurantID)
		cleaningTable := *table
		cleaningTable.Status = domain.TableStatusCleaning

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(session, nil)
		tableRepo.On("UpdateSession", mock.MatchedBy(func(s *domain.TableSession) bool {
			return s.Status == domain.SessionStatusCompleted && s.TotalAmount != nil && *s.TotalAmount == int64(5000)
		})).Return(nil)
		tableRepo.On("SetCurrentOrder", table.ID, (*uuid.UUID)(nil)).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusCleaning).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&cleaningTable, nil).Once()

		result, err := uc.ReleaseTable(ctx, &ReleaseTableInput{
			TableID:       table.ID,
			TotalAmount:   5000,
			NeedsCleaning: true,
		})

		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusCleaning, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("release without cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		availableTable := *table
		availableTable.Status = domain.TableStatusAvailable

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)
		tableRepo.On("SetCurrentOrder", table.ID, (*uuid.UUID)(nil)).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusAvailable).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&availableTable, nil).Once()

		result, err := uc.ReleaseTable(ctx, &ReleaseTableInput{
			TableID:       table.ID,
			NeedsCleaning: false,
		})

		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusAvailable, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("table not occupied", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByID", table.ID).Return(table, nil)

		_, err := uc.ReleaseTable(ctx, &ReleaseTableInput{
			TableID: table.ID,
		})

		require.Error(t, err)
		assert.Contains(t, err.Error(), "not occupied")
		tableRepo.AssertExpectations(t)
	})

	t.Run("table not found", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		id := uuid.New()
		tableRepo.On("GetByID", id).Return(nil, domain.ErrTableNotFound)

		_, err := uc.ReleaseTable(ctx, &ReleaseTableInput{
			TableID: id,
		})

		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// MarkTableForCleaning Tests
// ============================================================================

func TestTableUseCase_MarkTableForCleaning(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success from occupied", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		session := newTestSession(table.ID, restaurantID)
		cleaningTable := *table
		cleaningTable.Status = domain.TableStatusCleaning

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("GetActiveSession", table.ID).Return(session, nil)
		tableRepo.On("UpdateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
		tableRepo.On("SetCurrentOrder", table.ID, (*uuid.UUID)(nil)).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusCleaning).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&cleaningTable, nil).Once()

		result, err := uc.MarkTableForCleaning(ctx, table.ID)
		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusCleaning, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("invalid from available", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByID", table.ID).Return(table, nil)

		_, err := uc.MarkTableForCleaning(ctx, table.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "cannot mark for cleaning")
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// MarkTableAsClean Tests
// ============================================================================

func TestTableUseCase_MarkTableAsClean(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success from cleaning", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusCleaning)
		availableTable := *table
		availableTable.Status = domain.TableStatusAvailable

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusAvailable).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&availableTable, nil).Once()

		result, err := uc.MarkTableAsClean(ctx, table.ID)
		require.NoError(t, err)
		assert.Equal(t, domain.TableStatusAvailable, result.Status)
		tableRepo.AssertExpectations(t)
	})

	t.Run("invalid from available (already clean)", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		// available → available is not a valid transition
		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByID", table.ID).Return(table, nil)

		_, err := uc.MarkTableAsClean(ctx, table.ID)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "cannot mark as clean")
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// ClaimTable Tests
// ============================================================================

func TestTableUseCase_ClaimTable(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success from available", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		occupiedTable := *table
		occupiedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("CreateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&occupiedTable, nil).Once()

		result, err := uc.ClaimTable(ctx, &ClaimTableInput{
			TableID:      table.ID,
			CustomerName: "Alice",
			PartySize:    3,
		})

		require.NoError(t, err)
		assert.NotNil(t, result.Table)
		assert.NotNil(t, result.Session)
		tableRepo.AssertExpectations(t)
	})

	t.Run("success from reserved", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusReserved)
		occupiedTable := *table
		occupiedTable.Status = domain.TableStatusOccupied

		tableRepo.On("GetByID", table.ID).Return(table, nil).Once()
		tableRepo.On("CreateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
		tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
		tableRepo.On("GetByID", table.ID).Return(&occupiedTable, nil).Once()

		result, err := uc.ClaimTable(ctx, &ClaimTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.NoError(t, err)
		assert.NotNil(t, result)
		tableRepo.AssertExpectations(t)
	})

	t.Run("returns existing session if occupied", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		session := newTestSession(table.ID, restaurantID)

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetActiveSession", table.ID).Return(session, nil)

		result, err := uc.ClaimTable(ctx, &ClaimTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.NoError(t, err)
		assert.Equal(t, session.ID, result.Session.ID)
		tableRepo.AssertExpectations(t)
	})

	t.Run("occupied with no session returns error", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusCleaning)
		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)

		_, err := uc.ClaimTable(ctx, &ClaimTableInput{
			TableID:   table.ID,
			PartySize: 2,
		})

		require.Error(t, err)
		assert.Contains(t, err.Error(), "not available")
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// ListSessions Tests
// ============================================================================

func TestTableUseCase_ListSessions(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	tableID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		sessions := []*domain.TableSession{
			newTestSession(tableID, restaurantID),
			newTestSession(tableID, restaurantID),
		}

		filter := domain.SessionFilter{
			RestaurantID: &restaurantID,
			Limit:        10,
		}

		tableRepo.On("ListSessions", filter).Return(sessions, 2, nil)

		result, total, err := uc.ListSessions(ctx, filter)
		require.NoError(t, err)
		assert.Len(t, result, 2)
		assert.Equal(t, 2, total)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// GetSessionByID Tests
// ============================================================================

func TestTableUseCase_GetSessionByID(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()
	tableID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		session := newTestSession(tableID, restaurantID)
		tableRepo.On("GetSessionByID", session.ID).Return(session, nil)

		result, err := uc.GetSessionByID(ctx, session.ID)
		require.NoError(t, err)
		assert.Equal(t, session.ID, result.ID)
		tableRepo.AssertExpectations(t)
	})

	t.Run("not found", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		id := uuid.New()
		tableRepo.On("GetSessionByID", id).Return(nil, domain.ErrSessionNotFound)

		_, err := uc.GetSessionByID(ctx, id)
		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// GetTableOccupancyStats Tests
// ============================================================================

func TestTableUseCase_GetTableOccupancyStats(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success with mixed statuses", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tables := []*domain.Table{
			newTestTable(restaurantID, domain.TableStatusAvailable),
			newTestTable(restaurantID, domain.TableStatusAvailable),
			newTestTable(restaurantID, domain.TableStatusOccupied),
			newTestTable(restaurantID, domain.TableStatusOccupied),
			newTestTable(restaurantID, domain.TableStatusOccupied),
			newTestTable(restaurantID, domain.TableStatusReserved),
			newTestTable(restaurantID, domain.TableStatusCleaning),
			newTestTable(restaurantID, domain.TableStatusOutOfService),
		}

		tableRepo.On("List", mock.AnythingOfType("domain.TableFilter")).Return(tables, nil)
		tableRepo.On("GetAverageSessionDuration", restaurantID).Return(float64(45.5), nil)

		stats, err := uc.GetTableOccupancyStats(ctx, restaurantID)
		require.NoError(t, err)
		assert.Equal(t, 8, stats.TotalTables)
		assert.Equal(t, 2, stats.AvailableTables)
		assert.Equal(t, 3, stats.OccupiedTables)
		assert.Equal(t, 1, stats.ReservedTables)
		assert.Equal(t, 1, stats.CleaningTables)
		assert.Equal(t, 1, stats.OutOfServiceTables)
		// OccupancyRate = 3 / (8-1) * 100 = 42.857...
		assert.InDelta(t, 42.86, stats.OccupancyRate, 0.1)
		assert.Equal(t, 45.5, stats.AvgSessionMinutes)
		tableRepo.AssertExpectations(t)
	})

	t.Run("empty restaurant", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableRepo.On("List", mock.AnythingOfType("domain.TableFilter")).Return([]*domain.Table{}, nil)
		tableRepo.On("GetAverageSessionDuration", restaurantID).Return(float64(0), nil)

		stats, err := uc.GetTableOccupancyStats(ctx, restaurantID)
		require.NoError(t, err)
		assert.Equal(t, 0, stats.TotalTables)
		assert.Equal(t, float64(0), stats.OccupancyRate)
		tableRepo.AssertExpectations(t)
	})

	t.Run("all out of service", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tables := []*domain.Table{
			newTestTable(restaurantID, domain.TableStatusOutOfService),
			newTestTable(restaurantID, domain.TableStatusOutOfService),
		}

		tableRepo.On("List", mock.AnythingOfType("domain.TableFilter")).Return(tables, nil)
		tableRepo.On("GetAverageSessionDuration", restaurantID).Return(float64(0), nil)

		stats, err := uc.GetTableOccupancyStats(ctx, restaurantID)
		require.NoError(t, err)
		assert.Equal(t, 2, stats.TotalTables)
		assert.Equal(t, float64(0), stats.OccupancyRate) // no division by zero
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// GetTableSessionCount Tests
// ============================================================================

func TestTableUseCase_GetTableSessionCount(t *testing.T) {
	ctx := context.Background()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableID := uuid.New()
		tableRepo.On("GetTableSessionCount", tableID).Return(15, nil)

		count, err := uc.GetTableSessionCount(ctx, tableID)
		require.NoError(t, err)
		assert.Equal(t, 15, count)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// Waiter Request Tests
// ============================================================================

func TestTableUseCase_RequestWaiter(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetPendingWaiterRequest", table.ID).Return(nil, nil)
		tableRepo.On("GetActiveSession", table.ID).Return(nil, domain.ErrSessionNotFound)
		tableRepo.On("CreateWaiterRequest", mock.AnythingOfType("*domain.WaiterRequest")).Return(nil)

		request, err := uc.RequestWaiter(ctx, &RequestWaiterInput{
			TableID: table.ID,
			Type:    domain.WaiterRequestTypeAssistance,
			Notes:   "Need extra napkins",
		})

		require.NoError(t, err)
		assert.NotNil(t, request)
		tableRepo.AssertExpectations(t)
	})

	t.Run("returns existing pending request", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusOccupied)
		existingRequest := &domain.WaiterRequest{
			ID:      uuid.New(),
			TableID: table.ID,
			Status:  domain.WaiterRequestStatusPending,
		}

		tableRepo.On("GetByID", table.ID).Return(table, nil)
		tableRepo.On("GetPendingWaiterRequest", table.ID).Return(existingRequest, nil)

		request, err := uc.RequestWaiter(ctx, &RequestWaiterInput{
			TableID: table.ID,
			Type:    domain.WaiterRequestTypeAssistance,
		})

		require.NoError(t, err)
		assert.Equal(t, existingRequest.ID, request.ID)
		tableRepo.AssertExpectations(t)
	})
}

func TestTableUseCase_AcknowledgeWaiterRequest(t *testing.T) {
	ctx := context.Background()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		requestID := uuid.New()
		userID := uuid.New()

		tableRepo.On("UpdateWaiterRequestStatus", requestID, domain.WaiterRequestStatusAcknowledged, &userID).Return(nil)

		err := uc.AcknowledgeWaiterRequest(ctx, requestID, userID)
		require.NoError(t, err)
		tableRepo.AssertExpectations(t)
	})
}

func TestTableUseCase_CompleteWaiterRequest(t *testing.T) {
	ctx := context.Background()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		requestID := uuid.New()
		tableRepo.On("UpdateWaiterRequestStatus", requestID, domain.WaiterRequestStatusCompleted, (*uuid.UUID)(nil)).Return(nil)

		err := uc.CompleteWaiterRequest(ctx, requestID)
		require.NoError(t, err)
		tableRepo.AssertExpectations(t)
	})
}

func TestTableUseCase_CancelWaiterRequest(t *testing.T) {
	ctx := context.Background()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		requestID := uuid.New()
		tableRepo.On("UpdateWaiterRequestStatus", requestID, domain.WaiterRequestStatusCancelled, (*uuid.UUID)(nil)).Return(nil)

		err := uc.CancelWaiterRequest(ctx, requestID)
		require.NoError(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// GetByQRCode Tests
// ============================================================================

func TestTableUseCase_GetByQRCode(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		table := newTestTable(restaurantID, domain.TableStatusAvailable)
		tableRepo.On("GetByQRCode", table.QRCode).Return(table, nil)

		result, err := uc.GetByQRCode(ctx, table.QRCode)
		require.NoError(t, err)
		assert.Equal(t, table.ID, result.ID)
		tableRepo.AssertExpectations(t)
	})

	t.Run("not found", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tableRepo.On("GetByQRCode", "invalid").Return(nil, domain.ErrTableNotFound)

		_, err := uc.GetByQRCode(ctx, "invalid")
		require.Error(t, err)
		tableRepo.AssertExpectations(t)
	})
}

// ============================================================================
// List Tests
// ============================================================================

func TestTableUseCase_List(t *testing.T) {
	ctx := context.Background()
	restaurantID := uuid.New()

	t.Run("success", func(t *testing.T) {
		tableRepo := new(MockTableRepository)
		restaurantRepo := new(MockRestaurantRepository)
		uc := newTestTableUseCase(tableRepo, restaurantRepo)

		tables := []*domain.Table{
			newTestTable(restaurantID, domain.TableStatusAvailable),
			newTestTable(restaurantID, domain.TableStatusOccupied),
		}

		filter := domain.TableFilter{RestaurantID: &restaurantID}
		tableRepo.On("List", filter).Return(tables, nil)

		result, err := uc.List(ctx, filter)
		require.NoError(t, err)
		assert.Len(t, result, 2)
		tableRepo.AssertExpectations(t)
	})
}
