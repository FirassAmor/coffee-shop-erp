// Package usecase contains the business logic implementations.
// Use cases orchestrate domain entities and repositories to fulfill business requirements.
package usecase

import (
	"archive/zip"
	"bytes"
	"context"
	stderrors "errors"
	"fmt"
	"time"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/service/qrcode"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// Stub use cases for other entities

// UserUseCase handles user business logic.
type UserUseCase struct {
	userRepo domain.UserRepository
	log      *zap.Logger
}

// NewUserUseCase creates a new UserUseCase.
func NewUserUseCase(userRepo domain.UserRepository, log *zap.Logger) *UserUseCase {
	return &UserUseCase{userRepo: userRepo, log: log}
}

// MenuUseCase handles menu business logic.
type MenuUseCase struct {
	menuRepo       domain.MenuRepository
	restaurantRepo domain.RestaurantRepository
	cacheRepo      domain.CacheRepository
	log            *zap.Logger
}

// NewMenuUseCase creates a new MenuUseCase.
func NewMenuUseCase(menuRepo domain.MenuRepository, restaurantRepo domain.RestaurantRepository, cacheRepo domain.CacheRepository, log *zap.Logger) *MenuUseCase {
	return &MenuUseCase{menuRepo: menuRepo, restaurantRepo: restaurantRepo, cacheRepo: cacheRepo, log: log}
}

// PublicMenuCategory represents a category with its items for public display.
type PublicMenuCategory struct {
	ID    string             `json:"id"`
	Name  string             `json:"name"`
	Items []*domain.MenuItem `json:"items"`
}

// GetPublicMenu retrieves the public menu for a restaurant by slug.
func (uc *MenuUseCase) GetPublicMenu(ctx context.Context, slug string) ([]*PublicMenuCategory, error) {
	// Look up restaurant by slug
	restaurant, err := uc.restaurantRepo.GetBySlug(ctx, slug)
	if err != nil {
		return nil, errors.Wrap(err, "restaurant not found")
	}

	// Get categories for this restaurant
	categories, err := uc.menuRepo.ListCategories(domain.CategoryFilter{
		RestaurantID: &restaurant.ID,
	})
	if err != nil {
		return nil, errors.Wrap(err, "failed to list categories")
	}

	// Build result with items for each category
	result := make([]*PublicMenuCategory, 0, len(categories))
	for _, cat := range categories {
		// Get items for this category (only available ones)
		available := true
		items, _, err := uc.menuRepo.ListItems(domain.MenuFilter{
			RestaurantID: &restaurant.ID,
			CategoryID:   &cat.ID,
			IsAvailable:  &available,
		})
		if err != nil {
			uc.log.Warn("failed to list items for category",
				zap.String("categoryId", cat.ID.String()),
				zap.Error(err),
			)
			continue
		}

		result = append(result, &PublicMenuCategory{
			ID:    cat.ID.String(),
			Name:  cat.Name,
			Items: items,
		})
	}

	return result, nil
}

// ============================================================================
// Category CRUD Methods
// ============================================================================

// CreateCategoryInput represents input for creating a category.
type CreateCategoryInput struct {
	RestaurantID uuid.UUID
	Name         string
	Description  string
	Image        string
	SortOrder    int
	IsActive     bool
}

// CreateCategory creates a new menu category.
func (uc *MenuUseCase) CreateCategory(_ context.Context, input *CreateCategoryInput) (*domain.MenuCategory, error) {
	category := &domain.MenuCategory{
		RestaurantID: input.RestaurantID,
		Name:         input.Name,
		SortOrder:    input.SortOrder,
		IsActive:     input.IsActive,
	}

	if input.Description != "" {
		category.Description = &input.Description
	}
	if input.Image != "" {
		category.Image = &input.Image
	}

	if err := uc.menuRepo.CreateCategory(category); err != nil {
		return nil, errors.Wrap(err, "failed to create category")
	}

	uc.log.Info("category created",
		zap.String("categoryId", category.ID.String()),
		zap.String("name", category.Name),
	)

	return category, nil
}

// ListCategories retrieves categories for a restaurant.
func (uc *MenuUseCase) ListCategories(_ context.Context, restaurantID uuid.UUID) ([]*domain.MenuCategory, error) {
	categories, err := uc.menuRepo.ListCategories(domain.CategoryFilter{
		RestaurantID: &restaurantID,
	})
	if err != nil {
		return nil, errors.Wrap(err, "failed to list categories")
	}
	return categories, nil
}

// GetCategory retrieves a category by ID.
func (uc *MenuUseCase) GetCategory(_ context.Context, id uuid.UUID) (*domain.MenuCategory, error) {
	category, err := uc.menuRepo.GetCategoryByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "category not found")
	}
	return category, nil
}

// UpdateCategoryInput represents input for updating a category.
type UpdateCategoryInput struct {
	Name        *string
	Description *string
	Image       *string
	SortOrder   *int
	IsActive    *bool
}

// UpdateCategory updates a menu category.
func (uc *MenuUseCase) UpdateCategory(_ context.Context, id uuid.UUID, input *UpdateCategoryInput) (*domain.MenuCategory, error) {
	category, err := uc.menuRepo.GetCategoryByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "category not found")
	}

	if input.Name != nil {
		category.Name = *input.Name
	}
	if input.Description != nil {
		category.Description = input.Description
	}
	if input.Image != nil {
		category.Image = input.Image
	}
	if input.SortOrder != nil {
		category.SortOrder = *input.SortOrder
	}
	if input.IsActive != nil {
		category.IsActive = *input.IsActive
	}

	if err := uc.menuRepo.UpdateCategory(category); err != nil {
		return nil, errors.Wrap(err, "failed to update category")
	}

	return category, nil
}

// DeleteCategory deletes a menu category.
func (uc *MenuUseCase) DeleteCategory(_ context.Context, id uuid.UUID) error {
	if err := uc.menuRepo.DeleteCategory(id); err != nil {
		return errors.Wrap(err, "failed to delete category")
	}
	return nil
}

// ============================================================================
// Menu Item CRUD Methods
// ============================================================================

// CreateItemInput represents input for creating a menu item.
type CreateItemInput struct {
	CategoryID  uuid.UUID
	Name        string
	Description string
	Price       int64
	Image       string
	SortOrder   int
	IsAvailable bool
	IsFeatured  bool
	PrepTime    *int
	Calories    *int
	Allergens   []string
	Tags        []string
}

// CreateItem creates a new menu item.
func (uc *MenuUseCase) CreateItem(_ context.Context, input *CreateItemInput) (*domain.MenuItem, error) {
	item := &domain.MenuItem{
		CategoryID:  input.CategoryID,
		Name:        input.Name,
		Price:       input.Price,
		SortOrder:   input.SortOrder,
		IsAvailable: input.IsAvailable,
		IsFeatured:  input.IsFeatured,
		PrepTime:    input.PrepTime,
		Calories:    input.Calories,
	}

	if input.Description != "" {
		item.Description = &input.Description
	}
	if input.Image != "" {
		item.Image = &input.Image
	}
	if len(input.Allergens) > 0 {
		item.Allergens = input.Allergens
	}
	if len(input.Tags) > 0 {
		item.Tags = input.Tags
	}

	if err := uc.menuRepo.CreateItem(item); err != nil {
		return nil, errors.Wrap(err, "failed to create item")
	}

	uc.log.Info("menu item created",
		zap.String("itemId", item.ID.String()),
		zap.String("name", item.Name),
	)

	return item, nil
}

// ListItems retrieves menu items with filters.
func (uc *MenuUseCase) ListItems(_ context.Context, filter domain.MenuFilter) ([]*domain.MenuItem, int, error) {
	items, total, err := uc.menuRepo.ListItems(filter)
	if err != nil {
		return nil, 0, errors.Wrap(err, "failed to list items")
	}
	return items, total, nil
}

// GetItem retrieves a menu item by ID.
func (uc *MenuUseCase) GetItem(_ context.Context, id uuid.UUID) (*domain.MenuItem, error) {
	item, err := uc.menuRepo.GetItemByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "item not found")
	}
	return item, nil
}

// UpdateItemInput represents input for updating a menu item.
type UpdateItemInput struct {
	CategoryID  *uuid.UUID
	Name        *string
	Description *string
	Price       *int64
	Image       *string
	SortOrder   *int
	IsAvailable *bool
	IsFeatured  *bool
	PrepTime    *int
	Calories    *int
	Allergens   []string
	Tags        []string
}

// UpdateItem updates a menu item.
func (uc *MenuUseCase) UpdateItem(_ context.Context, id uuid.UUID, input *UpdateItemInput) (*domain.MenuItem, error) {
	item, err := uc.menuRepo.GetItemByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "item not found")
	}

	if input.CategoryID != nil {
		item.CategoryID = *input.CategoryID
	}
	if input.Name != nil {
		item.Name = *input.Name
	}
	if input.Description != nil {
		item.Description = input.Description
	}
	if input.Price != nil {
		item.Price = *input.Price
	}
	if input.Image != nil {
		item.Image = input.Image
	}
	if input.SortOrder != nil {
		item.SortOrder = *input.SortOrder
	}
	if input.IsAvailable != nil {
		item.IsAvailable = *input.IsAvailable
	}
	if input.IsFeatured != nil {
		item.IsFeatured = *input.IsFeatured
	}
	if input.PrepTime != nil {
		item.PrepTime = input.PrepTime
	}
	if input.Calories != nil {
		item.Calories = input.Calories
	}
	if input.Allergens != nil {
		item.Allergens = input.Allergens
	}
	if input.Tags != nil {
		item.Tags = input.Tags
	}

	if err := uc.menuRepo.UpdateItem(item); err != nil {
		return nil, errors.Wrap(err, "failed to update item")
	}

	return item, nil
}

// DeleteItem deletes a menu item.
func (uc *MenuUseCase) DeleteItem(_ context.Context, id uuid.UUID) error {
	if err := uc.menuRepo.DeleteItem(id); err != nil {
		return errors.Wrap(err, "failed to delete item")
	}
	return nil
}

// SetItemAvailability updates the availability of a menu item.
func (uc *MenuUseCase) SetItemAvailability(_ context.Context, id uuid.UUID, available bool) error {
	if err := uc.menuRepo.SetItemAvailability(id, available); err != nil {
		return errors.Wrap(err, "failed to update availability")
	}
	return nil
}

// OrderUseCase handles order business logic.
type OrderUseCase struct {
	orderRepo    domain.OrderRepository
	menuRepo     domain.MenuRepository
	tableRepo    domain.TableRepository
	wsHub        *websocket.Hub
	log          *zap.Logger
	orderStockUC *OrderStockUseCase   // Optional: for stock integration
	notifUC      *NotificationUseCase // Optional: for notification integration
}

// NewOrderUseCase creates a new OrderUseCase.
func NewOrderUseCase(
	orderRepo domain.OrderRepository,
	menuRepo domain.MenuRepository,
	tableRepo domain.TableRepository,
	wsHub *websocket.Hub,
	log *zap.Logger,
) *OrderUseCase {
	return &OrderUseCase{
		orderRepo: orderRepo,
		menuRepo:  menuRepo,
		tableRepo: tableRepo,
		wsHub:     wsHub,
		log:       log,
	}
}

// WithStockIntegration adds stock management integration to the order use case.
// When set, orders will automatically deduct ingredient stock on creation
// and restore stock on cancellation.
func (uc *OrderUseCase) WithStockIntegration(stockUC *OrderStockUseCase) *OrderUseCase {
	uc.orderStockUC = stockUC
	return uc
}

// WithNotifications adds notification integration to the order use case.
func (uc *OrderUseCase) WithNotifications(notifUC *NotificationUseCase) *OrderUseCase {
	uc.notifUC = notifUC
	return uc
}

// GetKitchenOrders retrieves active orders for kitchen display.
func (uc *OrderUseCase) GetKitchenOrders(_ context.Context, restaurantID uuid.UUID) ([]*domain.Order, error) {
	orders, err := uc.orderRepo.GetActiveOrders(restaurantID)
	if err != nil {
		uc.log.Error("failed to get kitchen orders", zap.Error(err))
		return nil, err
	}
	return orders, nil
}

// GetActiveOrders retrieves all active orders for a restaurant.
func (uc *OrderUseCase) GetActiveOrders(_ context.Context, restaurantID uuid.UUID) ([]*domain.Order, error) {
	return uc.orderRepo.GetActiveOrders(restaurantID)
}

// GetByID retrieves an order by ID.
func (uc *OrderUseCase) GetByID(_ context.Context, id uuid.UUID) (*domain.Order, error) {
	return uc.orderRepo.GetByID(id)
}

// List retrieves orders with filters.
func (uc *OrderUseCase) List(_ context.Context, filter domain.OrderFilter) ([]*domain.Order, int, error) {
	return uc.orderRepo.List(filter)
}

// GetStats retrieves order statistics for a restaurant in a date range.
func (uc *OrderUseCase) GetStats(_ context.Context, restaurantID uuid.UUID, dateFrom, dateTo time.Time) (*domain.OrderStats, error) {
	return uc.orderRepo.GetStats(restaurantID, dateFrom, dateTo)
}

// GetPopularItems returns top-selling menu items for completed orders in a date range.
func (uc *OrderUseCase) GetPopularItems(_ context.Context, restaurantID uuid.UUID, dateFrom, dateTo time.Time, limit int) ([]domain.PopularItem, error) {
	return uc.orderRepo.GetPopularItems(restaurantID, dateFrom, dateTo, limit)
}

// UpdateStatus updates an order's status and manages table lifecycle transitions.
func (uc *OrderUseCase) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.OrderStatus) error {
	// Get the order to check for table integration
	order, err := uc.orderRepo.GetByID(id)
	if err != nil {
		return errors.Wrap(err, "failed to get order")
	}

	if err := uc.orderRepo.UpdateStatus(id, status); err != nil {
		return err
	}

	// Cascade order-level status down to items so kitchen and order screens
	// stay consistent when staff advances an order without clicking per-item.
	switch status {
	case domain.OrderStatusPreparing:
		// Promote all still-pending items to preparing.
		if err := uc.orderRepo.UpdateAllOrderItemsToStatus(
			id,
			[]domain.OrderItemStatus{domain.OrderItemStatusPending},
			domain.OrderItemStatusPreparing,
		); err != nil {
			uc.log.Warn("failed to cascade order→items (preparing)", zap.Error(err))
		}
	case domain.OrderStatusReady:
		// Promote all pending/preparing items to ready.
		if err := uc.orderRepo.UpdateAllOrderItemsToStatus(
			id,
			[]domain.OrderItemStatus{domain.OrderItemStatusPending, domain.OrderItemStatusPreparing},
			domain.OrderItemStatusReady,
		); err != nil {
			uc.log.Warn("failed to cascade order→items (ready)", zap.Error(err))
		}
	}

	// Handle table lifecycle for dine-in orders
	if order.TableID != nil && order.Type == domain.OrderTypeDineIn {
		switch status {
		case domain.OrderStatusCompleted:
			uc.handleOrderCompletedTableTransition(ctx, order)
		case domain.OrderStatusServed:
			// Order served — table stays occupied, no transition needed
			uc.log.Debug("order served, table remains occupied",
				zap.String("orderId", id.String()),
				zap.String("tableId", order.TableID.String()),
			)
		}
	}

	// Broadcast order status update
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeOrderUpdated, map[string]interface{}{
			"id":     id,
			"status": status,
		})
	}

	// Create notification for status change
	if uc.notifUC != nil {
		refType := "order"
		go func() {
			_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{ //nolint:errcheck
				RestaurantID:  order.RestaurantID,
				Type:          domain.NotificationTypeOrderStatus,
				Title:         "Order Status Updated",
				Message:       fmt.Sprintf("Order %s is now %s", order.OrderNumber, string(status)),
				Severity:      domain.NotificationSeverityInfo,
				TargetRoles:   []string{"STAFF", "MANAGER"},
				ReferenceType: &refType,
				ReferenceID:   &order.ID,
				Metadata: map[string]interface{}{
					"orderNumber": order.OrderNumber,
					"status":      status,
				},
			})
		}()
	}

	return nil
}

// handleOrderCompletedTableTransition transitions the table to cleaning when an order is completed.
func (uc *OrderUseCase) handleOrderCompletedTableTransition(_ context.Context, order *domain.Order) {
	if order.TableID == nil {
		return
	}
	tableID := *order.TableID

	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		uc.log.Warn("failed to get table for order completion",
			zap.String("orderId", order.ID.String()),
			zap.String("tableId", tableID.String()),
			zap.Error(err),
		)
		return
	}

	// Only transition if the table is currently occupied
	if !table.IsOccupied() {
		return
	}

	// End the active session
	session, _ := uc.tableRepo.GetActiveSession(tableID) //nolint:errcheck
	if session != nil {
		session.End(order.Total)
		if err := uc.tableRepo.UpdateSession(session); err != nil {
			uc.log.Warn("failed to end table session on order completion",
				zap.String("orderId", order.ID.String()),
				zap.String("sessionId", session.ID.String()),
				zap.Error(err),
			)
		}
	}

	// Clear current order reference
	if err := uc.tableRepo.SetCurrentOrder(tableID, nil); err != nil {
		uc.log.Warn("failed to clear current order on table",
			zap.String("tableId", tableID.String()),
			zap.Error(err),
		)
	}

	// Transition table to cleaning
	if table.CanTransitionTo(domain.TableStatusCleaning) {
		if err := uc.tableRepo.UpdateStatus(tableID, domain.TableStatusCleaning); err != nil {
			uc.log.Warn("failed to set table to cleaning on order completion",
				zap.String("tableId", tableID.String()),
				zap.Error(err),
			)
		} else {
			uc.log.Info("table set to cleaning after order completion",
				zap.String("orderId", order.ID.String()),
				zap.String("tableId", tableID.String()),
			)
		}
	}

	// Broadcast table status update
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), "table_updated", map[string]interface{}{
			"id":     tableID,
			"status": domain.TableStatusCleaning,
		})
	}

	// Create notification for table needing cleaning
	if uc.notifUC != nil {
		refType := "table"
		go func() {
			_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{ //nolint:errcheck
				RestaurantID:  order.RestaurantID,
				Type:          domain.NotificationTypeTableCleaning,
				Title:         "Table Needs Cleaning",
				Message:       fmt.Sprintf("Table %s needs cleaning after order %s", table.ID.String(), order.OrderNumber),
				Severity:      domain.NotificationSeverityInfo,
				TargetRoles:   []string{"STAFF"},
				ReferenceType: &refType,
				ReferenceID:   &tableID,
				Metadata: map[string]interface{}{
					"tableNumber": table.TableNumber,
					"orderNumber": order.OrderNumber,
				},
			})
		}()
	}
}

// UpdateItemStatus updates an order item's status.
func (uc *OrderUseCase) UpdateItemStatus(_ context.Context, itemID uuid.UUID, status domain.OrderItemStatus) error {
	return uc.orderRepo.UpdateItemStatus(itemID, status)
}

// UpdatePaymentStatus updates an order's payment status.
func (uc *OrderUseCase) UpdatePaymentStatus(_ context.Context, id uuid.UUID, status domain.PaymentStatus, method *domain.PaymentMethod) error {
	return uc.orderRepo.UpdatePaymentStatus(id, status, method)
}

// Cancel cancels an order.
func (uc *OrderUseCase) Cancel(ctx context.Context, id uuid.UUID) error {
	return uc.CancelWithReason(ctx, id, "", nil, true)
}

// CancelWithReason cancels an order with an optional reason, restores stock, and releases the table.
// staffOverride=true allows cancellation of any non-terminal order (for staff/owner/manager).
// staffOverride=false restricts cancellation to pending orders only (for customers).
func (uc *OrderUseCase) CancelWithReason(ctx context.Context, id uuid.UUID, reason string, performedBy *uuid.UUID, staffOverride bool) error {
	order, err := uc.orderRepo.GetByID(id)
	if err != nil {
		return err
	}

	var cancellable bool
	if staffOverride {
		cancellable = order.CanBeCancelledByStaff()
	} else {
		cancellable = order.CanBeCancelled()
	}
	if !cancellable {
		return errors.New("ORDER_CANNOT_CANCEL", "order cannot be canceled in current status")
	}

	// Update order status first
	if err := uc.orderRepo.UpdateStatus(id, domain.OrderStatusCancelled); err != nil {
		return errors.Wrap(err, "failed to update order status")
	}

	// Restore stock if stock integration is enabled
	if uc.orderStockUC != nil {
		if err := uc.orderStockUC.CancelOrderWithStockRestore(ctx, order, performedBy); err != nil {
			// Log the error but don't fail the cancellation
			uc.log.Warn("failed to restore stock for canceled order",
				zap.String("orderId", order.ID.String()),
				zap.Error(err),
			)
		}
	}

	// Release the table if this is a dine-in order with a table
	if order.TableID != nil && order.Type == domain.OrderTypeDineIn {
		uc.handleOrderCancelledTableRelease(ctx, order)
	}

	// Broadcast order canceled event
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeOrderUpdated, map[string]interface{}{
			"id":     id,
			"status": domain.OrderStatusCancelled,
			"reason": reason,
		})
	}

	// Broadcast stock updated event so frontends refresh inventory
	if uc.orderStockUC != nil && uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeStockUpdated, map[string]interface{}{
			"restaurantId": order.RestaurantID,
		})
	}

	uc.log.Info("order canceled",
		zap.String("orderId", order.ID.String()),
		zap.String("reason", reason),
	)

	return nil
}

// handleOrderCancelledTableRelease releases the table and cancels the session when an order is canceled.
func (uc *OrderUseCase) handleOrderCancelledTableRelease(_ context.Context, order *domain.Order) {
	if order.TableID == nil {
		return
	}
	tableID := *order.TableID

	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		uc.log.Warn("failed to get table for order cancellation",
			zap.String("orderId", order.ID.String()),
			zap.String("tableId", tableID.String()),
			zap.Error(err),
		)
		return
	}

	// Only release if the table's current order matches this order
	if table.CurrentOrderID != nil && *table.CurrentOrderID == order.ID {
		// Cancel the active session
		session, _ := uc.tableRepo.GetActiveSession(tableID) //nolint:errcheck
		if session != nil {
			session.Cancel()
			if err := uc.tableRepo.UpdateSession(session); err != nil {
				uc.log.Warn("failed to cancel table session on order cancellation",
					zap.String("orderId", order.ID.String()),
					zap.String("sessionId", session.ID.String()),
					zap.Error(err),
				)
			}
		}

		// Clear current order reference
		if err := uc.tableRepo.SetCurrentOrder(tableID, nil); err != nil {
			uc.log.Warn("failed to clear current order on table",
				zap.String("tableId", tableID.String()),
				zap.Error(err),
			)
		}

		// Release table back to available (no cleaning needed for canceled orders)
		if table.IsOccupied() && table.CanTransitionTo(domain.TableStatusAvailable) {
			if err := uc.tableRepo.UpdateStatus(tableID, domain.TableStatusAvailable); err != nil {
				uc.log.Warn("failed to release table on order cancellation",
					zap.String("tableId", tableID.String()),
					zap.Error(err),
				)
			} else {
				uc.log.Info("table released after order cancellation",
					zap.String("orderId", order.ID.String()),
					zap.String("tableId", tableID.String()),
				)
			}
		}

		// Broadcast table status update
		if uc.wsHub != nil {
			uc.wsHub.Broadcast(order.RestaurantID.String(), "table_updated", map[string]interface{}{
				"id":     tableID,
				"status": domain.TableStatusAvailable,
			})
		}
	}
}

// CreateOrderInput represents input for creating an order.
type CreateOrderInput struct {
	RestaurantID  uuid.UUID
	TableID       *uuid.UUID
	CustomerID    *uuid.UUID
	Type          domain.OrderType
	CustomerName  string
	CustomerPhone string
	Notes         string
	Items         []CreateOrderItemInput
}

// CreateOrderItemInput represents input for creating an order item.
type CreateOrderItemInput struct {
	MenuItemID uuid.UUID
	VariantID  *uuid.UUID
	Quantity   int
	Notes      string
	Options    []CreateOrderItemOptionInput
}

// CreateOrderItemOptionInput represents input for creating an order item option.
type CreateOrderItemOptionInput struct {
	OptionID uuid.UUID
	Quantity int
}

// Create creates a new order.
func (uc *OrderUseCase) Create(ctx context.Context, input *CreateOrderInput) (*domain.Order, error) { //nolint:gocognit,gocyclo
	// Validate items
	if len(input.Items) == 0 {
		return nil, errors.New("INVALID_ORDER", "order must have at least one item")
	}

	// Pre-check stock availability if stock integration is enabled
	if uc.orderStockUC != nil {
		stockItems := make([]OrderItemStockInput, len(input.Items))
		for i, item := range input.Items {
			optionIDs := make([]uuid.UUID, len(item.Options))
			for j, opt := range item.Options {
				optionIDs[j] = opt.OptionID
			}
			stockItems[i] = OrderItemStockInput{
				MenuItemID: item.MenuItemID,
				VariantID:  item.VariantID,
				Quantity:   item.Quantity,
				OptionIDs:  optionIDs,
			}
		}

		if err := uc.orderStockUC.CheckStockForOrderItems(ctx, stockItems); err != nil {
			var stockErr *InsufficientStockError
			if stderrors.As(err, &stockErr) {
				return nil, errors.New("INSUFFICIENT_STOCK", "insufficient stock for order").WithDetails(map[string]interface{}{
					"insufficientIngredients": stockErr.Ingredients,
				})
			}
			return nil, errors.Wrap(err, "failed to check stock")
		}
	}

	// Generate order number
	orderNumber, err := uc.orderRepo.GenerateOrderNumber(input.RestaurantID)
	if err != nil {
		return nil, errors.Wrap(err, "failed to generate order number")
	}

	// Create order
	order := &domain.Order{
		ID:            uuid.New(),
		RestaurantID:  input.RestaurantID,
		TableID:       input.TableID,
		CustomerID:    input.CustomerID,
		OrderNumber:   orderNumber,
		Type:          input.Type,
		Status:        domain.OrderStatusPending,
		PaymentStatus: domain.PaymentStatusPending,
	}

	if input.CustomerName != "" {
		order.CustomerName = &input.CustomerName
	}
	if input.CustomerPhone != "" {
		order.CustomerPhone = &input.CustomerPhone
	}
	if input.Notes != "" {
		order.Notes = &input.Notes
	}

	// Process items and calculate totals
	var subtotal int64
	for _, itemInput := range input.Items {
		// Get menu item
		menuItem, err := uc.menuRepo.GetItemByID(itemInput.MenuItemID)
		if err != nil {
			return nil, errors.Wrap(err, "menu item not found")
		}

		// Check availability
		if !menuItem.IsAvailable {
			return nil, errors.New("ITEM_UNAVAILABLE", fmt.Sprintf("item '%s' is not available", menuItem.Name))
		}

		// Calculate item price (base price + variant price diff)
		unitPrice := menuItem.Price

		// Add variant price difference if specified
		if itemInput.VariantID != nil {
			variant, err := uc.menuRepo.GetVariantByID(*itemInput.VariantID)
			if err == nil && variant != nil {
				unitPrice = menuItem.Price + variant.PriceDiff
			}
		}

		// Create order item
		orderItem := domain.OrderItem{
			ID:         uuid.New(),
			MenuItemID: itemInput.MenuItemID,
			VariantID:  itemInput.VariantID,
			Name:       menuItem.Name,
			Quantity:   itemInput.Quantity,
			UnitPrice:  unitPrice,
			TotalPrice: unitPrice * int64(itemInput.Quantity),
			Status:     domain.OrderItemStatusPending,
		}
		if itemInput.Notes != "" {
			notes := itemInput.Notes
			orderItem.Notes = &notes
		}

		// Process options
		for _, optInput := range itemInput.Options {
			option, err := uc.menuRepo.GetOptionByID(optInput.OptionID)
			if err != nil {
				continue // Skip invalid options
			}

			optionPrice := option.Price * int64(optInput.Quantity)
			orderItem.TotalPrice += optionPrice

			orderItem.Options = append(orderItem.Options, domain.OrderItemOption{
				ID:       uuid.New(),
				OptionID: optInput.OptionID,
				Name:     option.Name,
				Quantity: optInput.Quantity,
				Price:    option.Price,
			})
		}

		order.Items = append(order.Items, orderItem)
		subtotal += orderItem.TotalPrice
	}

	order.Subtotal = subtotal
	order.Tax = 0 // TODO: Calculate tax based on restaurant settings
	order.Discount = 0
	order.CalculateTotal()

	// Validate table availability for dine-in orders
	if input.TableID != nil && input.Type == domain.OrderTypeDineIn {
		table, err := uc.tableRepo.GetByID(*input.TableID)
		if err != nil {
			return nil, errors.New("TABLE_NOT_FOUND", "specified table not found")
		}
		// Table must be available, reserved, or already occupied (for additional orders)
		if table.Status != domain.TableStatusAvailable &&
			table.Status != domain.TableStatusReserved &&
			table.Status != domain.TableStatusOccupied {
			return nil, errors.New(errors.CodeTableOccupied, fmt.Sprintf("table is not available: current status is %s", table.Status))
		}
	}

	// Save order — atomic path when stock integration is enabled
	if uc.orderStockUC != nil {
		var performedBy *uuid.UUID
		if input.CustomerID != nil {
			performedBy = input.CustomerID
		}

		if err := uc.orderStockUC.CreateOrderWithStock(ctx, order, performedBy); err != nil {
			return nil, err
		}
	} else {
		if err := uc.orderRepo.Create(order); err != nil {
			return nil, errors.Wrap(err, "failed to create order")
		}
	}

	// Handle table occupation for dine-in orders
	if input.TableID != nil && input.Type == domain.OrderTypeDineIn {
		uc.handleOrderCreatedTableOccupation(ctx, order, input)
	}

	// Broadcast order created event
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(input.RestaurantID.String(), websocket.MessageTypeOrderCreated, order)
	}

	// Broadcast stock updated event so frontends refresh inventory
	if uc.orderStockUC != nil && uc.wsHub != nil {
		uc.wsHub.Broadcast(input.RestaurantID.String(), websocket.MessageTypeStockUpdated, map[string]interface{}{
			"restaurantId": input.RestaurantID,
		})
	}

	// Create notification for new order
	if uc.notifUC != nil {
		tableInfo := ""
		if order.TableID != nil {
			if t, err := uc.tableRepo.GetByID(*order.TableID); err == nil {
				tableInfo = fmt.Sprintf(" (Table %d)", t.TableNumber)
			}
		}
		refType := "order"
		go func() {
			_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{
				RestaurantID:  input.RestaurantID,
				Type:          domain.NotificationTypeOrderNew,
				Title:         "New Order",
				Message:       fmt.Sprintf("Order %s%s — %s", order.OrderNumber, tableInfo, string(order.Type)),
				Severity:      domain.NotificationSeverityInfo,
				TargetRoles:   []string{"KITCHEN", "STAFF", "MANAGER"},
				ReferenceType: &refType,
				ReferenceID:   &order.ID,
				Metadata: map[string]interface{}{
					"orderNumber": order.OrderNumber,
					"orderType":   order.Type,
					"total":       order.Total,
				},
			})
		}()
	}

	uc.log.Info("order created",
		zap.String("orderId", order.ID.String()),
		zap.String("orderNumber", order.OrderNumber),
		zap.Int64("total", order.Total),
	)

	return order, nil
}

// RequestBill marks an order's bill as requested by the customer.
func (uc *OrderUseCase) RequestBill(ctx context.Context, orderID uuid.UUID) error {
	order, err := uc.orderRepo.GetByID(orderID)
	if err != nil {
		return errors.Wrap(err, "order not found")
	}

	// Can only request bill for orders that are being worked on or ready
	validStatuses := map[domain.OrderStatus]bool{
		domain.OrderStatusPending:   true,
		domain.OrderStatusConfirmed: true,
		domain.OrderStatusPreparing: true,
		domain.OrderStatusReady:     true,
		domain.OrderStatusServed:    true,
		domain.OrderStatusCompleted: true,
	}

	if !validStatuses[order.Status] {
		return errors.New("INVALID_STATUS", fmt.Sprintf("cannot request bill for order in %s status", order.Status))
	}

	if err := uc.orderRepo.RequestBill(ctx, orderID); err != nil {
		return errors.Wrap(err, "failed to request bill")
	}

	// Broadcast bill request event
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeBillRequested, map[string]interface{}{
			"orderId":     orderID,
			"orderNumber": order.OrderNumber,
		})
	}

	// Create notification for bill request
	if uc.notifUC != nil {
		refType := "order"
		go func() {
			_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{
				RestaurantID:  order.RestaurantID,
				Type:          domain.NotificationTypeBillRequested,
				Title:         "Bill Requested",
				Message:       fmt.Sprintf("Order %s has requested the bill", order.OrderNumber),
				Severity:      domain.NotificationSeverityWarning,
				TargetRoles:   []string{"STAFF", "MANAGER"},
				ReferenceType: &refType,
				ReferenceID:   &orderID,
				Metadata: map[string]interface{}{
					"orderNumber": order.OrderNumber,
				},
			})
		}()
	}

	uc.log.Info("bill requested",
		zap.String("orderId", orderID.String()),
	)

	return nil
}

// AcknowledgeBillRequest marks a bill request as acknowledged by a staff member.
func (uc *OrderUseCase) AcknowledgeBillRequest(ctx context.Context, orderID, staffUserID uuid.UUID) error {
	if err := uc.orderRepo.AcknowledgeBillRequest(ctx, orderID, staffUserID); err != nil {
		return errors.Wrap(err, "failed to acknowledge bill request")
	}

	// Fetch order for broadcast details
	order, err := uc.orderRepo.GetByID(orderID)
	if err != nil {
		uc.log.Warn("failed to fetch order after bill acknowledgment", zap.Error(err))
	}

	// Broadcast bill acknowledged event via WebSocket
	if uc.wsHub != nil && order != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeBillAcknowledged, map[string]interface{}{
			"orderId":     orderID,
			"orderNumber": order.OrderNumber,
		})
	}

	// Create notification for bill acknowledgment
	if uc.notifUC != nil && order != nil {
		refType := "order"
		go func() {
			_, _ = uc.notifUC.Create(context.Background(), &CreateNotificationInput{
				RestaurantID:  order.RestaurantID,
				Type:          domain.NotificationTypeBillAcknowledged,
				Title:         "Bill Acknowledged",
				Message:       fmt.Sprintf("Bill for order %s has been acknowledged", order.OrderNumber),
				Severity:      domain.NotificationSeverityInfo,
				TargetRoles:   []string{"STAFF", "MANAGER"},
				ReferenceType: &refType,
				ReferenceID:   &orderID,
				Metadata: map[string]interface{}{
					"orderNumber": order.OrderNumber,
				},
			})
		}()
	}

	uc.log.Info("bill request acknowledged",
		zap.String("orderId", orderID.String()),
		zap.String("staffUserId", staffUserID.String()),
	)

	return nil
}

// BillStatusResponse represents the bill status for an order.
type BillStatusResponse struct {
	BillRequested      bool       `json:"billRequested"`
	BillAcknowledged   bool       `json:"billAcknowledged"`
	BillAcknowledgedAt *time.Time `json:"billAcknowledgedAt,omitempty"`
}

// GetBillStatus returns the bill request/acknowledgment status for an order.
func (uc *OrderUseCase) GetBillStatus(_ context.Context, orderID uuid.UUID) (*BillStatusResponse, error) {
	order, err := uc.orderRepo.GetByID(orderID)
	if err != nil {
		return nil, errors.Wrap(err, "order not found")
	}

	return &BillStatusResponse{
		BillRequested:      order.BillRequestedAt != nil,
		BillAcknowledged:   order.BillAcknowledgedAt != nil,
		BillAcknowledgedAt: order.BillAcknowledgedAt,
	}, nil
}

// GetPendingBillRequests returns all pending bill requests for a restaurant.
func (uc *OrderUseCase) GetPendingBillRequests(ctx context.Context, restaurantID uuid.UUID) ([]*domain.BillRequest, error) {
	return uc.orderRepo.GetPendingBillRequests(ctx, restaurantID)
}

// ProcessPayment processes payment for an order, completing it and triggering table lifecycle transitions.
func (uc *OrderUseCase) ProcessPayment(ctx context.Context, input *domain.PaymentInput) error {
	order, err := uc.orderRepo.GetByID(input.OrderID)
	if err != nil {
		return errors.Wrap(err, "order not found")
	}

	if order.PaidAt != nil {
		return errors.New("ORDER_ALREADY_PAID", "order has already been paid")
	}

	if !order.CanBePaidFor() {
		return errors.New("INVALID_STATUS", fmt.Sprintf("cannot process payment for order in %s status", order.Status))
	}

	if err := uc.orderRepo.ProcessPayment(ctx, input); err != nil {
		return errors.Wrap(err, "failed to process payment")
	}

	// Handle table lifecycle for dine-in orders (graceful failure)
	if order.TableID != nil && order.Type == domain.OrderTypeDineIn {
		uc.handleOrderCompletedTableTransition(ctx, order)
	}

	// Broadcast updates
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(order.RestaurantID.String(), websocket.MessageTypeOrderUpdated, map[string]interface{}{
			"id":     order.ID,
			"status": domain.OrderStatusCompleted,
		})

		if order.TableID != nil {
			uc.wsHub.Broadcast(order.RestaurantID.String(), "table_updated", map[string]interface{}{
				"id":     *order.TableID,
				"status": domain.TableStatusCleaning,
			})
		}
	}

	uc.log.Info("payment processed",
		zap.String("orderId", order.ID.String()),
		zap.String("paymentMethod", string(input.PaymentMethod)),
		zap.Int64("paymentAmount", input.PaymentAmount),
	)

	return nil
}

// GetPendingCleaningTables returns tables in cleaning status for a restaurant.
func (uc *OrderUseCase) GetPendingCleaningTables(ctx context.Context, restaurantID uuid.UUID) ([]*domain.CleaningRequest, error) {
	return uc.orderRepo.GetPendingCleaningTables(ctx, restaurantID)
}

// handleOrderCreatedTableOccupation occupies the table and creates a session when a dine-in order is created.
func (uc *OrderUseCase) handleOrderCreatedTableOccupation(_ context.Context, order *domain.Order, input *CreateOrderInput) {
	tableID := *input.TableID

	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		uc.log.Warn("failed to get table for order creation",
			zap.String("orderId", order.ID.String()),
			zap.String("tableId", tableID.String()),
			zap.Error(err),
		)
		return
	}

	// Link the order to the table
	if err := uc.tableRepo.SetCurrentOrder(tableID, &order.ID); err != nil {
		uc.log.Warn("failed to link order to table",
			zap.String("orderId", order.ID.String()),
			zap.String("tableId", tableID.String()),
			zap.Error(err),
		)
	}

	// If the table is already occupied, just update the order reference (additional order scenario)
	if table.IsOccupied() {
		uc.log.Info("table already occupied, linked additional order",
			zap.String("orderId", order.ID.String()),
			zap.String("tableId", tableID.String()),
		)
		return
	}

	// Occupy the table if it's available or reserved
	if table.CanTransitionTo(domain.TableStatusOccupied) {
		if err := uc.tableRepo.UpdateStatus(tableID, domain.TableStatusOccupied); err != nil {
			uc.log.Warn("failed to occupy table on order creation",
				zap.String("tableId", tableID.String()),
				zap.Error(err),
			)
			return
		}

		// Create a table session
		customerName := ""
		if input.CustomerName != "" {
			customerName = input.CustomerName
		}
		session := &domain.TableSession{
			TableID:      tableID,
			RestaurantID: &input.RestaurantID,
			OrderID:      &order.ID,
			PartySize:    1, // Default; can be updated later
		}
		if customerName != "" {
			session.CustomerName = &customerName
		}

		if err := uc.tableRepo.CreateSession(session); err != nil {
			uc.log.Warn("failed to create table session on order creation",
				zap.String("orderId", order.ID.String()),
				zap.String("tableId", tableID.String()),
				zap.Error(err),
			)
		} else {
			uc.log.Info("table occupied and session created for order",
				zap.String("orderId", order.ID.String()),
				zap.String("tableId", tableID.String()),
				zap.String("sessionId", session.ID.String()),
			)
		}

		// Broadcast table status update
		if uc.wsHub != nil {
			uc.wsHub.Broadcast(input.RestaurantID.String(), "table_updated", map[string]interface{}{
				"id":     tableID,
				"status": domain.TableStatusOccupied,
			})
		}
	}
}

// TableUseCase handles table business logic.
type TableUseCase struct {
	tableRepo      domain.TableRepository
	restaurantRepo domain.RestaurantRepository
	qrGenerator    *qrcode.Generator
	log            *zap.Logger
	wsHub          *websocket.Hub
	notificationUC *NotificationUseCase
}

// NewTableUseCase creates a new TableUseCase.
func NewTableUseCase(
	tableRepo domain.TableRepository,
	restaurantRepo domain.RestaurantRepository,
	qrGenerator *qrcode.Generator,
	log *zap.Logger,
) *TableUseCase {
	return &TableUseCase{
		tableRepo:      tableRepo,
		restaurantRepo: restaurantRepo,
		qrGenerator:    qrGenerator,
		log:            log,
	}
}

// WithNotifications injects WebSocket hub and notification use case for real-time waiter request alerts.
func (uc *TableUseCase) WithNotifications(wsHub *websocket.Hub, notificationUC *NotificationUseCase) {
	uc.wsHub = wsHub
	uc.notificationUC = notificationUC
}

// CreateTableInput represents the input for creating a table.
type CreateTableInput struct {
	RestaurantID uuid.UUID
	TableNumber  int
	Name         string
	Capacity     int
	Section      string
	Location     string
	Notes        string
}

// UpdateTableInput represents input for updating a table.
type UpdateTableInput struct {
	TableNumber *int
	Name        *string
	Capacity    *int
	Section     *string
	Location    *string
	Notes       *string
	IsActive    *bool
}

// OccupyTableInput represents input for occupying a table.
type OccupyTableInput struct {
	TableID      uuid.UUID
	OrderID      *uuid.UUID
	OccupiedBy   string
	CustomerName string
	PartySize    int
}

// ReleaseTableInput represents input for releasing a table.
type ReleaseTableInput struct {
	TableID       uuid.UUID
	TotalAmount   int64
	NeedsCleaning bool
}

// TableOccupancyStats holds occupancy analytics for a restaurant.
type TableOccupancyStats struct {
	TotalTables        int     `json:"total_tables"`
	OccupiedTables     int     `json:"occupied_tables"`
	AvailableTables    int     `json:"available_tables"`
	ReservedTables     int     `json:"reserved_tables"`
	CleaningTables     int     `json:"cleaning_tables"`
	OutOfServiceTables int     `json:"out_of_service_tables"`
	OccupancyRate      float64 `json:"occupancy_rate"`
	AvgSessionMinutes  float64 `json:"avg_session_minutes"`
}

// Create creates a new table.
func (uc *TableUseCase) Create(_ context.Context, input *CreateTableInput) (*domain.Table, error) {
	// Check if table number already exists in this restaurant
	exists, err := uc.tableRepo.TableNumberExists(input.RestaurantID, input.TableNumber, nil)
	if err != nil {
		return nil, errors.Wrap(err, "failed to check table number")
	}
	if exists {
		return nil, errors.Conflict("table", "tableNumber", fmt.Sprintf("%d", input.TableNumber))
	}

	// Generate QR code
	qrCode := uuid.New().String()

	table := &domain.Table{
		ID:           uuid.New(),
		RestaurantID: input.RestaurantID,
		TableNumber:  input.TableNumber,
		QRCode:       qrCode,
		Capacity:     input.Capacity,
		Status:       domain.TableStatusAvailable,
	}

	if input.Name != "" {
		table.Name = &input.Name
	}
	if input.Section != "" {
		table.Section = &input.Section
	}
	if input.Location != "" {
		table.Location = &input.Location
	}
	if input.Notes != "" {
		table.Notes = &input.Notes
	}

	table.IsActive = true

	if err := uc.tableRepo.Create(table); err != nil {
		return nil, errors.Wrap(err, "failed to create table")
	}

	uc.log.Info("table created", zap.String("tableId", table.ID.String()), zap.Int("tableNumber", table.TableNumber))

	return table, nil
}

// GetByID retrieves a table by ID.
func (uc *TableUseCase) GetByID(_ context.Context, id uuid.UUID) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get table")
	}
	return table, nil
}

// List retrieves tables based on filter.
func (uc *TableUseCase) List(_ context.Context, filter domain.TableFilter) ([]*domain.Table, error) {
	tables, err := uc.tableRepo.List(filter)
	if err != nil {
		return nil, errors.Wrap(err, "failed to list tables")
	}
	return tables, nil
}

// Update updates a table.
func (uc *TableUseCase) Update(_ context.Context, id uuid.UUID, input *UpdateTableInput) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	if input.TableNumber != nil && *input.TableNumber != table.TableNumber {
		exists, err := uc.tableRepo.TableNumberExists(table.RestaurantID, *input.TableNumber, &id)
		if err != nil {
			return nil, errors.Wrap(err, "failed to check table number")
		}
		if exists {
			return nil, errors.Conflict("table", "tableNumber", fmt.Sprintf("%d", *input.TableNumber))
		}
		table.TableNumber = *input.TableNumber
	}

	if input.Name != nil {
		table.Name = input.Name
	}
	if input.Capacity != nil {
		table.Capacity = *input.Capacity
	}
	if input.Section != nil {
		table.Section = input.Section
	}
	if input.Location != nil {
		table.Location = input.Location
	}
	if input.Notes != nil {
		table.Notes = input.Notes
	}
	if input.IsActive != nil {
		table.IsActive = *input.IsActive
	}

	if err := uc.tableRepo.Update(table); err != nil {
		return nil, errors.Wrap(err, "failed to update table")
	}

	return table, nil
}

// UpdateStatus updates the status of a table with transition validation.
func (uc *TableUseCase) UpdateStatus(_ context.Context, id uuid.UUID, status domain.TableStatus) (*domain.Table, error) {
	if !status.IsValid() {
		return nil, errors.Validation("invalid table status: " + string(status))
	}

	table, err := uc.tableRepo.GetByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	if !table.CanTransitionTo(status) {
		return nil, errors.BadRequest(fmt.Sprintf("cannot transition from %s to %s", table.Status, status))
	}

	if err := uc.tableRepo.UpdateStatus(id, status); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}

	uc.log.Info("table status updated",
		zap.String("tableId", id.String()),
		zap.String("from", string(table.Status)),
		zap.String("to", string(status)),
	)

	return uc.tableRepo.GetByID(id)
}

// Delete deletes a table.
func (uc *TableUseCase) Delete(_ context.Context, id uuid.UUID) error {
	if err := uc.tableRepo.Delete(id); err != nil {
		return errors.Wrap(err, "failed to delete table")
	}
	return nil
}

// GetByQRCode retrieves a table by QR code.
func (uc *TableUseCase) GetByQRCode(_ context.Context, qrCode string) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByQRCode(qrCode)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}
	return table, nil
}

// GenerateQRCode generates a QR code PNG for a single table.
// Returns the PNG bytes, filename, and any error.
func (uc *TableUseCase) GenerateQRCode(ctx context.Context, tableID uuid.UUID, size int) ([]byte, string, error) { //nolint:gocritic
	// Get the table
	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		return nil, "", errors.Wrap(err, "table not found")
	}

	// Get the restaurant to get the slug
	restaurant, err := uc.restaurantRepo.GetByID(ctx, table.RestaurantID)
	if err != nil {
		return nil, "", errors.Wrap(err, "restaurant not found")
	}

	// Generate the QR code using the table's QRCode field
	png, err := uc.qrGenerator.GenerateTableQRCode(table.QRCode, restaurant.Slug, table.TableNumber, size)
	if err != nil {
		return nil, "", errors.Wrap(err, "failed to generate QR code")
	}

	filename := qrcode.GenerateFilename(table.TableNumber)
	return png, filename, nil
}

// GenerateBulkQRCodes generates QR codes for all tables in a restaurant as a ZIP file.
// Returns the ZIP bytes, filename, and any error.
func (uc *TableUseCase) GenerateBulkQRCodes(ctx context.Context, restaurantID uuid.UUID, size int) ([]byte, string, error) { //nolint:gocritic
	// Get the restaurant
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return nil, "", errors.Wrap(err, "restaurant not found")
	}

	// Get all tables for this restaurant
	tables, err := uc.tableRepo.List(domain.TableFilter{RestaurantID: &restaurantID})
	if err != nil {
		return nil, "", errors.Wrap(err, "failed to list tables")
	}

	if len(tables) == 0 {
		return nil, "", errors.New("NO_TABLES", "no tables found for this restaurant")
	}

	// Create a ZIP buffer
	var buf bytes.Buffer
	zipWriter := zip.NewWriter(&buf)

	// Generate QR code for each table and add to ZIP
	for _, table := range tables {
		png, err := uc.qrGenerator.GenerateTableQRCode(table.QRCode, restaurant.Slug, table.TableNumber, size)
		if err != nil {
			uc.log.Warn("failed to generate QR code for table",
				zap.String("tableId", table.ID.String()),
				zap.Int("tableNumber", table.TableNumber),
				zap.Error(err),
			)
			continue
		}

		filename := qrcode.GenerateFilename(table.TableNumber)
		writer, err := zipWriter.Create(filename)
		if err != nil {
			uc.log.Warn("failed to create zip entry",
				zap.String("filename", filename),
				zap.Error(err),
			)
			continue
		}

		if _, err := writer.Write(png); err != nil {
			uc.log.Warn("failed to write QR code to zip",
				zap.String("filename", filename),
				zap.Error(err),
			)
			continue
		}
	}

	if err := zipWriter.Close(); err != nil {
		return nil, "", errors.Wrap(err, "failed to close ZIP archive")
	}

	zipFilename := fmt.Sprintf("%s-qr-codes.zip", restaurant.Slug)
	return buf.Bytes(), zipFilename, nil
}

// ClaimTableInput represents input for claiming a table.
type ClaimTableInput struct {
	TableID      uuid.UUID
	CustomerName string
	PartySize    int
}

// ClaimTableResult represents the result of claiming a table.
type ClaimTableResult struct {
	Table   *domain.Table        `json:"table"`
	Session *domain.TableSession `json:"session"`
}

// ClaimTable allows a customer to claim a table and start a session.
func (uc *TableUseCase) ClaimTable(_ context.Context, input *ClaimTableInput) (*ClaimTableResult, error) {
	table, err := uc.tableRepo.GetByID(input.TableID)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	// If table is already occupied, return the existing session
	if table.Status != domain.TableStatusAvailable && table.Status != domain.TableStatusReserved {
		existingSession, _ := uc.tableRepo.GetActiveSession(input.TableID)
		if existingSession != nil {
			return &ClaimTableResult{
				Table:   table,
				Session: existingSession,
			}, nil
		}
		return nil, errors.New(errors.CodeTableOccupied, "table is not available for claiming")
	}

	// Validate transition
	if !table.CanTransitionTo(domain.TableStatusOccupied) {
		return nil, errors.BadRequest(fmt.Sprintf("cannot claim table: current status is %s", table.Status))
	}

	// Create new session
	session := &domain.TableSession{
		TableID:      input.TableID,
		RestaurantID: &table.RestaurantID,
		PartySize:    input.PartySize,
	}
	if input.CustomerName != "" {
		session.CustomerName = &input.CustomerName
	}

	if err := uc.tableRepo.CreateSession(session); err != nil {
		return nil, errors.Wrap(err, "failed to create session")
	}

	// Update table status to occupied
	if err := uc.tableRepo.UpdateStatus(input.TableID, domain.TableStatusOccupied); err != nil {
		uc.log.Warn("failed to update table status after claiming", zap.Error(err))
	}

	// Refresh table data
	table, _ = uc.tableRepo.GetByID(input.TableID) //nolint:errcheck

	uc.log.Info("table claimed",
		zap.String("tableId", input.TableID.String()),
		zap.String("sessionId", session.ID.String()),
	)

	return &ClaimTableResult{
		Table:   table,
		Session: session,
	}, nil
}

// GetActiveSession retrieves the active session for a table.
func (uc *TableUseCase) GetActiveSession(_ context.Context, tableID uuid.UUID) (*domain.TableSession, error) {
	return uc.tableRepo.GetActiveSession(tableID)
}

// OccupyTable transitions a table to occupied and creates a session.
func (uc *TableUseCase) OccupyTable(_ context.Context, input *OccupyTableInput) (*ClaimTableResult, error) {
	table, err := uc.tableRepo.GetByID(input.TableID)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	// Check for existing active session
	existingSession, _ := uc.tableRepo.GetActiveSession(input.TableID) //nolint:errcheck
	if existingSession != nil {
		return nil, errors.New(errors.CodeTableOccupied, "table already has an active session")
	}

	// Validate status transition
	if !table.CanTransitionTo(domain.TableStatusOccupied) {
		return nil, errors.BadRequest(fmt.Sprintf("cannot occupy table: current status is %s", table.Status))
	}

	// Create session
	partySize := input.PartySize
	if partySize <= 0 {
		partySize = 1
	}
	session := &domain.TableSession{
		TableID:      input.TableID,
		RestaurantID: &table.RestaurantID,
		OrderID:      input.OrderID,
		PartySize:    partySize,
	}
	if input.CustomerName != "" {
		session.CustomerName = &input.CustomerName
	}

	if err := uc.tableRepo.CreateSession(session); err != nil {
		return nil, errors.Wrap(err, "failed to create session")
	}

	// Update table status and link order
	if err := uc.tableRepo.UpdateStatus(input.TableID, domain.TableStatusOccupied); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}
	if input.OrderID != nil {
		if err := uc.tableRepo.SetCurrentOrder(input.TableID, input.OrderID); err != nil {
			uc.log.Warn("failed to set current order on table", zap.Error(err))
		}
	}

	table, _ = uc.tableRepo.GetByID(input.TableID) //nolint:errcheck

	uc.log.Info("table occupied",
		zap.String("tableId", input.TableID.String()),
		zap.String("sessionId", session.ID.String()),
		zap.String("occupiedBy", input.OccupiedBy),
	)

	return &ClaimTableResult{
		Table:   table,
		Session: session,
	}, nil
}

// ReleaseTable ends the active session and transitions the table.
func (uc *TableUseCase) ReleaseTable(_ context.Context, input *ReleaseTableInput) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(input.TableID)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	if !table.IsOccupied() {
		return nil, errors.BadRequest("table is not occupied")
	}

	// End active session
	session, _ := uc.tableRepo.GetActiveSession(input.TableID) //nolint:errcheck
	if session != nil {
		session.End(input.TotalAmount)
		if err := uc.tableRepo.UpdateSession(session); err != nil {
			uc.log.Warn("failed to end session", zap.Error(err))
		}
	}

	// Clear current order
	if err := uc.tableRepo.SetCurrentOrder(input.TableID, nil); err != nil {
		uc.log.Warn("failed to clear current order", zap.Error(err))
	}

	// Transition to cleaning or available
	var newStatus domain.TableStatus
	if input.NeedsCleaning {
		newStatus = domain.TableStatusCleaning
	} else {
		newStatus = domain.TableStatusAvailable
	}

	if err := uc.tableRepo.UpdateStatus(input.TableID, newStatus); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}

	table, _ = uc.tableRepo.GetByID(input.TableID) //nolint:errcheck

	uc.log.Info("table released",
		zap.String("tableId", input.TableID.String()),
		zap.String("newStatus", string(newStatus)),
	)

	return table, nil
}

// MarkTableForCleaning transitions an occupied table to cleaning status.
func (uc *TableUseCase) MarkTableForCleaning(_ context.Context, tableID uuid.UUID) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		return nil, err
	}

	if !table.CanTransitionTo(domain.TableStatusCleaning) {
		return nil, errors.BadRequest(fmt.Sprintf("cannot mark for cleaning: current status is %s", table.Status))
	}

	// End active session if any
	session, _ := uc.tableRepo.GetActiveSession(tableID) //nolint:errcheck
	if session != nil {
		session.End(0)
		if err := uc.tableRepo.UpdateSession(session); err != nil {
			uc.log.Warn("failed to end session during cleaning transition", zap.Error(err))
		}
	}

	// Clear current order
	if err := uc.tableRepo.SetCurrentOrder(tableID, nil); err != nil {
		uc.log.Warn("failed to clear current order", zap.Error(err))
	}

	if err := uc.tableRepo.UpdateStatus(tableID, domain.TableStatusCleaning); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}

	table, _ = uc.tableRepo.GetByID(tableID) //nolint:errcheck
	return table, nil
}

// MarkTableAsClean transitions a cleaning table to available.
func (uc *TableUseCase) MarkTableAsClean(_ context.Context, tableID uuid.UUID) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		return nil, err
	}

	if !table.CanTransitionTo(domain.TableStatusAvailable) {
		return nil, errors.BadRequest(fmt.Sprintf("cannot mark as clean: current status is %s", table.Status))
	}

	if err := uc.tableRepo.UpdateStatus(tableID, domain.TableStatusAvailable); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}

	table, _ = uc.tableRepo.GetByID(tableID) //nolint:errcheck
	return table, nil
}

// ListSessions retrieves sessions based on filters.
func (uc *TableUseCase) ListSessions(_ context.Context, filter domain.SessionFilter) ([]*domain.TableSession, int, error) {
	sessions, total, err := uc.tableRepo.ListSessions(filter)
	if err != nil {
		return nil, 0, errors.Wrap(err, "failed to list sessions")
	}
	return sessions, total, nil
}

// GetSessionByID retrieves a session by ID.
func (uc *TableUseCase) GetSessionByID(_ context.Context, sessionID uuid.UUID) (*domain.TableSession, error) {
	session, err := uc.tableRepo.GetSessionByID(sessionID)
	if err != nil {
		return nil, errors.Wrap(err, "session not found")
	}
	return session, nil
}

// GetTableOccupancyStats returns occupancy analytics for a restaurant.
func (uc *TableUseCase) GetTableOccupancyStats(_ context.Context, restaurantID uuid.UUID) (*TableOccupancyStats, error) {
	tables, err := uc.tableRepo.List(domain.TableFilter{RestaurantID: &restaurantID})
	if err != nil {
		return nil, errors.Wrap(err, "failed to list tables")
	}

	stats := &TableOccupancyStats{
		TotalTables: len(tables),
	}

	for _, t := range tables {
		switch t.Status {
		case domain.TableStatusAvailable:
			stats.AvailableTables++
		case domain.TableStatusOccupied:
			stats.OccupiedTables++
		case domain.TableStatusReserved:
			stats.ReservedTables++
		case domain.TableStatusCleaning:
			stats.CleaningTables++
		case domain.TableStatusOutOfService:
			stats.OutOfServiceTables++
		}
	}

	if stats.TotalTables > 0 {
		activeTables := stats.TotalTables - stats.OutOfServiceTables
		if activeTables > 0 {
			stats.OccupancyRate = float64(stats.OccupiedTables) / float64(activeTables) * 100
		}
	}

	avgDuration, err := uc.tableRepo.GetAverageSessionDuration(restaurantID)
	if err != nil {
		uc.log.Warn("failed to get average session duration", zap.Error(err))
	} else {
		stats.AvgSessionMinutes = avgDuration
	}

	return stats, nil
}

// GetTableSessionCount returns the total session count for a table.
func (uc *TableUseCase) GetTableSessionCount(_ context.Context, tableID uuid.UUID) (int, error) {
	count, err := uc.tableRepo.GetTableSessionCount(tableID)
	if err != nil {
		return 0, errors.Wrap(err, "failed to get session count")
	}
	return count, nil
}

// RequestWaiterInput represents input for requesting a waiter.
type RequestWaiterInput struct {
	TableID uuid.UUID
	Type    domain.WaiterRequestType
	Notes   string
}

// RequestWaiter creates a waiter request for a table.
func (uc *TableUseCase) RequestWaiter(_ context.Context, input *RequestWaiterInput) (*domain.WaiterRequest, error) {
	// Get the table
	table, err := uc.tableRepo.GetByID(input.TableID)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	// Check if there's already a pending request
	existingRequest, _ := uc.tableRepo.GetPendingWaiterRequest(input.TableID)
	if existingRequest != nil {
		return existingRequest, nil // Return existing pending request
	}

	// Get active session if any
	var sessionID *uuid.UUID
	session, _ := uc.tableRepo.GetActiveSession(input.TableID)
	if session != nil {
		sessionID = &session.ID
	}

	// Create request
	request := &domain.WaiterRequest{
		TableID:      input.TableID,
		RestaurantID: table.RestaurantID,
		SessionID:    sessionID,
		Type:         input.Type,
	}
	if input.Notes != "" {
		request.Notes = &input.Notes
	}

	if err := uc.tableRepo.CreateWaiterRequest(request); err != nil {
		return nil, errors.Wrap(err, "failed to create waiter request")
	}

	uc.log.Info("waiter requested",
		zap.String("tableId", input.TableID.String()),
		zap.String("requestId", request.ID.String()),
		zap.String("type", string(input.Type)),
	)

	// Create notification and broadcast via WebSocket (use background context since this runs async)
	go uc.notifyWaiterRequested(context.Background(), table, request)

	return request, nil
}

func (uc *TableUseCase) notifyWaiterRequested(ctx context.Context, table *domain.Table, request *domain.WaiterRequest) {
	if uc.notificationUC != nil {
		refType := "waiter_request"
		_, err := uc.notificationUC.Create(ctx, &CreateNotificationInput{
			RestaurantID:  table.RestaurantID,
			Type:          domain.NotificationTypeWaiterRequested,
			Title:         fmt.Sprintf("Table %d needs assistance", table.TableNumber),
			Message:       fmt.Sprintf("Table %d requested a waiter (%s)", table.TableNumber, request.Type),
			Severity:      domain.NotificationSeverityWarning,
			TargetRoles:   []string{"OWNER", "MANAGER", "STAFF"},
			ReferenceType: &refType,
			ReferenceID:   &request.ID,
			Metadata: map[string]interface{}{
				"tableId":     table.ID.String(),
				"tableNumber": table.TableNumber,
				"requestType": string(request.Type),
				"requestId":   request.ID.String(),
			},
		})
		if err != nil {
			uc.log.Error("failed to create waiter request notification", zap.Error(err))
		}
	} else if uc.wsHub != nil {
		uc.wsHub.BroadcastToRoles(
			table.RestaurantID.String(),
			[]string{"OWNER", "MANAGER", "STAFF"},
			websocket.MessageTypeWaiterRequested,
			map[string]interface{}{
				"requestId":   request.ID.String(),
				"tableId":     table.ID.String(),
				"tableNumber": table.TableNumber,
				"requestType": string(request.Type),
			},
		)
	}
}

// GetPendingWaiterRequest returns the current pending or acknowledged waiter request for a table.
func (uc *TableUseCase) GetPendingWaiterRequest(_ context.Context, tableID uuid.UUID) (*domain.WaiterRequest, error) {
	request, err := uc.tableRepo.GetPendingWaiterRequest(tableID)
	if err != nil {
		return nil, err
	}
	return request, nil
}

// ListWaiterRequests retrieves waiter requests for a restaurant.
func (uc *TableUseCase) ListWaiterRequests(_ context.Context, filter domain.WaiterRequestFilter) ([]*domain.WaiterRequest, error) {
	requests, err := uc.tableRepo.ListWaiterRequests(filter)
	if err != nil {
		return nil, errors.Wrap(err, "failed to list waiter requests")
	}

	for _, r := range requests {
		table, err := uc.tableRepo.GetByID(r.TableID)
		if err == nil {
			r.Table = table
		}
	}

	return requests, nil
}

// AcknowledgeWaiterRequest marks a waiter request as acknowledged.
func (uc *TableUseCase) AcknowledgeWaiterRequest(_ context.Context, requestID, userID uuid.UUID) error {
	if err := uc.tableRepo.UpdateWaiterRequestStatus(requestID, domain.WaiterRequestStatusAcknowledged, &userID); err != nil {
		return errors.Wrap(err, "failed to acknowledge waiter request")
	}

	if uc.wsHub != nil {
		request, err := uc.tableRepo.GetWaiterRequest(requestID)
		if err == nil {
			uc.wsHub.Broadcast(
				request.RestaurantID.String(),
				websocket.MessageTypeWaiterAcknowledged,
				map[string]interface{}{
					"requestId":      request.ID.String(),
					"tableId":        request.TableID.String(),
					"acknowledgedBy": userID.String(),
				},
			)
		}
	}

	return nil
}

// CompleteWaiterRequest marks a waiter request as completed.
func (uc *TableUseCase) CompleteWaiterRequest(_ context.Context, requestID uuid.UUID) error {
	if err := uc.tableRepo.UpdateWaiterRequestStatus(requestID, domain.WaiterRequestStatusCompleted, nil); err != nil {
		return errors.Wrap(err, "failed to complete waiter request")
	}
	return nil
}

// CancelWaiterRequest cancels a waiter request.
func (uc *TableUseCase) CancelWaiterRequest(_ context.Context, requestID uuid.UUID) error {
	if err := uc.tableRepo.UpdateWaiterRequestStatus(requestID, domain.WaiterRequestStatusCancelled, nil); err != nil {
		return errors.Wrap(err, "failed to cancel waiter request")
	}
	return nil
}
