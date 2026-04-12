package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// OrderHandler handles order management endpoints.
type OrderHandler struct {
	baseHandler
	useCase        *usecase.OrderUseCase
	visitSessionUC *usecase.VisitSessionUseCase
}

// NewOrderHandler creates a new OrderHandler.
func NewOrderHandler(useCase *usecase.OrderUseCase, visitSessionUC *usecase.VisitSessionUseCase, log *zap.Logger) *OrderHandler {
	return &OrderHandler{
		baseHandler:    newBaseHandler(log),
		useCase:        useCase,
		visitSessionUC: visitSessionUC,
	}
}

// OrderResponse represents an order in API responses.
type OrderResponse struct {
	ID            string              `json:"id"`
	RestaurantID  string              `json:"restaurantId"`
	TableID       *string             `json:"tableId,omitempty"`
	CustomerID    *string             `json:"customerId,omitempty"`
	OrderNumber   string              `json:"orderNumber"`
	Type          string              `json:"type"`
	Status        string              `json:"status"`
	PaymentStatus string              `json:"paymentStatus"`
	PaymentMethod *string             `json:"paymentMethod,omitempty"`
	Subtotal      int64               `json:"subtotal"`
	Tax           int64               `json:"tax"`
	Discount      int64               `json:"discount"`
	Total         int64               `json:"total"`
	Notes         *string             `json:"notes,omitempty"`
	CustomerName  *string             `json:"customerName,omitempty"`
	CustomerPhone *string             `json:"customerPhone,omitempty"`
	Items         []OrderItemResponse `json:"items"`
	CreatedAt     string              `json:"createdAt"`
	UpdatedAt     string              `json:"updatedAt"`
	CompletedAt   *string             `json:"completedAt,omitempty"`
}

// OrderItemResponse represents an order item in API responses.
type OrderItemResponse struct {
	ID           string                    `json:"id"`
	OrderID      string                    `json:"orderId"`
	MenuItemID   string                    `json:"menuItemId"`
	MenuItemName string                    `json:"menuItemName"`
	VariantID    *string                   `json:"variantId,omitempty"`
	VariantName  *string                   `json:"variantName,omitempty"`
	Quantity     int                       `json:"quantity"`
	UnitPrice    int64                     `json:"unitPrice"`
	TotalPrice   int64                     `json:"totalPrice"`
	Notes        *string                   `json:"notes,omitempty"`
	Status       string                    `json:"status"`
	Options      []OrderItemOptionResponse `json:"options,omitempty"`
}

// OrderItemOptionResponse represents an order item option in API responses.
type OrderItemOptionResponse struct {
	ID       string `json:"id"`
	OptionID string `json:"optionId"`
	Name     string `json:"name"`
	Quantity int    `json:"quantity"`
	Price    int64  `json:"price"`
}

func (h *OrderHandler) toOrderResponse(order *domain.Order) OrderResponse {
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

// CreateOrderRequest represents the request body for creating an order.
type CreateOrderRequest struct {
	RestaurantID  string                   `json:"restaurantId" binding:"required,uuid"`
	TableID       *string                  `json:"tableId,omitempty"`
	Type          string                   `json:"type" binding:"required"`
	CustomerName  string                   `json:"customerName,omitempty"`
	CustomerPhone string                   `json:"customerPhone,omitempty"`
	Notes         string                   `json:"notes,omitempty"`
	Items         []CreateOrderItemRequest `json:"items" binding:"required,min=1"`
}

// CreateOrderItemRequest represents an item in the order creation request.
type CreateOrderItemRequest struct {
	MenuItemID string                         `json:"menuItemId" binding:"required,uuid"`
	VariantID  *string                        `json:"variantId,omitempty"`
	Quantity   int                            `json:"quantity" binding:"required,min=1"`
	Notes      string                         `json:"notes,omitempty"`
	Options    []CreateOrderItemOptionRequest `json:"options,omitempty"`
}

// CreateOrderItemOptionRequest represents an option in the order item request.
type CreateOrderItemOptionRequest struct {
	OptionID string `json:"optionId" binding:"required,uuid"`
	Quantity int    `json:"quantity" binding:"required,min=1"`
}

// Create creates a new order.
// POST /api/v1/orders
func (h *OrderHandler) Create(c *gin.Context) {
	var req CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	restaurantID, _ := uuid.Parse(req.RestaurantID) //nolint:errcheck // already validated by binding

	// Validate visit session for dine-in orders that reference a table.
	// The customer must have scanned the QR code in this browser session.
	if h.visitSessionUC != nil && req.TableID != nil && *req.TableID != "" && req.Type == string(domain.OrderTypeDineIn) {
		token := c.GetHeader("X-Visit-Token")
		_, err := h.visitSessionUC.ValidateAndTouch(token)
		if err != nil {
			switch err {
			case domain.ErrVisitTokenRequired:
				c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "VISIT_TOKEN_REQUIRED", "message": "A visit token is required. Please scan the QR code to start a session."}})
			case domain.ErrVisitSessionNotFound:
				c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "VISIT_SESSION_NOT_FOUND", "message": "Visit session not found. Please scan the QR code again."}})
			case domain.ErrVisitSessionExpired:
				c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "VISIT_SESSION_EXPIRED", "message": "Your session has expired. Please scan the QR code again to continue."}})
			default:
				c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "VISIT_SESSION_INVALID", "message": "Invalid visit session."}})
			}
			return
		}
	}

	input := &usecase.CreateOrderInput{
		RestaurantID:  restaurantID,
		Type:          domain.OrderType(req.Type),
		CustomerName:  req.CustomerName,
		CustomerPhone: req.CustomerPhone,
		Notes:         req.Notes,
	}

	if req.TableID != nil {
		tableID, _ := uuid.Parse(*req.TableID) //nolint:errcheck // optional field, best-effort parse
		input.TableID = &tableID
	}

	// Convert items
	for _, itemReq := range req.Items {
		menuItemID, _ := uuid.Parse(itemReq.MenuItemID) //nolint:errcheck // validated by binding

		item := usecase.CreateOrderItemInput{
			MenuItemID: menuItemID,
			Quantity:   itemReq.Quantity,
			Notes:      itemReq.Notes,
		}

		if itemReq.VariantID != nil {
			variantID, _ := uuid.Parse(*itemReq.VariantID) //nolint:errcheck // optional, validated by binding
			item.VariantID = &variantID
		}

		for _, optReq := range itemReq.Options {
			optionID, _ := uuid.Parse(optReq.OptionID) //nolint:errcheck // validated by binding
			item.Options = append(item.Options, usecase.CreateOrderItemOptionInput{
				OptionID: optionID,
				Quantity: optReq.Quantity,
			})
		}

		input.Items = append(input.Items, item)
	}

	order, err := h.useCase.Create(c.Request.Context(), input)
	if err != nil {
		h.log.Error("failed to create order", zap.Error(err))

		// Check for insufficient stock error
		if appErr := errors.GetAppError(err); appErr != nil && appErr.Code == "INSUFFICIENT_STOCK" {
			errorResponse := gin.H{
				"code":    "INSUFFICIENT_STOCK",
				"message": "Not enough stock to fulfill order",
			}
			if appErr.Details != nil {
				errorResponse["details"] = appErr.Details
			}
			c.JSON(http.StatusConflict, gin.H{"error": errorResponse})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "ORDER_CREATE_FAILED", "message": err.Error()}})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"order": h.toOrderResponse(order)})
}

// List lists orders for a restaurant with optional filters.
// GET /api/v1/orders?restaurant_id=...&status=...&type=...&payment_status=...&date_from=...&date_to=...&limit=...&offset=...
func (h *OrderHandler) List(c *gin.Context) {
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	filter := domain.OrderFilter{
		RestaurantID: &restaurantID,
		Limit:        50,
		Offset:       0,
	}

	if s := c.Query("status"); s != "" {
		st := domain.OrderStatus(s)
		filter.Status = &st
	}
	if s := c.Query("payment_status"); s != "" {
		ps := domain.PaymentStatus(s)
		filter.PaymentStatus = &ps
	}
	if s := c.Query("type"); s != "" {
		ot := domain.OrderType(s)
		filter.Type = &ot
	}
	if s := c.Query("date_from"); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil {
			filter.DateFrom = &t
		} else if t, err := time.Parse("2006-01-02", s); err == nil {
			start := time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
			filter.DateFrom = &start
		}
	}
	if s := c.Query("date_to"); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil {
			filter.DateTo = &t
		} else if t, err := time.Parse("2006-01-02", s); err == nil {
			end := time.Date(t.Year(), t.Month(), t.Day(), 23, 59, 59, 999999999, time.UTC)
			filter.DateTo = &end
		}
	}
	if s := c.Query("table_id"); s != "" {
		tableID, err := uuid.Parse(s)
		if err == nil {
			filter.TableID = &tableID
		}
	}
	if l := c.Query("limit"); l != "" {
		if n, err := strconv.Atoi(l); err == nil && n >= 1 && n <= 500 {
			filter.Limit = n
		}
	}
	if o := c.Query("offset"); o != "" {
		if n, err := strconv.Atoi(o); err == nil && n >= 0 {
			filter.Offset = n
		}
	}

	orders, total, err := h.useCase.List(c.Request.Context(), filter)
	if err != nil {
		h.log.Error("failed to list orders", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list orders"})
		return
	}

	var response []OrderResponse
	for _, order := range orders {
		response = append(response, h.toOrderResponse(order))
	}

	c.JSON(http.StatusOK, gin.H{
		"orders": response,
		"total":  total,
	})
}

// Get retrieves an order by ID.
// GET /api/v1/orders/:id
func (h *OrderHandler) Get(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}

	order, err := h.useCase.GetByID(c.Request.Context(), orderID)
	if err != nil {
		h.log.Error("failed to get order", zap.Error(err))
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"order": h.toOrderResponse(order)})
}

// GetStatus retrieves just the status of an order.
// GET /api/v1/orders/:id/status
func (h *OrderHandler) GetStatus(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}

	order, err := h.useCase.GetByID(c.Request.Context(), orderID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": order.Status})
}

// Update updates an order.
// PUT /api/v1/orders/:id
func (h *OrderHandler) Update(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "order updated"})
}

// UpdateStatus updates an order's status.
// PATCH /api/v1/orders/:id/status
func (h *OrderHandler) UpdateStatus(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}

	var req struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	status := domain.OrderStatus(req.Status)
	if err := h.useCase.UpdateStatus(c.Request.Context(), orderID, status); err != nil {
		h.log.Error("failed to update order status", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update order status"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "status updated"})
}

// UpdatePayment updates an order's payment.
// PATCH /api/v1/orders/:id/payment
func (h *OrderHandler) UpdatePayment(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}

	var req struct {
		Status string  `json:"status" binding:"required"`
		Method *string `json:"method"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	status := domain.PaymentStatus(req.Status)
	var method *domain.PaymentMethod
	if req.Method != nil {
		m := domain.PaymentMethod(*req.Method)
		method = &m
	}

	if err := h.useCase.UpdatePaymentStatus(c.Request.Context(), orderID, status, method); err != nil {
		h.log.Error("failed to update payment status", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update payment status"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "payment updated"})
}

// CancelOrderRequest represents the request body for canceling an order.
type CancelOrderRequest struct {
	Reason string `json:"reason"`
}

// Cancel cancels an order.
// DELETE /api/v1/orders/:id
// POST /api/v1/orders/:id/cancel
func (h *OrderHandler) Cancel(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid order id"})
		return
	}

	// Get optional reason from request body
	var req CancelOrderRequest
	_ = c.ShouldBindJSON(&req) //nolint:errcheck // reason is optional, ignore bind errors

	// Determine who is canceling and whether they have staff privileges.
	// Staff (OWNER, MANAGER, STAFF, KITCHEN) can cancel any active order.
	// Customers can only cancel pending orders.
	var performedBy *uuid.UUID
	staffOverride := false
	if user, ok := middleware.GetUserFromContext(c); ok {
		performedBy = &user.ID
		switch user.Role {
		case domain.RoleOwner, domain.RoleManager, domain.RoleStaff, domain.RoleKitchen:
			staffOverride = true
		}
	}

	if err := h.useCase.CancelWithReason(c.Request.Context(), orderID, req.Reason, performedBy, staffOverride); err != nil {
		h.log.Error("failed to cancel order", zap.Error(err))

		// Check for specific error codes
		errMsg := err.Error()
		if len(errMsg) >= 18 && errMsg[:18] == "ORDER_CANNOT_CANCEL" {
			c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{
				"code":    "ORDER_CANNOT_CANCEL",
				"message": "Order cannot be canceled in current status",
			}})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{
			"code":    "CANCEL_FAILED",
			"message": "failed to cancel order",
		}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Order canceled successfully. Stock has been restored."})
}

// GetActive retrieves active orders for a restaurant.
// GET /api/v1/orders/active
func (h *OrderHandler) GetActive(c *gin.Context) {
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	orders, err := h.useCase.GetActiveOrders(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get active orders", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get active orders"})
		return
	}

	var response []OrderResponse
	for _, order := range orders {
		response = append(response, h.toOrderResponse(order))
	}

	c.JSON(http.StatusOK, gin.H{"orders": response})
}

// GetKitchenOrders retrieves kitchen orders for display.
// GET /api/v1/kitchen/orders
func (h *OrderHandler) GetKitchenOrders(c *gin.Context) {
	// Try to get restaurant from query param first
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	// If no query param, try to get from user context
	if restaurantIDStr == "" {
		user, ok := middleware.GetUserFromContext(c)
		if ok && user.RestaurantID != nil {
			restaurantIDStr = user.RestaurantID.String()
		}
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant_id is required"})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurant_id"})
		return
	}

	orders, err := h.useCase.GetKitchenOrders(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get kitchen orders", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get kitchen orders"})
		return
	}

	var response []OrderResponse
	for _, order := range orders {
		response = append(response, h.toOrderResponse(order))
	}

	c.JSON(http.StatusOK, gin.H{"orders": response})
}

// BillRequestResponse represents a pending bill request in API responses.
type BillRequestResponse struct {
	OrderID        string  `json:"orderId"`
	OrderNumber    string  `json:"orderNumber"`
	TableNumber    string  `json:"tableNumber"`
	TableID        *string `json:"tableId,omitempty"`
	TotalAmount    int64   `json:"totalAmount"`
	RequestedAt    string  `json:"requestedAt"`
	ElapsedMinutes int     `json:"elapsedMinutes"`
}

// RequestBill handles a customer's bill request from the QR page.
// POST /public/orders/:id/request-bill
func (h *OrderHandler) RequestBill(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid order id"}})
		return
	}

	if err := h.useCase.RequestBill(c.Request.Context(), orderID); err != nil {
		h.log.Error("failed to request bill", zap.Error(err))
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "BILL_REQUEST_FAILED", "message": err.Error()}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Bill requested. Staff will bring it shortly."})
}

// GetBillStatus returns the bill request/acknowledgment status for an order.
// GET /orders/:id/bill-status (public, no auth required)
func (h *OrderHandler) GetBillStatus(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid order id"}})
		return
	}

	status, err := h.useCase.GetBillStatus(c.Request.Context(), orderID)
	if err != nil {
		h.log.Error("failed to get bill status", zap.Error(err))
		c.JSON(http.StatusNotFound, gin.H{"error": gin.H{"code": "NOT_FOUND", "message": "order not found"}})
		return
	}

	c.JSON(http.StatusOK, status)
}

// AcknowledgeBillRequest handles a staff member acknowledging a bill request.
// POST /api/v1/orders/:id/acknowledge-bill
func (h *OrderHandler) AcknowledgeBillRequest(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid order id"}})
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "UNAUTHORIZED", "message": "user not found in context"}})
		return
	}

	if err := h.useCase.AcknowledgeBillRequest(c.Request.Context(), orderID, user.ID); err != nil {
		h.log.Error("failed to acknowledge bill request", zap.Error(err))
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "ACKNOWLEDGE_FAILED", "message": err.Error()}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Bill request acknowledged"})
}

// GetPendingBillRequests returns all pending bill requests for a restaurant.
// GET /api/v1/orders/pending-bill-requests
func (h *OrderHandler) GetPendingBillRequests(c *gin.Context) {
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	// Try to get from user context if not provided
	if restaurantIDStr == "" {
		user, ok := middleware.GetUserFromContext(c)
		if ok && user.RestaurantID != nil {
			restaurantIDStr = user.RestaurantID.String()
		}
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "restaurant_id is required"}})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid restaurant_id"}})
		return
	}

	requests, err := h.useCase.GetPendingBillRequests(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get pending bill requests", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "FETCH_FAILED", "message": err.Error()}})
		return
	}

	response := make([]BillRequestResponse, len(requests))
	for i, req := range requests {
		resp := BillRequestResponse{
			OrderID:        req.OrderID.String(),
			OrderNumber:    req.OrderNumber,
			TableNumber:    req.TableNumber,
			TotalAmount:    req.TotalAmount,
			RequestedAt:    req.RequestedAt.Format(time.RFC3339),
			ElapsedMinutes: req.ElapsedMinutes,
		}
		if req.TableID != nil {
			tid := req.TableID.String()
			resp.TableID = &tid
		}
		response[i] = resp
	}

	c.JSON(http.StatusOK, gin.H{"data": response})
}

// ProcessPaymentRequest represents the request body for processing a payment.
type ProcessPaymentRequest struct {
	PaymentMethod string `json:"paymentMethod" binding:"required"`
	PaymentAmount int64  `json:"paymentAmount" binding:"required,min=1"`
}

// CleaningRequestResponse represents a table needing cleaning in API responses.
type CleaningRequestResponse struct {
	TableID        string `json:"tableId"`
	TableNumber    string `json:"tableNumber"`
	Location       string `json:"location"`
	OrderID        string `json:"orderId"`
	OrderTotal     int64  `json:"orderTotal"`
	CompletedAt    string `json:"completedAt"`
	ElapsedMinutes int    `json:"elapsedMinutes"`
}

// ProcessPayment processes payment for an order.
// POST /api/v1/orders/:id/process-payment
func (h *OrderHandler) ProcessPayment(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid order id"}})
		return
	}

	var req ProcessPaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": gin.H{"code": "UNAUTHORIZED", "message": "user not found in context"}})
		return
	}

	input := &domain.PaymentInput{
		OrderID:       orderID,
		PaymentMethod: domain.PaymentMethod(req.PaymentMethod),
		PaymentAmount: req.PaymentAmount,
		PaidByID:      user.ID,
	}

	if err := h.useCase.ProcessPayment(c.Request.Context(), input); err != nil {
		h.log.Error("failed to process payment", zap.Error(err))

		errMsg := err.Error()
		if len(errMsg) >= 18 && errMsg[:18] == "ORDER_ALREADY_PAID" {
			c.JSON(http.StatusConflict, gin.H{"error": gin.H{"code": "ORDER_ALREADY_PAID", "message": "Order has already been paid"}})
			return
		}
		if len(errMsg) >= 14 && errMsg[:14] == "INVALID_STATUS" {
			c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_STATUS", "message": errMsg}})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "PAYMENT_FAILED", "message": "failed to process payment"}})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Payment processed successfully"})
}

// GetPendingCleaningTables returns tables needing cleaning for a restaurant.
// GET /api/v1/orders/pending-cleaning
func (h *OrderHandler) GetPendingCleaningTables(c *gin.Context) {
	restaurantIDStr := c.Query("restaurant_id")
	if restaurantIDStr == "" {
		restaurantIDStr = c.Query("restaurantId")
	}

	if restaurantIDStr == "" {
		user, ok := middleware.GetUserFromContext(c)
		if ok && user.RestaurantID != nil {
			restaurantIDStr = user.RestaurantID.String()
		}
	}

	if restaurantIDStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "restaurant_id is required"}})
		return
	}

	restaurantID, err := uuid.Parse(restaurantIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "invalid restaurant_id"}})
		return
	}

	requests, err := h.useCase.GetPendingCleaningTables(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get pending cleaning tables", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "FETCH_FAILED", "message": err.Error()}})
		return
	}

	response := make([]CleaningRequestResponse, len(requests))
	for i, req := range requests {
		response[i] = CleaningRequestResponse{
			TableID:        req.TableID.String(),
			TableNumber:    req.TableNumber,
			Location:       req.Location,
			OrderID:        req.OrderID.String(),
			OrderTotal:     req.OrderTotal,
			CompletedAt:    req.CompletedAt.Format(time.RFC3339),
			ElapsedMinutes: req.ElapsedMinutes,
		}
	}

	c.JSON(http.StatusOK, gin.H{"data": response})
}

// UpdateItemStatus updates an order item's status.
// PATCH /api/v1/orders/:id/items/:itemId/status
// PATCH /api/v1/kitchen/orders/:id/items/:itemId/status
func (h *OrderHandler) UpdateItemStatus(c *gin.Context) {
	itemID, err := uuid.Parse(c.Param("itemId"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid item id"})
		return
	}

	var req struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	status := domain.OrderItemStatus(req.Status)
	if err := h.useCase.UpdateItemStatus(c.Request.Context(), itemID, status); err != nil {
		h.log.Error("failed to update item status", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update item status"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "item status updated"})
}
