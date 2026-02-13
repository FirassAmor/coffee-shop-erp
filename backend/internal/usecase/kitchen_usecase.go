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
func (uc *KitchenUseCase) CreateStation(ctx context.Context, station *domain.KitchenStation) error {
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
func (uc *KitchenUseCase) GetStation(ctx context.Context, id uuid.UUID) (*domain.KitchenStation, error) {
	return uc.kitchenRepo.GetStation(id)
}

// ListStations retrieves all kitchen stations for a restaurant.
func (uc *KitchenUseCase) ListStations(ctx context.Context, restaurantID uuid.UUID) ([]*domain.KitchenStation, error) {
	return uc.kitchenRepo.ListStations(restaurantID)
}

// UpdateStation updates a kitchen station.
func (uc *KitchenUseCase) UpdateStation(ctx context.Context, station *domain.KitchenStation) error {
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
func (uc *KitchenUseCase) DeleteStation(ctx context.Context, id uuid.UUID) error {
	return uc.kitchenRepo.DeleteStation(id)
}

// --- Kitchen Order Operations ---

// GetKitchenOrders retrieves active orders for the kitchen display.
func (uc *KitchenUseCase) GetKitchenOrders(ctx context.Context, restaurantID uuid.UUID, stationID *uuid.UUID) ([]*domain.Order, error) {
	orders, err := uc.kitchenRepo.GetKitchenOrders(restaurantID, stationID)
	if err != nil {
		uc.log.Error("failed to get kitchen orders", zap.Error(err))
		return nil, err
	}
	return orders, nil
}

// StartPreparing marks an order item as "preparing" and sets started_at.
func (uc *KitchenUseCase) StartPreparing(ctx context.Context, restaurantID uuid.UUID, itemID uuid.UUID) error {
	now := time.Now()

	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusPreparing); err != nil {
		uc.log.Error("failed to start preparing item", zap.Error(err))
		return err
	}

	if err := uc.kitchenRepo.SetItemStartedAt(itemID, now); err != nil {
		uc.log.Warn("failed to set item started_at", zap.Error(err))
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusPreparing))

	return nil
}

// MarkItemReady marks an order item as "ready" and sets completed_at.
func (uc *KitchenUseCase) MarkItemReady(ctx context.Context, restaurantID uuid.UUID, itemID uuid.UUID) error {
	now := time.Now()

	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusReady); err != nil {
		uc.log.Error("failed to mark item ready", zap.Error(err))
		return err
	}

	if err := uc.kitchenRepo.SetItemCompletedAt(itemID, now); err != nil {
		uc.log.Warn("failed to set item completed_at", zap.Error(err))
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusReady))

	return nil
}

// MarkItemServed marks an order item as "served".
func (uc *KitchenUseCase) MarkItemServed(ctx context.Context, restaurantID uuid.UUID, itemID uuid.UUID) error {
	if err := uc.orderRepo.UpdateItemStatus(itemID, domain.OrderItemStatusServed); err != nil {
		uc.log.Error("failed to mark item served", zap.Error(err))
		return err
	}

	uc.broadcastItemUpdate(restaurantID, itemID, string(domain.OrderItemStatusServed))

	return nil
}

// CompleteOrder marks an order as "ready" (all items done, ready for pickup/service).
func (uc *KitchenUseCase) CompleteOrder(ctx context.Context, restaurantID uuid.UUID, orderID uuid.UUID) error {
	if err := uc.orderRepo.UpdateStatus(orderID, domain.OrderStatusReady); err != nil {
		uc.log.Error("failed to complete order", zap.Error(err))
		return err
	}

	if uc.wsHub != nil {
		uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeOrderStatusChanged, map[string]interface{}{
			"orderId": orderID.String(),
			"status":  string(domain.OrderStatusReady),
		})
	}

	return nil
}

func (uc *KitchenUseCase) broadcastItemUpdate(restaurantID uuid.UUID, itemID uuid.UUID, status string) {
	if uc.wsHub != nil {
		uc.wsHub.Broadcast(restaurantID.String(), websocket.MessageTypeItemStatusChanged, map[string]interface{}{
			"itemId": itemID.String(),
			"status": status,
		})
	}
}
