package dto

import (
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
)

// ============================================================================
// Recipe DTOs
// ============================================================================

// AssignRecipeRequest represents request to assign a recipe to a menu item.
type AssignRecipeRequest struct {
	Ingredients []RecipeIngredientRequest `json:"ingredients" validate:"required,min=1,dive"`
}

// RecipeIngredientRequest represents an ingredient in a recipe assignment.
type RecipeIngredientRequest struct {
	IngredientID     string `json:"ingredientId" validate:"required,uuid"`
	PortionsRequired int    `json:"portionsRequired" validate:"required,min=1"`
	IsOptional       bool   `json:"isOptional"`
}

// AddRecipeIngredientRequest represents request to add a single ingredient to a recipe.
type AddRecipeIngredientRequest struct {
	IngredientID     string `json:"ingredientId" validate:"required,uuid"`
	PortionsRequired int    `json:"portionsRequired" validate:"required,min=1"`
	IsOptional       bool   `json:"isOptional"`
}

// UpdateRecipeIngredientRequest represents request to update an ingredient in a recipe.
type UpdateRecipeIngredientRequest struct {
	PortionsRequired int  `json:"portionsRequired" validate:"required,min=1"`
	IsOptional       bool `json:"isOptional"`
}

// AssignOptionIngredientsRequest represents request to assign ingredients to an option.
type AssignOptionIngredientsRequest struct {
	Ingredients []OptionIngredientRequest `json:"ingredients" validate:"required,min=1,dive"`
}

// OptionIngredientRequest represents an ingredient adjustment for an option.
type OptionIngredientRequest struct {
	IngredientID       string `json:"ingredientId" validate:"required,uuid"`
	PortionsAdjustment int    `json:"portionsAdjustment" validate:"required,ne=0"`
}

// CheckOrderFulfillmentRequest represents request to check order fulfillment.
type CheckOrderFulfillmentRequest struct {
	Items []OrderItemCheckRequest `json:"items" validate:"required,min=1,dive"`
}

// OrderItemCheckRequest represents an order item to check.
type OrderItemCheckRequest struct {
	MenuItemID string   `json:"menuItemId" validate:"required,uuid"`
	Quantity   int      `json:"quantity" validate:"required,min=1"`
	OptionIDs  []string `json:"optionIds,omitempty" validate:"omitempty,dive,uuid"`
}

// DeductStockRequest represents request to deduct stock for an order.
type DeductStockRequest struct {
	Items []OrderItemCheckRequest `json:"items" validate:"required,min=1,dive"`
}

// ============================================================================
// Recipe Responses
// ============================================================================

// RecipeResponse represents a recipe in API responses.
type RecipeResponse struct {
	MenuItemID   string                     `json:"menuItemId"`
	MenuItemName string                     `json:"menuItemName,omitempty"`
	Ingredients  []RecipeIngredientResponse `json:"ingredients"`
}

// RecipeIngredientResponse represents an ingredient in a recipe response.
type RecipeIngredientResponse struct {
	Ingredient       *IngredientResponse `json:"ingredient"`
	PortionsRequired int                 `json:"portionsRequired"`
	IsOptional       bool                `json:"isOptional"`
}

// CanMakeResponse represents how many servings can be made.
type CanMakeResponse struct {
	MenuItemID       string                  `json:"menuItemId"`
	MenuItemName     string                  `json:"menuItemName,omitempty"`
	CanMake          int                     `json:"canMake"`
	LimitingFactor   *LimitingFactorResponse `json:"limitingFactor,omitempty"`
	RequiredPortions map[string]int          `json:"requiredPortions,omitempty"`
	IsUnlimited      bool                    `json:"isUnlimited,omitempty"`
}

// LimitingFactorResponse represents the limiting ingredient.
type LimitingFactorResponse struct {
	IngredientID   string `json:"ingredientId"`
	IngredientName string `json:"ingredientName"`
	Available      int    `json:"available"`
	RequiredPer    int    `json:"requiredPer"`
}

// BulkCanMakeResponse represents can-make results for multiple items.
type BulkCanMakeResponse struct {
	Results         map[string]CanMakeResponse `json:"results"`
	OutOfStockCount int                        `json:"outOfStockCount"`
	LowStockCount   int                        `json:"lowStockCount"`
}

// StockCheckResponse represents order fulfillment check result.
type StockCheckResponse struct {
	CanFulfill              bool                             `json:"canFulfill"`
	InsufficientIngredients []InsufficientIngredientResponse `json:"insufficientIngredients,omitempty"`
	TotalPortionsNeeded     map[string]int                   `json:"totalPortionsNeeded,omitempty"`
}

// InsufficientIngredientResponse represents an ingredient shortage.
type InsufficientIngredientResponse struct {
	IngredientID   string `json:"ingredientId"`
	IngredientName string `json:"ingredientName"`
	Required       int    `json:"required"`
	Available      int    `json:"available"`
	Shortage       int    `json:"shortage"`
}

// OptionIngredientResponse represents an option ingredient in responses.
type OptionIngredientResponse struct {
	ID                 string `json:"id"`
	OptionID           string `json:"optionId"`
	IngredientID       string `json:"ingredientId"`
	IngredientName     string `json:"ingredientName,omitempty"`
	PortionsAdjustment int    `json:"portionsAdjustment"`
}

// UpdateAvailabilityResponse represents the result of updating availability.
type UpdateAvailabilityResponse struct {
	ItemsUpdated int `json:"itemsUpdated"`
}

// ============================================================================
// Converters
// ============================================================================

// ToRecipeResponse converts domain Recipe to RecipeResponse.
func ToRecipeResponse(recipe *domain.Recipe) RecipeResponse {
	ingredients := make([]RecipeIngredientResponse, len(recipe.Ingredients))
	for i, ing := range recipe.Ingredients {
		ingredients[i] = RecipeIngredientResponse{
			Ingredient:       ToIngredientResponse(ing.Ingredient),
			PortionsRequired: ing.PortionsRequired,
			IsOptional:       ing.IsOptional,
		}
	}

	return RecipeResponse{
		MenuItemID:   recipe.MenuItemID.String(),
		MenuItemName: recipe.MenuItemName,
		Ingredients:  ingredients,
	}
}

// ToCanMakeResponse converts domain CanMakeResult to CanMakeResponse.
func ToCanMakeResponse(result *domain.CanMakeResult) CanMakeResponse {
	response := CanMakeResponse{
		MenuItemID:   result.MenuItemID.String(),
		MenuItemName: result.MenuItemName,
		CanMake:      result.CanMake,
		IsUnlimited:  result.IsUnlimited,
	}

	if result.LimitingFactor != nil {
		response.LimitingFactor = &LimitingFactorResponse{
			IngredientID:   result.LimitingFactor.IngredientID.String(),
			IngredientName: result.LimitingFactor.IngredientName,
			Available:      result.LimitingFactor.Available,
			RequiredPer:    result.LimitingFactor.RequiredPer,
		}
	}

	if len(result.RequiredPortions) > 0 {
		response.RequiredPortions = make(map[string]int)
		for id, portions := range result.RequiredPortions {
			response.RequiredPortions[id.String()] = portions
		}
	}

	return response
}

// ToBulkCanMakeResponse converts domain BulkCanMakeResult to BulkCanMakeResponse.
func ToBulkCanMakeResponse(result *domain.BulkCanMakeResult) BulkCanMakeResponse {
	results := make(map[string]CanMakeResponse)
	for id, canMake := range result.Results {
		results[id.String()] = ToCanMakeResponse(canMake)
	}

	return BulkCanMakeResponse{
		Results:         results,
		OutOfStockCount: result.OutOfStockCount,
		LowStockCount:   result.LowStockCount,
	}
}

// ToStockCheckResponse converts domain StockCheckResult to StockCheckResponse.
func ToStockCheckResponse(result *domain.StockCheckResult) StockCheckResponse {
	response := StockCheckResponse{
		CanFulfill: result.CanFulfill,
	}

	if len(result.InsufficientIngredients) > 0 {
		response.InsufficientIngredients = make([]InsufficientIngredientResponse, len(result.InsufficientIngredients))
		for i, ing := range result.InsufficientIngredients {
			response.InsufficientIngredients[i] = InsufficientIngredientResponse{
				IngredientID:   ing.IngredientID.String(),
				IngredientName: ing.IngredientName,
				Required:       ing.Required,
				Available:      ing.Available,
				Shortage:       ing.Shortage,
			}
		}
	}

	if len(result.TotalPortionsNeeded) > 0 {
		response.TotalPortionsNeeded = make(map[string]int)
		for id, portions := range result.TotalPortionsNeeded {
			response.TotalPortionsNeeded[id.String()] = portions
		}
	}

	return response
}

// ToOrderItemChecks converts OrderItemCheckRequest slice to domain OrderItemCheck slice.
func ToOrderItemChecks(items []OrderItemCheckRequest) []*domain.OrderItemCheck {
	result := make([]*domain.OrderItemCheck, len(items))
	for i, item := range items {
		optionIDs := make([]uuid.UUID, len(item.OptionIDs))
		for j, optID := range item.OptionIDs {
			optionIDs[j] = uuid.MustParse(optID)
		}

		result[i] = &domain.OrderItemCheck{
			MenuItemID: uuid.MustParse(item.MenuItemID),
			Quantity:   item.Quantity,
			OptionIDs:  optionIDs,
		}
	}
	return result
}

// ToOptionIngredientResponse converts domain OptionIngredient to OptionIngredientResponse.
func ToOptionIngredientResponse(oi *domain.OptionIngredient, ingredientName string) OptionIngredientResponse {
	return OptionIngredientResponse{
		ID:                 oi.ID.String(),
		OptionID:           oi.OptionID.String(),
		IngredientID:       oi.IngredientID.String(),
		IngredientName:     ingredientName,
		PortionsAdjustment: oi.PortionsAdjustment,
	}
}
