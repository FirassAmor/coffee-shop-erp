// Package dto contains Data Transfer Objects for HTTP requests and responses.
package dto

import (
	"errors"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
)

// DTO validation errors.
var (
	ErrMustSpecifyUnitsOrPortions = errors.New("must specify units or portions")
)

// ============================================================================
// Pagination
// ============================================================================

// PaginationResponse represents pagination metadata.
type PaginationResponse struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	Total      int `json:"total"`
	TotalPages int `json:"totalPages"`
}

// ============================================================================
// Ingredient DTOs
// ============================================================================

// CreateIngredientRequest represents request to create ingredient.
type CreateIngredientRequest struct {
	Name                 string  `json:"name" validate:"required,min=2,max=200"`
	Category             string  `json:"category" validate:"required,oneof=COFFEE MILK SYRUP PASTRY PRODUCE CONDIMENT OTHER"`
	PurchaseUnit         string  `json:"purchaseUnit" validate:"required,oneof=Bag Bottle Box Gallon Kilogram Liter Case Piece"`
	PortionsPerUnit      int     `json:"portionsPerUnit" validate:"required,min=1"`
	CurrentPortions      int     `json:"currentPortions" validate:"min=0"`
	MinimumAlertPortions int     `json:"minimumAlertPortions" validate:"min=0"`
	CostPerUnit          float64 `json:"costPerUnit" validate:"min=0"`
}

// UpdateIngredientRequest represents request to update ingredient.
type UpdateIngredientRequest struct {
	Name                 *string  `json:"name,omitempty" validate:"omitempty,min=2,max=200"`
	Category             *string  `json:"category,omitempty" validate:"omitempty,oneof=COFFEE MILK SYRUP PASTRY PRODUCE CONDIMENT OTHER"`
	PurchaseUnit         *string  `json:"purchaseUnit,omitempty" validate:"omitempty,oneof=Bag Bottle Box Gallon Kilogram Liter Case Piece"`
	PortionsPerUnit      *int     `json:"portionsPerUnit,omitempty" validate:"omitempty,min=1"`
	MinimumAlertPortions *int     `json:"minimumAlertPortions,omitempty" validate:"omitempty,min=0"`
	CostPerUnit          *float64 `json:"costPerUnit,omitempty" validate:"omitempty,min=0"`
	IsActive             *bool    `json:"isActive,omitempty"`
}

// AddStockRequest represents request to add stock.
type AddStockRequest struct {
	Units    int     `json:"units" validate:"min=0"`
	Portions int     `json:"portions" validate:"min=0"`
	Reason   string  `json:"reason" validate:"required,oneof=PURCHASE DONATION CORRECTION INITIAL STOCKTAKE"`
	Notes    string  `json:"notes,omitempty" validate:"max=500"`
	Cost     float64 `json:"cost,omitempty" validate:"min=0"`
}

// Validate checks if at least units or portions is provided.
func (r *AddStockRequest) Validate() error {
	if r.Units == 0 && r.Portions == 0 {
		return ErrMustSpecifyUnitsOrPortions
	}
	return nil
}

// ReduceStockRequest represents request to reduce stock.
type ReduceStockRequest struct {
	Units    *int   `json:"units,omitempty" validate:"omitempty,min=1"`
	Portions int    `json:"portions" validate:"required,min=1"`
	Reason   string `json:"reason" validate:"required,oneof=WASTE DAMAGED THEFT CORRECTION ORDER"`
	Notes    string `json:"notes,omitempty" validate:"max=500"`
}

// IngredientResponse represents ingredient data in response.
type IngredientResponse struct {
	ID                   string  `json:"id"`
	RestaurantID         string  `json:"restaurantId"`
	Name                 string  `json:"name"`
	Category             string  `json:"category"`
	PurchaseUnit         string  `json:"purchaseUnit"`
	PortionsPerUnit      int     `json:"portionsPerUnit"`
	CurrentPortions      int     `json:"currentPortions"`
	CurrentUnits         int     `json:"currentUnits"`
	RemainingPortions    int     `json:"remainingPortions"`
	MinimumAlertPortions int     `json:"minimumAlertPortions"`
	CostPerUnit          float64 `json:"costPerUnit"`
	StockStatus          string  `json:"stockStatus"` // IN_STOCK, LOW_STOCK, OUT_OF_STOCK
	IsActive             bool    `json:"isActive"`
	CreatedAt            string  `json:"createdAt"`
	UpdatedAt            string  `json:"updatedAt"`
}

// ToIngredientResponse converts domain.Ingredient to IngredientResponse.
func ToIngredientResponse(i *domain.Ingredient) *IngredientResponse {
	stockStatus := "IN_STOCK"
	if i.IsOutOfStock() {
		stockStatus = "OUT_OF_STOCK"
	} else if i.IsLowStock() {
		stockStatus = "LOW_STOCK"
	}

	return &IngredientResponse{
		ID:                   i.ID.String(),
		RestaurantID:         i.RestaurantID.String(),
		Name:                 i.Name,
		Category:             string(i.Category),
		PurchaseUnit:         string(i.PurchaseUnit),
		PortionsPerUnit:      i.PortionsPerUnit,
		CurrentPortions:      i.CurrentPortions,
		CurrentUnits:         i.GetUnits(),
		RemainingPortions:    i.GetRemainingPortions(),
		MinimumAlertPortions: i.MinimumAlertPortions,
		CostPerUnit:          i.CostPerUnit,
		StockStatus:          stockStatus,
		IsActive:             i.IsActive,
		CreatedAt:            i.CreatedAt.Format(time.RFC3339),
		UpdatedAt:            i.UpdatedAt.Format(time.RFC3339),
	}
}

// ToIngredientResponses converts a slice of ingredients.
func ToIngredientResponses(ingredients []*domain.Ingredient) []*IngredientResponse {
	responses := make([]*IngredientResponse, len(ingredients))
	for i, ing := range ingredients {
		responses[i] = ToIngredientResponse(ing)
	}
	return responses
}

// IngredientListResponse represents paginated ingredient list.
type IngredientListResponse struct {
	Ingredients []*IngredientResponse `json:"ingredients"`
	Pagination  *PaginationResponse   `json:"pagination,omitempty"`
}

// ============================================================================
// Ingredient Alerts
// ============================================================================

// IngredientAlertItem represents a single ingredient alert.
type IngredientAlertItem struct {
	ID              string   `json:"id"`
	Name            string   `json:"name"`
	Category        string   `json:"category"`
	CurrentPortions int      `json:"currentPortions"`
	MinimumPortions int      `json:"minimumPortions"`
	CurrentUnits    int      `json:"currentUnits"`
	PurchaseUnit    string   `json:"purchaseUnit"`
	AffectedItems   []string `json:"affectedItems,omitempty"` // menu item names
}

// StockAlertResponse represents stock alerts grouped by severity.
type StockAlertResponse struct {
	Critical []*IngredientAlertItem `json:"critical"` // out of stock
	Low      []*IngredientAlertItem `json:"low"`      // below threshold
	Summary  struct {
		TotalCritical int `json:"totalCritical"`
		TotalLow      int `json:"totalLow"`
	} `json:"summary"`
}

// ============================================================================
// Supply DTOs
// ============================================================================

// CreateSupplyRequest represents request to create supply.
type CreateSupplyRequest struct {
	Name              string  `json:"name" validate:"required,min=2,max=200"`
	Category          string  `json:"category" validate:"required,oneof=CUPS LIDS NAPKINS STRAWS BAGS UTENSILS CLEANING OTHER"`
	Unit              string  `json:"unit" validate:"required,min=1,max=50"`
	ItemsPerUnit      *int    `json:"itemsPerUnit,omitempty" validate:"omitempty,min=1"`
	CurrentBoxes      int     `json:"currentBoxes" validate:"min=0"`
	MinimumAlertBoxes int     `json:"minimumAlertBoxes" validate:"min=0"`
	CostPerUnit       float64 `json:"costPerUnit" validate:"min=0"`
}

// UpdateSupplyRequest represents request to update supply.
type UpdateSupplyRequest struct {
	Name              *string  `json:"name,omitempty" validate:"omitempty,min=2,max=200"`
	Category          *string  `json:"category,omitempty" validate:"omitempty,oneof=CUPS LIDS NAPKINS STRAWS BAGS UTENSILS CLEANING OTHER"`
	Unit              *string  `json:"unit,omitempty" validate:"omitempty,min=1,max=50"`
	ItemsPerUnit      *int     `json:"itemsPerUnit,omitempty" validate:"omitempty,min=1"`
	MinimumAlertBoxes *int     `json:"minimumAlertBoxes,omitempty" validate:"omitempty,min=0"`
	CostPerUnit       *float64 `json:"costPerUnit,omitempty" validate:"omitempty,min=0"`
	IsActive          *bool    `json:"isActive,omitempty"`
}

// AddBoxesRequest represents request to add boxes.
type AddBoxesRequest struct {
	Boxes  int     `json:"boxes" validate:"required,min=1"`
	Reason string  `json:"reason" validate:"required,oneof=PURCHASE DONATION CORRECTION INITIAL STOCKTAKE"`
	Notes  string  `json:"notes,omitempty" validate:"max=500"`
	Cost   float64 `json:"cost,omitempty" validate:"min=0"`
}

// UseBoxRequest represents request to use/reduce boxes.
type UseBoxRequest struct {
	Boxes  int    `json:"boxes" validate:"required,min=1"`
	Reason string `json:"reason" validate:"required,oneof=WASTE DAMAGED THEFT CORRECTION"`
	Notes  string `json:"notes,omitempty" validate:"max=500"`
}

// SupplyResponse represents supply data in response.
type SupplyResponse struct {
	ID                string  `json:"id"`
	RestaurantID      string  `json:"restaurantId"`
	Name              string  `json:"name"`
	Category          string  `json:"category"`
	Unit              string  `json:"unit"`
	ItemsPerUnit      *int    `json:"itemsPerUnit,omitempty"`
	CurrentBoxes      int     `json:"currentBoxes"`
	MinimumAlertBoxes int     `json:"minimumAlertBoxes"`
	CostPerUnit       float64 `json:"costPerUnit"`
	StockStatus       string  `json:"stockStatus"` // IN_STOCK, LOW_STOCK, OUT_OF_STOCK
	IsActive          bool    `json:"isActive"`
	CreatedAt         string  `json:"createdAt"`
	UpdatedAt         string  `json:"updatedAt"`
}

// ToSupplyResponse converts domain.Supply to SupplyResponse.
func ToSupplyResponse(s *domain.Supply) *SupplyResponse {
	stockStatus := "IN_STOCK"
	if s.IsOutOfStock() {
		stockStatus = "OUT_OF_STOCK"
	} else if s.IsLowStock() {
		stockStatus = "LOW_STOCK"
	}

	return &SupplyResponse{
		ID:                s.ID.String(),
		RestaurantID:      s.RestaurantID.String(),
		Name:              s.Name,
		Category:          string(s.Category),
		Unit:              s.Unit,
		ItemsPerUnit:      s.ItemsPerUnit,
		CurrentBoxes:      s.CurrentBoxes,
		MinimumAlertBoxes: s.MinimumAlertBoxes,
		CostPerUnit:       s.CostPerUnit,
		StockStatus:       stockStatus,
		IsActive:          s.IsActive,
		CreatedAt:         s.CreatedAt.Format(time.RFC3339),
		UpdatedAt:         s.UpdatedAt.Format(time.RFC3339),
	}
}

// ToSupplyResponses converts a slice of supplies.
func ToSupplyResponses(supplies []*domain.Supply) []*SupplyResponse {
	responses := make([]*SupplyResponse, len(supplies))
	for i, sup := range supplies {
		responses[i] = ToSupplyResponse(sup)
	}
	return responses
}

// SupplyListResponse represents paginated supply list.
type SupplyListResponse struct {
	Supplies   []*SupplyResponse   `json:"supplies"`
	Pagination *PaginationResponse `json:"pagination,omitempty"`
}

// ============================================================================
// Stock Movement DTOs
// ============================================================================

// StockMovementResponse represents a stock movement in response.
type StockMovementResponse struct {
	ID               string   `json:"id"`
	RestaurantID     string   `json:"restaurantId"`
	ItemType         string   `json:"itemType"`
	ItemID           string   `json:"itemId"`
	ItemName         string   `json:"itemName,omitempty"`
	MovementType     string   `json:"movementType"`
	QuantityUnits    *int     `json:"quantityUnits,omitempty"`
	QuantityPortions *int     `json:"quantityPortions,omitempty"`
	QuantityBoxes    *int     `json:"quantityBoxes,omitempty"`
	Reason           string   `json:"reason"`
	ReferenceType    *string  `json:"referenceType,omitempty"`
	ReferenceID      *string  `json:"referenceId,omitempty"`
	Notes            string   `json:"notes"`
	Cost             *float64 `json:"cost,omitempty"`
	PerformedBy      *string  `json:"performedBy,omitempty"`
	CreatedAt        string   `json:"createdAt"`
}

// ToStockMovementResponse converts domain.StockMovement to StockMovementResponse.
func ToStockMovementResponse(m *domain.StockMovement) *StockMovementResponse {
	resp := &StockMovementResponse{
		ID:               m.ID.String(),
		RestaurantID:     m.RestaurantID.String(),
		ItemType:         string(m.ItemType),
		ItemID:           m.ItemID.String(),
		ItemName:         m.ItemName,
		MovementType:     string(m.MovementType),
		QuantityUnits:    m.QuantityUnits,
		QuantityPortions: m.QuantityPortions,
		QuantityBoxes:    m.QuantityBoxes,
		Reason:           string(m.Reason),
		ReferenceType:    m.ReferenceType,
		Notes:            m.Notes,
		Cost:             m.Cost,
		CreatedAt:        m.CreatedAt.Format(time.RFC3339),
	}

	if m.ReferenceID != nil {
		refID := m.ReferenceID.String()
		resp.ReferenceID = &refID
	}
	if m.PerformedBy != nil {
		perfBy := m.PerformedBy.String()
		resp.PerformedBy = &perfBy
	}

	return resp
}

// ToStockMovementResponses converts a slice of movements.
func ToStockMovementResponses(movements []*domain.StockMovement) []*StockMovementResponse {
	responses := make([]*StockMovementResponse, len(movements))
	for i, m := range movements {
		responses[i] = ToStockMovementResponse(m)
	}
	return responses
}

// StockMovementListResponse represents paginated movement list.
type StockMovementListResponse struct {
	Movements  []*StockMovementResponse `json:"movements"`
	Pagination *PaginationResponse      `json:"pagination,omitempty"`
}

// ============================================================================
// Dashboard DTOs
// ============================================================================

// IngredientUsage represents ingredient usage statistics.
type IngredientUsage struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	PortionsUsed int    `json:"portionsUsed"`
	Period       string `json:"period"` // "Last 7 days"
}

// InventoryDashboardResponse represents dashboard summary.
type InventoryDashboardResponse struct {
	Summary struct {
		TotalIngredients  int `json:"totalIngredients"`
		TotalSupplies     int `json:"totalSupplies"`
		ActiveIngredients int `json:"activeIngredients"`
		ActiveSupplies    int `json:"activeSupplies"`
		LowStockCount     int `json:"lowStockCount"`
		OutOfStockCount   int `json:"outOfStockCount"`
	} `json:"summary"`
	Alerts             *StockAlertResponse      `json:"alerts,omitempty"`
	RecentIngredients  []*IngredientResponse    `json:"recentIngredients,omitempty"`
	RecentSupplies     []*SupplyResponse        `json:"recentSupplies,omitempty"`
	RecentMovements    []*StockMovementResponse `json:"recentMovements,omitempty"`
	TopUsedIngredients []*IngredientUsage       `json:"topUsedIngredients,omitempty"`
}
