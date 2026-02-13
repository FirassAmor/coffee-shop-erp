package handler

import (
	"net/http"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// KitchenHandler handles kitchen display endpoints.
type KitchenHandler struct {
	baseHandler
	useCase *usecase.KitchenUseCase
}

// NewKitchenHandler creates a new KitchenHandler.
func NewKitchenHandler(useCase *usecase.KitchenUseCase, log *zap.Logger) *KitchenHandler {
	return &KitchenHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

// --- DTO types ---

// KitchenStationResponse represents a kitchen station in API responses.
type KitchenStationResponse struct {
	ID           string   `json:"id"`
	RestaurantID string   `json:"restaurantId"`
	Name         string   `json:"name"`
	DisplayOrder int      `json:"displayOrder"`
	Color        string   `json:"color"`
	IsActive     bool     `json:"isActive"`
	CategoryIDs  []string `json:"categoryIds"`
	CreatedAt    string   `json:"createdAt"`
	UpdatedAt    string   `json:"updatedAt"`
}

// CreateStationRequest is the request body for creating a station.
type CreateStationRequest struct {
	Name         string   `json:"name" binding:"required"`
	DisplayOrder int      `json:"displayOrder"`
	Color        string   `json:"color"`
	IsActive     *bool    `json:"isActive"`
	CategoryIDs  []string `json:"categoryIds"`
}

// UpdateStationRequest is the request body for updating a station.
type UpdateStationRequest struct {
	Name         *string  `json:"name"`
	DisplayOrder *int     `json:"displayOrder"`
	Color        *string  `json:"color"`
	IsActive     *bool    `json:"isActive"`
	CategoryIDs  []string `json:"categoryIds"`
}

func (h *KitchenHandler) toStationResponse(station *domain.KitchenStation) KitchenStationResponse {
	catIDs := make([]string, 0, len(station.CategoryIDs))
	for _, id := range station.CategoryIDs {
		catIDs = append(catIDs, id.String())
	}

	return KitchenStationResponse{
		ID:           station.ID.String(),
		RestaurantID: station.RestaurantID.String(),
		Name:         station.Name,
		DisplayOrder: station.DisplayOrder,
		Color:        station.Color,
		IsActive:     station.IsActive,
		CategoryIDs:  catIDs,
		CreatedAt:    station.CreatedAt.Format(time.RFC3339),
		UpdatedAt:    station.UpdatedAt.Format(time.RFC3339),
	}
}

// --- Station endpoints ---

// ListStations retrieves all stations for a restaurant.
// GET /api/v1/kitchen/stations
func (h *KitchenHandler) ListStations(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	stations, err := h.useCase.ListStations(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to list kitchen stations", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list stations"})
		return
	}

	response := make([]KitchenStationResponse, 0, len(stations))
	for _, s := range stations {
		response = append(response, h.toStationResponse(s))
	}

	c.JSON(http.StatusOK, gin.H{"stations": response})
}

// CreateStation creates a new kitchen station.
// POST /api/v1/kitchen/stations
func (h *KitchenHandler) CreateStation(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	var req CreateStationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	color := "#3B82F6"
	if req.Color != "" {
		color = req.Color
	}

	// Parse category IDs
	var catIDs []uuid.UUID
	for _, idStr := range req.CategoryIDs {
		id, err := uuid.Parse(idStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid category ID: " + idStr})
			return
		}
		catIDs = append(catIDs, id)
	}

	station := &domain.KitchenStation{
		RestaurantID: restaurantID,
		Name:         req.Name,
		DisplayOrder: req.DisplayOrder,
		Color:        color,
		IsActive:     isActive,
		CategoryIDs:  catIDs,
	}

	if err := h.useCase.CreateStation(c.Request.Context(), station); err != nil {
		h.log.Error("failed to create kitchen station", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create station"})
		return
	}

	c.JSON(http.StatusCreated, h.toStationResponse(station))
}

// UpdateStation updates a kitchen station.
// PUT /api/v1/kitchen/stations/:id
func (h *KitchenHandler) UpdateStation(c *gin.Context) {
	stationID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid station ID"})
		return
	}

	var req UpdateStationRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Get existing station
	station, err := h.useCase.GetStation(c.Request.Context(), stationID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "station not found"})
		return
	}

	// Apply updates
	if req.Name != nil {
		station.Name = *req.Name
	}
	if req.DisplayOrder != nil {
		station.DisplayOrder = *req.DisplayOrder
	}
	if req.Color != nil {
		station.Color = *req.Color
	}
	if req.IsActive != nil {
		station.IsActive = *req.IsActive
	}

	// Parse category IDs if provided
	if req.CategoryIDs != nil {
		var catIDs []uuid.UUID
		for _, idStr := range req.CategoryIDs {
			id, err := uuid.Parse(idStr)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "invalid category ID: " + idStr})
				return
			}
			catIDs = append(catIDs, id)
		}
		station.CategoryIDs = catIDs
	}

	if err := h.useCase.UpdateStation(c.Request.Context(), station); err != nil {
		h.log.Error("failed to update kitchen station", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update station"})
		return
	}

	c.JSON(http.StatusOK, h.toStationResponse(station))
}

// DeleteStation deletes a kitchen station.
// DELETE /api/v1/kitchen/stations/:id
func (h *KitchenHandler) DeleteStation(c *gin.Context) {
	stationID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid station ID"})
		return
	}

	if err := h.useCase.DeleteStation(c.Request.Context(), stationID); err != nil {
		h.log.Error("failed to delete kitchen station", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete station"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "station deleted"})
}

// --- Kitchen order endpoints ---

// GetKitchenOrders retrieves active orders for the kitchen display.
// GET /api/v1/kitchen/orders
func (h *KitchenHandler) GetKitchenOrders(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	// Optional station filter
	var stationID *uuid.UUID
	if stationIDStr := c.Query("station_id"); stationIDStr != "" {
		id, err := uuid.Parse(stationIDStr)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid station_id"})
			return
		}
		stationID = &id
	}

	orders, err := h.useCase.GetKitchenOrders(c.Request.Context(), restaurantID, stationID)
	if err != nil {
		h.log.Error("failed to get kitchen orders", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get kitchen orders"})
		return
	}

	var response []OrderResponse
	for _, order := range orders {
		response = append(response, toOrderResponse(order))
	}

	c.JSON(http.StatusOK, gin.H{"orders": response})
}

// StartPreparing marks an order item as "preparing".
// POST /api/v1/kitchen/orders/:id/items/:itemId/start
func (h *KitchenHandler) StartPreparing(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	itemID, err := uuid.Parse(c.Param("itemId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid item ID"})
		return
	}

	if err := h.useCase.StartPreparing(c.Request.Context(), restaurantID, itemID); err != nil {
		h.log.Error("failed to start preparing item", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to start preparing"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "item preparation started"})
}

// MarkItemReady marks an order item as "ready".
// POST /api/v1/kitchen/orders/:id/items/:itemId/ready
func (h *KitchenHandler) MarkItemReady(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	itemID, err := uuid.Parse(c.Param("itemId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid item ID"})
		return
	}

	if err := h.useCase.MarkItemReady(c.Request.Context(), restaurantID, itemID); err != nil {
		h.log.Error("failed to mark item ready", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark item ready"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "item marked as ready"})
}

// MarkItemServed marks an order item as "served".
// POST /api/v1/kitchen/orders/:id/items/:itemId/served
func (h *KitchenHandler) MarkItemServed(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	itemID, err := uuid.Parse(c.Param("itemId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid item ID"})
		return
	}

	if err := h.useCase.MarkItemServed(c.Request.Context(), restaurantID, itemID); err != nil {
		h.log.Error("failed to mark item served", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to mark item served"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "item marked as served"})
}

// CompleteOrder marks an entire order as ready for pickup/delivery.
// POST /api/v1/kitchen/orders/:id/complete
func (h *KitchenHandler) CompleteOrder(c *gin.Context) {
	restaurantID, ok := h.getRestaurantID(c)
	if !ok {
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order ID"})
		return
	}

	if err := h.useCase.CompleteOrder(c.Request.Context(), restaurantID, orderID); err != nil {
		h.log.Error("failed to complete order", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to complete order"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "order completed"})
}

// --- Helpers ---

func (h *KitchenHandler) getRestaurantID(c *gin.Context) (uuid.UUID, bool) {
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	if restaurantIDStr == "" {
		user, ok := middleware.GetUserFromContext(c)
		if ok && user.RestaurantID != nil {
			return *user.RestaurantID, true
		}
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return uuid.UUID{}, false
	}

	id, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return uuid.UUID{}, false
	}

	return id, true
}

// toOrderResponse converts a domain Order to an OrderResponse DTO.
// This is a package-level function reusing the existing OrderResponse type.
func toOrderResponse(order *domain.Order) OrderResponse {
	resp := OrderResponse{
		ID:            order.ID.String(),
		RestaurantID:  order.RestaurantID.String(),
		OrderNumber:   order.OrderNumber,
		Type:          string(order.Type),
		Status:        string(order.Status),
		PaymentStatus: string(order.PaymentStatus),
		Subtotal:      order.Subtotal,
		Tax:           order.Tax,
		Discount:      order.Discount,
		Total:         order.Total,
		Notes:         order.Notes,
		CustomerName:  order.CustomerName,
		CustomerPhone: order.CustomerPhone,
		Items:         make([]OrderItemResponse, 0, len(order.Items)),
		CreatedAt:     order.CreatedAt.Format(time.RFC3339),
		UpdatedAt:     order.UpdatedAt.Format(time.RFC3339),
	}

	if order.TableID != nil {
		tableID := order.TableID.String()
		resp.TableID = &tableID
	}

	if order.CustomerID != nil {
		customerID := order.CustomerID.String()
		resp.CustomerID = &customerID
	}

	if order.PaymentMethod != nil {
		method := string(*order.PaymentMethod)
		resp.PaymentMethod = &method
	}

	if order.CompletedAt != nil {
		completed := order.CompletedAt.Format(time.RFC3339)
		resp.CompletedAt = &completed
	}

	for _, item := range order.Items {
		itemResp := OrderItemResponse{
			ID:           item.ID.String(),
			OrderID:      item.OrderID.String(),
			MenuItemID:   item.MenuItemID.String(),
			MenuItemName: item.Name,
			Quantity:     item.Quantity,
			UnitPrice:    item.UnitPrice,
			TotalPrice:   item.TotalPrice,
			Notes:        item.Notes,
			Status:       string(item.Status),
			Options:      make([]OrderItemOptionResponse, 0, len(item.Options)),
		}

		if item.VariantID != nil {
			variantID := item.VariantID.String()
			itemResp.VariantID = &variantID
		}

		for _, opt := range item.Options {
			itemResp.Options = append(itemResp.Options, OrderItemOptionResponse{
				ID:       opt.ID.String(),
				OptionID: opt.OptionID.String(),
				Name:     opt.Name,
				Quantity: opt.Quantity,
				Price:    opt.Price,
			})
		}

		resp.Items = append(resp.Items, itemResp)
	}

	return resp
}
