package usecase

import (
	"context"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
	"go.uber.org/zap"
)

// ============================================================================
// Mock Repositories for Order Tests
// ============================================================================

type MockOrderRepository struct {
	mock.Mock
}

func (m *MockOrderRepository) Create(order *domain.Order) error {
	args := m.Called(order)
	return args.Error(0)
}

func (m *MockOrderRepository) GetByID(id uuid.UUID) (*domain.Order, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Order), args.Error(1)
}

func (m *MockOrderRepository) GetByOrderNumber(restaurantID uuid.UUID, orderNumber string) (*domain.Order, error) {
	args := m.Called(restaurantID, orderNumber)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Order), args.Error(1)
}

func (m *MockOrderRepository) Update(order *domain.Order) error {
	args := m.Called(order)
	return args.Error(0)
}

func (m *MockOrderRepository) UpdateStatus(id uuid.UUID, status domain.OrderStatus) error {
	args := m.Called(id, status)
	return args.Error(0)
}

func (m *MockOrderRepository) UpdatePaymentStatus(id uuid.UUID, status domain.PaymentStatus, method *domain.PaymentMethod) error {
	args := m.Called(id, status, method)
	return args.Error(0)
}

func (m *MockOrderRepository) Delete(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockOrderRepository) List(filter domain.OrderFilter) ([]*domain.Order, int, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.Order), args.Int(1), args.Error(2)
}

func (m *MockOrderRepository) GetActiveOrders(restaurantID uuid.UUID) ([]*domain.Order, error) {
	args := m.Called(restaurantID)
	return args.Get(0).([]*domain.Order), args.Error(1)
}

func (m *MockOrderRepository) GetOrdersByTable(tableID uuid.UUID, activeOnly bool) ([]*domain.Order, error) {
	args := m.Called(tableID, activeOnly)
	return args.Get(0).([]*domain.Order), args.Error(1)
}

func (m *MockOrderRepository) GenerateOrderNumber(restaurantID uuid.UUID) (string, error) {
	args := m.Called(restaurantID)
	return args.String(0), args.Error(1)
}

func (m *MockOrderRepository) GetStats(restaurantID uuid.UUID, dateFrom, dateTo time.Time) (*domain.OrderStats, error) {
	args := m.Called(restaurantID, dateFrom, dateTo)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.OrderStats), args.Error(1)
}

func (m *MockOrderRepository) GetPopularItems(restaurantID uuid.UUID, dateFrom, dateTo time.Time, limit int) ([]domain.PopularItem, error) {
	args := m.Called(restaurantID, dateFrom, dateTo, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]domain.PopularItem), args.Error(1)
}

func (m *MockOrderRepository) UpdateItemStatus(itemID uuid.UUID, status domain.OrderItemStatus) error {
	args := m.Called(itemID, status)
	return args.Error(0)
}

func (m *MockOrderRepository) AddItem(item *domain.OrderItem) error {
	args := m.Called(item)
	return args.Error(0)
}

func (m *MockOrderRepository) RemoveItem(itemID uuid.UUID) error {
	args := m.Called(itemID)
	return args.Error(0)
}

func (m *MockOrderRepository) PromoteOrderToPreparing(itemID uuid.UUID) (*uuid.UUID, error) {
	args := m.Called(itemID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	v := args.Get(0).(uuid.UUID)
	return &v, args.Error(1)
}

func (m *MockOrderRepository) PromoteOrderToReadyIfAllItemsDone(itemID uuid.UUID) (*uuid.UUID, error) {
	args := m.Called(itemID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	v := args.Get(0).(uuid.UUID)
	return &v, args.Error(1)
}

func (m *MockOrderRepository) PromoteOrderToServedIfAllItemsServed(itemID uuid.UUID) (*uuid.UUID, error) {
	args := m.Called(itemID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	v := args.Get(0).(uuid.UUID)
	return &v, args.Error(1)
}

func (m *MockOrderRepository) UpdateAllOrderItemsToStatus(orderID uuid.UUID, fromStatuses []domain.OrderItemStatus, toStatus domain.OrderItemStatus) error {
	args := m.Called(orderID, fromStatuses, toStatus)
	return args.Error(0)
}

func (m *MockOrderRepository) ConfirmOrders(ids []uuid.UUID) error {
	args := m.Called(ids)
	return args.Error(0)
}

func (m *MockOrderRepository) RequestBill(ctx context.Context, orderID uuid.UUID) error {
	args := m.Called(ctx, orderID)
	return args.Error(0)
}

func (m *MockOrderRepository) AcknowledgeBillRequest(ctx context.Context, orderID, acknowledgedByID uuid.UUID) error {
	args := m.Called(ctx, orderID, acknowledgedByID)
	return args.Error(0)
}

func (m *MockOrderRepository) GetPendingBillRequests(ctx context.Context, restaurantID uuid.UUID) ([]*domain.BillRequest, error) {
	args := m.Called(ctx, restaurantID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.BillRequest), args.Error(1)
}

func (m *MockOrderRepository) ProcessPayment(ctx context.Context, input *domain.PaymentInput) error {
	args := m.Called(ctx, input)
	return args.Error(0)
}

func (m *MockOrderRepository) GetPendingCleaningTables(ctx context.Context, restaurantID uuid.UUID) ([]*domain.CleaningRequest, error) {
	args := m.Called(ctx, restaurantID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*domain.CleaningRequest), args.Error(1)
}

type MockMenuRepository struct {
	mock.Mock
}

func (m *MockMenuRepository) CreateCategory(category *domain.MenuCategory) error {
	args := m.Called(category)
	return args.Error(0)
}

func (m *MockMenuRepository) GetCategoryByID(id uuid.UUID) (*domain.MenuCategory, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.MenuCategory), args.Error(1)
}

func (m *MockMenuRepository) UpdateCategory(category *domain.MenuCategory) error {
	args := m.Called(category)
	return args.Error(0)
}

func (m *MockMenuRepository) DeleteCategory(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockMenuRepository) ListCategories(filter domain.CategoryFilter) ([]*domain.MenuCategory, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.MenuCategory), args.Error(1)
}

func (m *MockMenuRepository) ReorderCategories(restaurantID uuid.UUID, orderedIDs []uuid.UUID) error {
	args := m.Called(restaurantID, orderedIDs)
	return args.Error(0)
}

func (m *MockMenuRepository) CreateItem(item *domain.MenuItem) error {
	args := m.Called(item)
	return args.Error(0)
}

func (m *MockMenuRepository) GetItemByID(id uuid.UUID) (*domain.MenuItem, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.MenuItem), args.Error(1)
}

func (m *MockMenuRepository) UpdateItem(item *domain.MenuItem) error {
	args := m.Called(item)
	return args.Error(0)
}

func (m *MockMenuRepository) DeleteItem(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockMenuRepository) ListItems(filter domain.MenuFilter) ([]*domain.MenuItem, int, error) {
	args := m.Called(filter)
	return args.Get(0).([]*domain.MenuItem), args.Int(1), args.Error(2)
}

func (m *MockMenuRepository) SetItemAvailability(id uuid.UUID, available bool) error {
	args := m.Called(id, available)
	return args.Error(0)
}

func (m *MockMenuRepository) ReorderItems(categoryID uuid.UUID, orderedIDs []uuid.UUID) error {
	args := m.Called(categoryID, orderedIDs)
	return args.Error(0)
}

func (m *MockMenuRepository) CreateVariant(variant *domain.MenuItemVariant) error {
	args := m.Called(variant)
	return args.Error(0)
}

func (m *MockMenuRepository) UpdateVariant(variant *domain.MenuItemVariant) error {
	args := m.Called(variant)
	return args.Error(0)
}

func (m *MockMenuRepository) DeleteVariant(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockMenuRepository) GetVariantsByItemID(itemID uuid.UUID) ([]domain.MenuItemVariant, error) {
	args := m.Called(itemID)
	return args.Get(0).([]domain.MenuItemVariant), args.Error(1)
}

func (m *MockMenuRepository) GetVariantByID(id uuid.UUID) (*domain.MenuItemVariant, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.MenuItemVariant), args.Error(1)
}

func (m *MockMenuRepository) CreateOption(option *domain.MenuItemOption) error {
	args := m.Called(option)
	return args.Error(0)
}

func (m *MockMenuRepository) UpdateOption(option *domain.MenuItemOption) error {
	args := m.Called(option)
	return args.Error(0)
}

func (m *MockMenuRepository) DeleteOption(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockMenuRepository) GetOptionsByItemID(itemID uuid.UUID) ([]domain.MenuItemOption, error) {
	args := m.Called(itemID)
	return args.Get(0).([]domain.MenuItemOption), args.Error(1)
}

func (m *MockMenuRepository) GetOptionByID(id uuid.UUID) (*domain.MenuItemOption, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.MenuItemOption), args.Error(1)
}

func (m *MockMenuRepository) GetFullMenu(restaurantID uuid.UUID) ([]*domain.MenuCategory, error) {
	args := m.Called(restaurantID)
	return args.Get(0).([]*domain.MenuCategory), args.Error(1)
}

// ============================================================================
// Test Helpers
// ============================================================================

func newTestOrderUseCase(orderRepo *MockOrderRepository, menuRepo *MockMenuRepository, tableRepo *MockTableRepository) *OrderUseCase {
	return NewOrderUseCase(orderRepo, menuRepo, tableRepo, nil, zap.NewNop())
}

func newTestOrder(restaurantID, tableID uuid.UUID) *domain.Order {
	return &domain.Order{
		ID:            uuid.New(),
		RestaurantID:  restaurantID,
		TableID:       &tableID,
		OrderNumber:   "ORD-001",
		Type:          domain.OrderTypeDineIn,
		Status:        domain.OrderStatusPending,
		PaymentStatus: domain.PaymentStatusPending,
		Subtotal:      1000,
		Total:         1000,
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
	}
}

func newTestAvailableTable(restaurantID uuid.UUID) *domain.Table {
	return &domain.Table{
		ID:           uuid.New(),
		RestaurantID: restaurantID,
		TableNumber:  1,
		QRCode:       "qr-test",
		Capacity:     4,
		Status:       domain.TableStatusAvailable,
		IsActive:     true,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}
}

// ============================================================================
// Order Create — Table Integration Tests
// ============================================================================

func TestOrderCreate_OccupiesTable(t *testing.T) {
	restaurantID := uuid.New()
	table := newTestAvailableTable(restaurantID)
	menuItemID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	// Menu item lookup
	menuRepo.On("GetItemByID", menuItemID).Return(&domain.MenuItem{
		ID:          menuItemID,
		Name:        "Latte",
		Price:       500,
		IsAvailable: true,
	}, nil)

	// Order number generation and creation
	orderRepo.On("GenerateOrderNumber", restaurantID).Return("ORD-001", nil)
	orderRepo.On("Create", mock.AnythingOfType("*domain.Order")).Return(nil)

	// Table validation (before create)
	tableRepo.On("GetByID", table.ID).Return(table, nil)

	// Table occupation (after create)
	tableRepo.On("SetCurrentOrder", table.ID, mock.AnythingOfType("*uuid.UUID")).Return(nil)
	tableRepo.On("UpdateStatus", table.ID, domain.TableStatusOccupied).Return(nil)
	tableRepo.On("CreateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)

	input := &CreateOrderInput{
		RestaurantID: restaurantID,
		TableID:      &table.ID,
		Type:         domain.OrderTypeDineIn,
		CustomerName: "John",
		Items: []CreateOrderItemInput{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	order, err := uc.Create(context.Background(), input)
	require.NoError(t, err)
	assert.NotNil(t, order)
	assert.Equal(t, &table.ID, order.TableID)

	tableRepo.AssertCalled(t, "UpdateStatus", table.ID, domain.TableStatusOccupied)
	tableRepo.AssertCalled(t, "SetCurrentOrder", table.ID, mock.AnythingOfType("*uuid.UUID"))
	tableRepo.AssertCalled(t, "CreateSession", mock.AnythingOfType("*domain.TableSession"))
}

func TestOrderCreate_RejectsUnavailableTable(t *testing.T) {
	restaurantID := uuid.New()
	table := newTestAvailableTable(restaurantID)
	table.Status = domain.TableStatusCleaning
	menuItemID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	menuRepo.On("GetItemByID", menuItemID).Return(&domain.MenuItem{
		ID:          menuItemID,
		Name:        "Latte",
		Price:       500,
		IsAvailable: true,
	}, nil)
	orderRepo.On("GenerateOrderNumber", restaurantID).Return("ORD-001", nil)

	// Table is in cleaning status
	tableRepo.On("GetByID", table.ID).Return(table, nil)

	input := &CreateOrderInput{
		RestaurantID: restaurantID,
		TableID:      &table.ID,
		Type:         domain.OrderTypeDineIn,
		Items: []CreateOrderItemInput{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	order, err := uc.Create(context.Background(), input)
	assert.Error(t, err)
	assert.Nil(t, order)
	assert.Contains(t, err.Error(), "not available")

	// Order should NOT have been created
	orderRepo.AssertNotCalled(t, "Create", mock.Anything)
}

func TestOrderCreate_AddsToAlreadyOccupiedTable(t *testing.T) {
	restaurantID := uuid.New()
	table := newTestAvailableTable(restaurantID)
	table.Status = domain.TableStatusOccupied
	existingOrderID := uuid.New()
	table.CurrentOrderID = &existingOrderID
	menuItemID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	menuRepo.On("GetItemByID", menuItemID).Return(&domain.MenuItem{
		ID:          menuItemID,
		Name:        "Latte",
		Price:       500,
		IsAvailable: true,
	}, nil)
	orderRepo.On("GenerateOrderNumber", restaurantID).Return("ORD-002", nil)
	orderRepo.On("Create", mock.AnythingOfType("*domain.Order")).Return(nil)

	// Table is already occupied — first call for validation, second for occupation handling
	tableRepo.On("GetByID", table.ID).Return(table, nil)
	tableRepo.On("SetCurrentOrder", table.ID, mock.AnythingOfType("*uuid.UUID")).Return(nil)

	input := &CreateOrderInput{
		RestaurantID: restaurantID,
		TableID:      &table.ID,
		Type:         domain.OrderTypeDineIn,
		Items: []CreateOrderItemInput{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	order, err := uc.Create(context.Background(), input)
	require.NoError(t, err)
	assert.NotNil(t, order)

	// Should link order but NOT change status or create a new session
	tableRepo.AssertCalled(t, "SetCurrentOrder", table.ID, mock.AnythingOfType("*uuid.UUID"))
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
	tableRepo.AssertNotCalled(t, "CreateSession", mock.Anything)
}

func TestOrderCreate_TakeoutSkipsTableIntegration(t *testing.T) {
	restaurantID := uuid.New()
	menuItemID := uuid.New()

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	menuRepo.On("GetItemByID", menuItemID).Return(&domain.MenuItem{
		ID:          menuItemID,
		Name:        "Latte",
		Price:       500,
		IsAvailable: true,
	}, nil)
	orderRepo.On("GenerateOrderNumber", restaurantID).Return("ORD-001", nil)
	orderRepo.On("Create", mock.AnythingOfType("*domain.Order")).Return(nil)

	input := &CreateOrderInput{
		RestaurantID: restaurantID,
		Type:         domain.OrderTypeTakeout,
		Items: []CreateOrderItemInput{
			{MenuItemID: menuItemID, Quantity: 1},
		},
	}

	order, err := uc.Create(context.Background(), input)
	require.NoError(t, err)
	assert.NotNil(t, order)

	// No table operations should have occurred
	tableRepo.AssertNotCalled(t, "GetByID", mock.Anything)
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
}

// ============================================================================
// Order UpdateStatus — Table Integration Tests
// ============================================================================

func TestOrderUpdateStatus_CompletedSetsTableToCleaning(t *testing.T) {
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

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("UpdateStatus", order.ID, domain.OrderStatusCompleted).Return(nil)
	tableRepo.On("GetByID", tableID).Return(occupiedTable, nil)
	tableRepo.On("GetActiveSession", tableID).Return(session, nil)
	tableRepo.On("UpdateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
	tableRepo.On("SetCurrentOrder", tableID, (*uuid.UUID)(nil)).Return(nil)
	tableRepo.On("UpdateStatus", tableID, domain.TableStatusCleaning).Return(nil)

	err := uc.UpdateStatus(context.Background(), order.ID, domain.OrderStatusCompleted)
	require.NoError(t, err)

	tableRepo.AssertCalled(t, "UpdateStatus", tableID, domain.TableStatusCleaning)
	tableRepo.AssertCalled(t, "SetCurrentOrder", tableID, (*uuid.UUID)(nil))
	tableRepo.AssertCalled(t, "UpdateSession", mock.AnythingOfType("*domain.TableSession"))
}

func TestOrderUpdateStatus_CompletedNoTableForTakeout(t *testing.T) {
	restaurantID := uuid.New()
	order := &domain.Order{
		ID:           uuid.New(),
		RestaurantID: restaurantID,
		Type:         domain.OrderTypeTakeout,
		Status:       domain.OrderStatusReady,
		Total:        1000,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("UpdateStatus", order.ID, domain.OrderStatusCompleted).Return(nil)

	err := uc.UpdateStatus(context.Background(), order.ID, domain.OrderStatusCompleted)
	require.NoError(t, err)

	// No table operations for takeout
	tableRepo.AssertNotCalled(t, "GetByID", mock.Anything)
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
}

func TestOrderUpdateStatus_ServedKeepsTableOccupied(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusReady

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("UpdateStatus", order.ID, domain.OrderStatusServed).Return(nil)

	err := uc.UpdateStatus(context.Background(), order.ID, domain.OrderStatusServed)
	require.NoError(t, err)

	// Table should NOT be updated on "served" status
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
}

// ============================================================================
// Order Cancel — Table Integration Tests
// ============================================================================

func TestOrderCancel_ReleasesTable(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)

	occupiedTable := &domain.Table{
		ID:             tableID,
		RestaurantID:   restaurantID,
		Status:         domain.TableStatusOccupied,
		CurrentOrderID: &order.ID,
	}

	session := &domain.TableSession{
		ID:        uuid.New(),
		TableID:   tableID,
		Status:    domain.SessionStatusActive,
		StartedAt: time.Now().Add(-30 * time.Minute),
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("UpdateStatus", order.ID, domain.OrderStatusCancelled).Return(nil)
	tableRepo.On("GetByID", tableID).Return(occupiedTable, nil)
	tableRepo.On("GetActiveSession", tableID).Return(session, nil)
	tableRepo.On("UpdateSession", mock.AnythingOfType("*domain.TableSession")).Return(nil)
	tableRepo.On("SetCurrentOrder", tableID, (*uuid.UUID)(nil)).Return(nil)
	tableRepo.On("UpdateStatus", tableID, domain.TableStatusAvailable).Return(nil)

	err := uc.CancelWithReason(context.Background(), order.ID, "customer changed mind", nil, false)
	require.NoError(t, err)

	tableRepo.AssertCalled(t, "UpdateStatus", tableID, domain.TableStatusAvailable)
	tableRepo.AssertCalled(t, "SetCurrentOrder", tableID, (*uuid.UUID)(nil))
	tableRepo.AssertCalled(t, "UpdateSession", mock.AnythingOfType("*domain.TableSession"))
}

func TestOrderCancel_SkipsTableIfDifferentOrder(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)

	// Table's current order is a DIFFERENT order
	differentOrderID := uuid.New()
	occupiedTable := &domain.Table{
		ID:             tableID,
		RestaurantID:   restaurantID,
		Status:         domain.TableStatusOccupied,
		CurrentOrderID: &differentOrderID,
	}

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetByID", order.ID).Return(order, nil)
	orderRepo.On("UpdateStatus", order.ID, domain.OrderStatusCancelled).Return(nil)
	tableRepo.On("GetByID", tableID).Return(occupiedTable, nil)

	err := uc.CancelWithReason(context.Background(), order.ID, "test", nil, false)
	require.NoError(t, err)

	// Table should NOT be released since it belongs to a different order
	tableRepo.AssertNotCalled(t, "UpdateStatus", tableID, domain.TableStatusAvailable)
	tableRepo.AssertNotCalled(t, "SetCurrentOrder", mock.Anything, mock.Anything)
}

func TestOrderCancel_CannotCancelCompletedOrder(t *testing.T) {
	restaurantID := uuid.New()
	tableID := uuid.New()
	order := newTestOrder(restaurantID, tableID)
	order.Status = domain.OrderStatusCompleted

	orderRepo := new(MockOrderRepository)
	menuRepo := new(MockMenuRepository)
	tableRepo := new(MockTableRepository)
	uc := newTestOrderUseCase(orderRepo, menuRepo, tableRepo)

	orderRepo.On("GetByID", order.ID).Return(order, nil)

	err := uc.CancelWithReason(context.Background(), order.ID, "test", nil, false)
	assert.Error(t, err)
	assert.Contains(t, err.Error(), "cannot be canceled")

	// No table operations
	tableRepo.AssertNotCalled(t, "GetByID", mock.Anything)
	tableRepo.AssertNotCalled(t, "UpdateStatus", mock.Anything, mock.Anything)
}
