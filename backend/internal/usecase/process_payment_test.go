package usecase

import (
	"context"
	"testing"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// ProcessPayment Tests
// ============================================================================

func TestProcessPayment_Success_DineIn(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusServed

	session := &domain.TableSession{
		ID:      uuid.New(),
		TableID: tableID,
		Status:  domain.SessionStatusActive,
	}

	occupiedTable := &domain.Table{
		ID:             tableID,
		RestaurantID:   restaurantID,
		Status:         domain.TableStatusOccupied,
		CurrentOrderID: &order.ID,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("ProcessPayment", mock.Anything, input).Return(nil)
	tableRepo.On("GetByID", tableID).Return(occupiedTable, nil)
	tableRepo.On("GetActiveSession", tableID).Return(session, nil)
	tableRepo.On("UpdateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
	tableRepo.On("SetCurrentOrder", tableID, (*uuid.UUID)(nil)).Return(nil)
	tableRepo.On("UpdateStatus", tableID, domain.TableStatusCleaning).Return(nil)

	err := uc.ProcessPayment(context.Background(), input)
	require.NoError(t, err)

	orderRepo.AssertCalled(t, "ProcessPayment", mock.Anything, input)
	tableRepo.AssertCalled(t, "UpdateStatus", tableID, domain.TableStatusCleaning)
	tableRepo.AssertCalled(t, "SetCurrentOrder", tableID, (*uuid.UUID)(nil))
	tableRepo.AssertCalled(t, "UpdateSession", mock.AnythingOfType("*domain.TableSession"))
}

func TestProcessPayment_Success_Takeout(t *testing.T) {
	restaurantID := uuid.New()
	order := &domain.Order{
		ID:            uuid.New(),
		RestaurantID:  restaurantID,
		Type:          domain.OrderTypeTakeout,
		Status:        domain.OrderStatusReady,
		PaymentStatus: domain.PaymentStatusPending,
		Total:         500,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCard,
		PaymentAmount: 500,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("ProcessPayment", mock.Anything, input).Return(nil)

	err := uc.ProcessPayment(context.Background(), input)
	require.NoError(t, err)

	orderRepo.AssertCalled(t, "ProcessPayment", mock.Anything, input)
	// No table operations for takeout
	tableRepo.AssertNotCalled(t, "GetByID", mock.Anything)
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
}

func TestProcessPayment_AlreadyPaid(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusServed

	now := order.CreatedAt
	order.PaidAt = &now

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)

	err := uc.ProcessPayment(context.Background(), input)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "already been paid")

	orderRepo.AssertNotCalled(t, "ProcessPayment", mock.Anything, mock.Anything)
}

func TestProcessPayment_InvalidStatus_Pending(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusPending

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)

	err := uc.ProcessPayment(context.Background(), input)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "cannot process payment")

	orderRepo.AssertNotCalled(t, "ProcessPayment", mock.Anything, mock.Anything)
}

func TestProcessPayment_InvalidStatus_Completed(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusCompleted

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)

	err := uc.ProcessPayment(context.Background(), input)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "cannot process payment")
}

func TestProcessPayment_InvalidStatus_Cancelled(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusCancelled

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)

	err := uc.ProcessPayment(context.Background(), input)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "cannot process payment")
}

func TestProcessPayment_OrderNotFound(t *testing.T) {
	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderID := uuid.New()
	input := &domain.PaymentInput{
		OrderID:       orderID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", orderID).Return(nil, domain.ErrOrderNotFound)

	err := uc.ProcessPayment(context.Background(), input)
	assert.Error(t, err)
}

func TestProcessPayment_ReadyStatus(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusReady

	session := &domain.TableSession{
		ID:      uuid.New(),
		TableID: tableID,
		Status:  domain.SessionStatusActive,
	}

	occupiedTable := &domain.Table{
		ID:             tableID,
		RestaurantID:   restaurantID,
		Status:         domain.TableStatusOccupied,
		CurrentOrderID: &order.ID,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodMobile,
		PaymentAmount: 1200,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("ProcessPayment", mock.Anything, input).Return(nil)
	tableRepo.On("GetByID", tableID).Return(occupiedTable, nil)
	tableRepo.On("GetActiveSession", tableID).Return(session, nil)
	tableRepo.On("UpdateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
	tableRepo.On("SetCurrentOrder", tableID, (*uuid.UUID)(nil)).Return(nil)
	tableRepo.On("UpdateStatus", tableID, domain.TableStatusCleaning).Return(nil)

	err := uc.ProcessPayment(context.Background(), input)
	require.NoError(t, err)

	orderRepo.AssertCalled(t, "ProcessPayment", mock.Anything, input)
}

func TestProcessPayment_PaymentAmountRecorded(t *testing.T) {
	restaurantID := uuid.New()
	order := &domain.Order{
		ID:            uuid.New(),
		RestaurantID:  restaurantID,
		Type:          domain.OrderTypeTakeout,
		Status:        domain.OrderStatusServed,
		PaymentStatus: domain.PaymentStatusPending,
		Total:         1500,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	staffID := uuid.New()
	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCheck,
		PaymentAmount: 1800, // Includes tip
		PaidByID:      staffID,
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("ProcessPayment", mock.Anything, input).Return(nil)

	err := uc.ProcessPayment(context.Background(), input)
	require.NoError(t, err)

	// Verify the exact input was passed to repo
	orderRepo.AssertCalled(t, "ProcessPayment", mock.Anything, input)
	call := orderRepo.Calls[1] // Second call is ProcessPayment
	actualInput := call.Arguments[1].(*domain.PaymentInput)
	assert.Equal(t, domain.PaymentMethodCheck, actualInput.PaymentMethod)
	assert.Equal(t, int64(1800), actualInput.PaymentAmount)
	assert.Equal(t, staffID, actualInput.PaidByID)
}

func TestProcessPayment_TableTransitionGracefulFailure(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusServed

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	input := &domain.PaymentInput{
		OrderID:       order.ID,
		PaymentMethod: domain.PaymentMethodCash,
		PaymentAmount: 1000,
		PaidByID:      uuid.New(),
	}

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("ProcessPayment", mock.Anything, input).Return(nil)
	// Table lookup fails but payment should still succeed
	tableRepo.On("GetByID", tableID).Return(nil, assert.AnError)

	err := uc.ProcessPayment(context.Background(), input)
	require.NoError(t, err)

	orderRepo.AssertCalled(t, "ProcessPayment", mock.Anything, input)
}

// ============================================================================
// CanBePaidFor Tests
// ============================================================================

func TestCanBePaidFor(t *testing.T) {
	tests := []struct {
		name     string
		status   domain.OrderStatus
		expected bool
	}{
		{"pending", domain.OrderStatusPending, false},
		{"confirmed", domain.OrderStatusConfirmed, false},
		{"preparing", domain.OrderStatusPreparing, false},
		{"ready", domain.OrderStatusReady, true},
		{"served", domain.OrderStatusServed, true},
		{"completed", domain.OrderStatusCompleted, false},
		{"cancelled", domain.OrderStatusCancelled, false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			order := &domain.Order{Status: tt.status}
			assert.Equal(t, tt.expected, order.CanBePaidFor())
		})
	}
}

// ============================================================================
// GetPendingCleaningTables Tests
// ============================================================================

func TestGetPendingCleaningTables_DelegatesToRepo(t *testing.T) {
	restaurantID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	expected := []*domain.CleaningRequest{
		{
			TableID:     uuid.New(),
			TableNumber: "5",
			Location:    "Patio",
			OrderTotal:  2500,
		},
	}

	orderRepo.On("GetPendingCleaningTables", mock.Anything, restaurantID).Return(expected, nil)

	result, err := uc.GetPendingCleaningTables(context.Background(), restaurantID)
	require.NoError(t, err)
	assert.Len(t, result, 1)
	assert.Equal(t, "5", result[0].TableNumber)
	assert.Equal(t, int64(2500), result[0].OrderTotal)
}

func TestGetPendingCleaningTables_Empty(t *testing.T) {
	restaurantID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetPendingCleaningTables", mock.Anything, restaurantID).Return([]*domain.CleaningRequest{}, nil)

	result, err := uc.GetPendingCleaningTables(context.Background(), restaurantID)
	require.NoError(t, err)
	assert.Empty(t, result)
}
