package usecase

import (
	"context"
	"time"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// KitchenUseCase handles kitchen display business logic.
type KitchenUseCase struct {
	kitchenRepo domain.KitchenRepository
	orderRepo   domain.OrderRepository
	wsHub       *websocket.Hub
	log         *zap.Logger
}

// NewKitchenUseCase creates a new KitchenUseCase.
func NewKitchenUseCase(
	kitchenRepo domain.KitchenRepository,
	orderRepo domain.OrderRepository,
	wsHub *websocket.Hub,
	log *zap.Logger,
) *KitchenUseCase {
	return &KitchenUseCase{
		kitchenRepo: kitchenRepo,
		orderRepo:   orderRepo,
		wsHub:       wsHub,
		log:         log,
	}
}

// --- Station CRUD ---

// CreateStation creates a new kitchen station.
func (uc *KitchenUseCase) CreateStation(_ context.Context, station *domain.KitchenStation) error {
	if err := uc.kitchenRepo.CreateStation(station); err != nil {
		uc.log.Error("failed to create kitchen station", zap.Error(err))
		return err
	}

	// Set categories if provided
	if len(station.CategoryIDs) > 0 {
		if err := uc.kitchenRepo.SetStationCategories(station.ID, station.CategoryIDs); err != nil {
			uc.log.Error("failed to set station categories", zap.Error(err))
			return err
		}
	}

	return nil
}

// GetStation retrieves a kitchen station by ID.
func (uc *KitchenUseCase) GetStation(_ context.Context, id uuid.UUID) (*domain.KitchenStation, error) {
	return uc.kitchenRepo.GetStation(id)
}

// ListStations retrieves all kitchen stations for a restaurant.
func (uc *KitchenUseCase) ListStations(_ context.Context, restaurantID uuid.UUID) ([]*domain.KitchenStation, error) {
	return uc.kitchenRepo.ListStations(restaurantID)
}

// UpdateStation updates a kitchen station.
func (uc *KitchenUseCase) UpdateStation(_ context.Context, station *domain.KitchenStation) error {
	if err := uc.kitchenRepo.UpdateStation(station); err != nil {
		uc.log.Error("failed to update kitchen station", zap.Error(err))
		return err
	}

	if station.CategoryIDs != nil {
		if err := uc.kitchenRepo.SetStationCategories(station.ID, station.CategoryIDs); err != nil {
			uc.log.Error("failed to set station categories", zap.Error(err))
			return err
		}
	}

	return nil
}

// DeleteStation deletes a kitchen station.
func (uc *KitchenUseCase) DeleteStation(_ context.Context, id uuid.UUID) error {
	return uc.kitchenRepo.DeleteStation(id)
}

// --- Kitchen Order Operations ---

// GetKitchenOrders retrieves active orders for the kitchen display.
// Any orders still in "pending" state are auto-confirmed so customers can no
// longer cancel them (kitchen has acknowledged receipt).
func (uc *KitchenUseCase) GetKitchenOrders(_ context.Context, restaurantID uuid.UUID, stationID *uuid.UUID) ([]*domain.Order, error) {
	orders, err := uc.kitchenRepo.GetKitchenOrders(restaurantID, stationID)
	if err != nil {
		uc.log.Error("failed to get kitchen orders", zap.Error(err))
		return nil, err
	}

	// Auto-confirm any pending orders that have just become visible to the kitchen.
	var pendingIDs []uuid.UUID
	for _, o := range orders {
		if o.Status == domain.OrderStatusPending {
			pendingIDs = append(pendingIDs, o.ID)
		}
	}
	if len(pendingIDs) > 0 {
		if err := uc.orderRepo.ConfirmOrders(pendingIDs); err != nil {
			uc.log.Warn("failed to auto-confirm pending orders", zap.Error(err))
		} else {
			// Update in-memory status so the response reflects the confirmed state.
			for _, o := range orders {
				if o.Status == domain.OrderStatusPending {
					o.Status = domain.OrderStatusConfirmed
				}
			}
		}
	}

	return orders, nil
}

// StartPreparing marks an order item as "preparing" and sets started_at.
func (uc *KitchenUseCase) StartPreparing(_ context.Context, restaurantID, itemID uuid.UUID) error {
	now := time.Now()

	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusPreparing); err != nil {
		uc.log.Error("failed to start preparing item", zap.Error(err))
		return err
	}

	if err := uc.kitchenRepo.SetItemStartedAt(itemID, now); err != nil {
		uc.log.Warn("failed to set item started_at", zap.Error(err))
	}

	// Promote the parent order to "preparing" so both the Orders page and kitchen
	// immediately reflect the status change without waiting for the next poll.
	promotedOrderID, err := uc.orderRepo.PromoteOrderToPreparing(itemID)
	if err != nil {
		uc.log.Warn("failed to promote order to preparing", zap.Error(err))
	} else if promotedOrderID != nil {
		if uc.wsHub != nil {
			uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeOrderStatusChanged, map[string]interface{}{
				"orderId": promotedOrderID.String(),
				"status":  string(domain.OrderStatusPreparing),
			})
		}
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusPreparing))

	return nil
}

// MarkItemReady marks an order item as "ready" and sets completed_at.
// When this is the last non-canceled item to become ready, the parent order
// is automatically promoted to OrderStatusReady and a WS broadcast is sent.
func (uc *KitchenUseCase) MarkItemReady(_ context.Context, restaurantID, itemID uuid.UUID) error {
	now := time.Now()

	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusReady); err != nil {
		uc.log.Error("failed to mark item ready", zap.Error(err))
		return err
	}

	if err := uc.kitchenRepo.SetItemCompletedAt(itemID, now); err != nil {
		uc.log.Warn("failed to set item completed_at", zap.Error(err))
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusReady))

	// Auto-promote the parent order to READY when all items are done.
	promotedOrderID, err := uc.orderRepo.PromoteOrderToReadyIfAllItemsDone(itemID)
	if err != nil {
		uc.log.Warn("failed to check/promote order to ready", zap.Error(err))
	} else if promotedOrderID != nil {
		if uc.wsHub != nil {
			uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeOrderStatusChanged, map[string]interface{}{
				"orderId": promotedOrderID.String(),
				"status":  string(domain.OrderStatusReady),
			})
		}
	}

	return nil
}

// MarkItemServed marks an order item as "served".
// When this is the last non-canceled item to become served, the parent order
// is automatically promoted to OrderStatusServed and a WS broadcast is sent.
func (uc *KitchenUseCase) MarkItemServed(_ context.Context, restaurantID, itemID uuid.UUID) error {
	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusServed); err != nil {
		uc.log.Error("failed to mark item served", zap.Error(err))
		return err
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusServed))

	// Auto-promote the parent order to SERVED when all items are served.
	promotedOrderID, err := uc.orderRepo.PromoteOrderToServedIfAllItemsServed(itemID)
	if err != nil {
		uc.log.Warn("failed to check/promote order to served", zap.Error(err))
	} else if promotedOrderID != nil {
		if uc.wsHub != nil {
			uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeOrderStatusChanged, map[string]interface{}{
				"orderId": promotedOrderID.String(),
				"status":  string(domain.OrderStatusServed),
			})
		}
	}

	return nil
}

// CompleteOrder marks an order as "completed" (all items done, picked up/served).
func (uc *KitchenUseCase) CompleteOrder(_ context.Context, restaurantID, orderID uuid.UUID) error {
	// Cascade any active items (pending/preparing/ready) to served so the
	// Orders page shows them correctly without a manual intermediate step.
	activeStatuses := []domain.OrderItemStatus{
		domain.OrderItemStatusPending,
		domain.OrderItemStatusPreparing,
		domain.OrderItemStatusReady,
	}
	if err := uc.orderRepo.UpdateAllOrderItemsToStatus(orderID, activeStatuses, domain.OrderItemStatusServed); err != nil {
		uc.log.Warn("failed to cascade items to served on complete", zap.Error(err))
		// Non-fatal: continue to mark the order itself as completed.
	}

	if err := uc.orderRepo.UpdateStatus(orderID, domain.OrderStatusCompleted); err != nil {
		uc.log.Error("failed to complete order", zap.Error(err))
		return err
	}

	if uc.wsHub != nil {
		uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeOrderStatusChanged, map[string]interface{}{
			"orderId": orderID.String(),
			"status":  string(domain.OrderStatusCompleted),
		})
	}

	return nil
}

func (uc *KitchenUseCase) broadcastItemUpdate(restaurantID, itemID uuid.UUID, status string) {
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeItemStatusChanged, map[string]interface{}{
			"itemId": itemID.String(),
			"status": status,
		})
	}
}
