// Package handler contains HTTP handlers for the REST API.
package handler

import "go.uber.org/zap"

// Handlers groups all HTTP handlers.
type Handlers struct {
	Health     *HealthHandler
	Auth       *AuthHandler
	User       *UserHandler
	Restaurant *RestaurantHandler
	Menu       *MenuHandler
	Order      *OrderHandler
	Table      *TableHandler
	WebSocket  *WebSocketHandler

	// Inventory handlers
	Ingredient         *IngredientHandler
	Supply             *SupplyHandler
	StockMovement      *StockMovementHandler
	InventoryDashboard *InventoryDashboardHandler

	// Recipe/Menu-Inventory integration handler
	Recipe *RecipeHandler

	// Kitchen display handler
	Kitchen *KitchenHandler

	// Notification handler
	Notification *NotificationHandler

	// File upload handler
	Upload *UploadHandler

	// Analytics handler
	Analytics *AnalyticsHandler

	// Claim handler
	Claim *ClaimHandler

	// Admin handler
	Admin *AdminHandler
}

// baseHandler provides common functionality for all handlers.
type baseHandler struct {
	log *zap.Logger
}

// newBaseHandler creates a new baseHandler.
func newBaseHandler(log *zap.Logger) baseHandler {
	return baseHandler{log: log}
}
