package handler

import (
	"net/http"

	"github.com/coffee-shop-erp/backend/internal/delivery/http/dto"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// Error messages for recipe handler
const (
	errMsgInvalidMenuItemID      = "INVALID_MENU_ITEM_ID"
	errMsgInvalidOptionID        = "INVALID_OPTION_ID"
	errMsgInvalidIngredientIDRec = "INVALID_INGREDIENT_ID"
	errMsgRecipeNotFound         = "RECIPE_NOT_FOUND"
	errMsgAssignRecipeFailed     = "ASSIGN_RECIPE_FAILED"
	errMsgCalculationFailed      = "CALCULATION_FAILED"

	msgInvalidMenuItemID      = "Invalid menu item ID"
	msgInvalidOptionID        = "Invalid option ID"
	msgInvalidIngredientIDRec = "Invalid ingredient ID"
)

// RecipeHandler handles recipe-related endpoints.
type RecipeHandler struct {
	baseHandler
	recipeUC *usecase.RecipeUseCase
}

// NewRecipeHandler creates a new RecipeHandler.
func NewRecipeHandler(recipeUC *usecase.RecipeUseCase, log *zap.Logger) *RecipeHandler {
	return &RecipeHandler{
		baseHandler: newBaseHandler(log),
		recipeUC:    recipeUC,
	}
}

// ============================================================================
// Menu Item Recipe Endpoints
// ============================================================================

// AssignRecipe godoc
// @Summary      Assign recipe to menu item
// @Description  Link ingredients to a menu item with required portions
// @Tags         Menu - Recipes
// @Accept       json
// @Produce      json
// @Param        id    path      string                   true   "Menu Item ID"
// @Param        body  body      dto.AssignRecipeRequest  true   "Recipe ingredients"
// @Success      200   {object}  map[string]interface{}   "Recipe assigned successfully"
// @Failure      400   {object}  map[string]interface{}   "Invalid request"
// @Failure      404   {object}  map[string]interface{}   "Menu item not found"
// @Failure      500   {object}  map[string]interface{}   "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/recipe [post]
func (h *RecipeHandler) AssignRecipe(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	var req dto.AssignRecipeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Convert request to input
	ingredients := make([]usecase.RecipeIngredientInput, len(req.Ingredients))
	for i, ing := range req.Ingredients {
		ingredientID, err := uuid.Parse(ing.IngredientID)
		if err != nil {
			respondError(c, http.StatusBadRequest, errMsgInvalidIngredientIDRec, msgInvalidIngredientIDRec)
			return
		}
		ingredients[i] = usecase.RecipeIngredientInput{
			IngredientID:     ingredientID,
			PortionsRequired: ing.PortionsRequired,
			IsOptional:       ing.IsOptional,
		}
	}

	input := &usecase.AssignRecipeInput{
		MenuItemID:   menuItemID,
		RestaurantID: restaurantID,
		Ingredients:  ingredients,
	}

	if err := h.recipeUC.AssignRecipe(c.Request.Context(), input); err != nil {
		h.log.Error("failed to assign recipe", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgAssignRecipeFailed, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Recipe assigned successfully"},
		"error": nil,
	})
}

// GetRecipe godoc
// @Summary      Get menu item recipe
// @Description  Get the recipe (ingredient list) for a menu item
// @Tags         Menu - Recipes
// @Produce      json
// @Param        id   path      string  true  "Menu Item ID"
// @Success      200  {object}  map[string]dto.RecipeResponse  "Recipe details"
// @Failure      400  {object}  map[string]interface{}         "Invalid request"
// @Failure      404  {object}  map[string]interface{}         "Recipe not found"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/recipe [get]
func (h *RecipeHandler) GetRecipe(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	recipe, err := h.recipeUC.GetRecipe(c.Request.Context(), menuItemID)
	if err != nil {
		h.log.Error("failed to get recipe", zap.Error(err))
		respondError(c, http.StatusNotFound, errMsgRecipeNotFound, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  dto.ToRecipeResponse(recipe),
		"error": nil,
	})
}

// AddRecipeIngredient godoc
// @Summary      Add ingredient to recipe
// @Description  Add a single ingredient to a menu item's recipe
// @Tags         Menu - Recipes
// @Accept       json
// @Produce      json
// @Param        id    path      string                           true  "Menu Item ID"
// @Param        body  body      dto.AddRecipeIngredientRequest   true  "Ingredient details"
// @Success      200   {object}  map[string]interface{}           "Ingredient added"
// @Failure      400   {object}  map[string]interface{}           "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/recipe/ingredients [post]
func (h *RecipeHandler) AddRecipeIngredient(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	var req dto.AddRecipeIngredientRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	ingredientID, err := uuid.Parse(req.IngredientID)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidIngredientIDRec, msgInvalidIngredientIDRec)
		return
	}

	input := &usecase.AddIngredientInput{
		MenuItemID:       menuItemID,
		RestaurantID:     restaurantID,
		IngredientID:     ingredientID,
		PortionsRequired: req.PortionsRequired,
		IsOptional:       req.IsOptional,
	}

	if err := h.recipeUC.AddIngredient(c.Request.Context(), input); err != nil {
		h.log.Error("failed to add ingredient", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Ingredient added successfully"},
		"error": nil,
	})
}

// UpdateRecipeIngredient godoc
// @Summary      Update recipe ingredient
// @Description  Update portions required for an ingredient in a recipe
// @Tags         Menu - Recipes
// @Accept       json
// @Produce      json
// @Param        id            path      string                             true  "Menu Item ID"
// @Param        ingredientId  path      string                             true  "Ingredient ID"
// @Param        body          body      dto.UpdateRecipeIngredientRequest  true  "Update data"
// @Success      200           {object}  map[string]interface{}             "Ingredient updated"
// @Failure      400           {object}  map[string]interface{}             "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/recipe/ingredients/{ingredientId} [put]
func (h *RecipeHandler) UpdateRecipeIngredient(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	ingredientID, err := uuid.Parse(c.Param("ingredientId"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidIngredientIDRec, msgInvalidIngredientIDRec)
		return
	}

	var req dto.UpdateRecipeIngredientRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	input := &usecase.UpdateRecipeIngredientInput{
		MenuItemID:       menuItemID,
		IngredientID:     ingredientID,
		PortionsRequired: req.PortionsRequired,
		IsOptional:       req.IsOptional,
	}

	if err := h.recipeUC.UpdateRecipeIngredient(c.Request.Context(), input); err != nil {
		h.log.Error("failed to update ingredient", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Ingredient updated successfully"},
		"error": nil,
	})
}

// RemoveRecipeIngredient godoc
// @Summary      Remove ingredient from recipe
// @Description  Remove an ingredient from a menu item's recipe
// @Tags         Menu - Recipes
// @Produce      json
// @Param        id            path      string                  true  "Menu Item ID"
// @Param        ingredientId  path      string                  true  "Ingredient ID"
// @Success      200           {object}  map[string]interface{}  "Ingredient removed"
// @Failure      400           {object}  map[string]interface{}  "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/recipe/ingredients/{ingredientId} [delete]
func (h *RecipeHandler) RemoveRecipeIngredient(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	ingredientID, err := uuid.Parse(c.Param("ingredientId"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidIngredientIDRec, msgInvalidIngredientIDRec)
		return
	}

	if err := h.recipeUC.RemoveIngredient(c.Request.Context(), menuItemID, ingredientID); err != nil {
		h.log.Error("failed to remove ingredient", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Ingredient removed successfully"},
		"error": nil,
	})
}

// ============================================================================
// Can Make / Availability Endpoints
// ============================================================================

// GetCanMake godoc
// @Summary      Calculate how many servings can be made
// @Description  Calculate maximum servings based on current ingredient stock
// @Tags         Menu - Recipes
// @Produce      json
// @Param        id   path      string                          true  "Menu Item ID"
// @Success      200  {object}  map[string]dto.CanMakeResponse  "Can make result"
// @Failure      400  {object}  map[string]interface{}          "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/items/{id}/can-make [get]
func (h *RecipeHandler) GetCanMake(c *gin.Context) {
	menuItemID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidMenuItemID, msgInvalidMenuItemID)
		return
	}

	result, err := h.recipeUC.CalculateCanMake(c.Request.Context(), menuItemID)
	if err != nil {
		h.log.Error("failed to calculate can make", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgCalculationFailed, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  dto.ToCanMakeResponse(result),
		"error": nil,
	})
}

// GetCanMakeAll godoc
// @Summary      Calculate can-make for all menu items
// @Description  Calculate maximum servings for all menu items in the restaurant
// @Tags         Menu - Recipes
// @Produce      json
// @Success      200  {object}  map[string]dto.BulkCanMakeResponse  "Bulk can make results"
// @Failure      400  {object}  map[string]interface{}              "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/can-make [get]
func (h *RecipeHandler) GetCanMakeAll(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	result, err := h.recipeUC.CalculateCanMakeAll(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to calculate can make all", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgCalculationFailed, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  dto.ToBulkCanMakeResponse(result),
		"error": nil,
	})
}

// UpdateAllAvailability godoc
// @Summary      Update availability for all menu items
// @Description  Recalculate and update availability based on current stock
// @Tags         Menu - Recipes
// @Produce      json
// @Success      200  {object}  map[string]dto.UpdateAvailabilityResponse  "Update result"
// @Failure      400  {object}  map[string]interface{}                     "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/availability/update [post]
func (h *RecipeHandler) UpdateAllAvailability(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	updated, err := h.recipeUC.UpdateAllAvailability(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to update availability", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": dto.UpdateAvailabilityResponse{
			ItemsUpdated: updated,
		},
		"error": nil,
	})
}

// ============================================================================
// Stock Check / Order Fulfillment Endpoints
// ============================================================================

// CheckOrderFulfillment godoc
// @Summary      Check if order can be fulfilled
// @Description  Check if all items in an order can be made with current stock
// @Tags         Orders - Stock
// @Accept       json
// @Produce      json
// @Param        body  body      dto.CheckOrderFulfillmentRequest  true  "Order items to check"
// @Success      200   {object}  map[string]dto.StockCheckResponse "Stock check result"
// @Failure      400   {object}  map[string]interface{}            "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/orders/check-stock [post]
func (h *RecipeHandler) CheckOrderFulfillment(c *gin.Context) {
	var req dto.CheckOrderFulfillmentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	items := dto.ToOrderItemChecks(req.Items)

	result, err := h.recipeUC.CheckOrderFulfillment(c.Request.Context(), items)
	if err != nil {
		h.log.Error("failed to check order fulfillment", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  dto.ToStockCheckResponse(result),
		"error": nil,
	})
}

// DeductStockForOrder godoc
// @Summary      Deduct stock for order
// @Description  Deduct ingredient portions for fulfilled order items
// @Tags         Orders - Stock
// @Accept       json
// @Produce      json
// @Param        body  body      dto.DeductStockRequest      true  "Order items"
// @Success      200   {object}  map[string]interface{}      "Stock deducted"
// @Failure      400   {object}  map[string]interface{}      "Invalid request"
// @Failure      409   {object}  map[string]interface{}      "Insufficient stock"
// @Security     BearerAuth
// @Router       /api/v1/orders/deduct-stock [post]
func (h *RecipeHandler) DeductStockForOrder(c *gin.Context) {
	var req dto.DeductStockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	items := dto.ToOrderItemChecks(req.Items)

	if err := h.recipeUC.DeductStockForOrder(c.Request.Context(), items); err != nil {
		h.log.Error("failed to deduct stock", zap.Error(err))
		respondError(c, http.StatusConflict, errMsgInsufficientStock, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Stock deducted successfully"},
		"error": nil,
	})
}

// ============================================================================
// Option Ingredient Endpoints
// ============================================================================

// AssignOptionIngredients godoc
// @Summary      Assign ingredients to option
// @Description  Define how a menu option affects ingredient requirements
// @Tags         Menu - Options
// @Accept       json
// @Produce      json
// @Param        id    path      string                              true  "Option ID"
// @Param        body  body      dto.AssignOptionIngredientsRequest  true  "Ingredient adjustments"
// @Success      200   {object}  map[string]interface{}              "Assigned successfully"
// @Failure      400   {object}  map[string]interface{}              "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/options/{id}/ingredients [post]
func (h *RecipeHandler) AssignOptionIngredients(c *gin.Context) {
	optionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidOptionID, msgInvalidOptionID)
		return
	}

	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	var req dto.AssignOptionIngredientsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	ingredients := make([]usecase.OptionIngredientInput, len(req.Ingredients))
	for i, ing := range req.Ingredients {
		ingredientID, err := uuid.Parse(ing.IngredientID)
		if err != nil {
			respondError(c, http.StatusBadRequest, errMsgInvalidIngredientIDRec, msgInvalidIngredientIDRec)
			return
		}
		ingredients[i] = usecase.OptionIngredientInput{
			IngredientID:       ingredientID,
			PortionsAdjustment: ing.PortionsAdjustment,
		}
	}

	input := &usecase.AssignOptionIngredientsInput{
		OptionID:     optionID,
		RestaurantID: restaurantID,
		Ingredients:  ingredients,
	}

	if err := h.recipeUC.AssignOptionIngredients(c.Request.Context(), input); err != nil {
		h.log.Error("failed to assign option ingredients", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  gin.H{"message": "Option ingredients assigned successfully"},
		"error": nil,
	})
}

// GetOptionIngredients godoc
// @Summary      Get option ingredients
// @Description  Get ingredient adjustments for a menu option
// @Tags         Menu - Options
// @Produce      json
// @Param        id   path      string                  true  "Option ID"
// @Success      200  {object}  map[string]interface{}  "Option ingredients"
// @Failure      400  {object}  map[string]interface{}  "Invalid request"
// @Security     BearerAuth
// @Router       /api/v1/menu/options/{id}/ingredients [get]
func (h *RecipeHandler) GetOptionIngredients(c *gin.Context) {
	optionID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidOptionID, msgInvalidOptionID)
		return
	}

	ingredients, err := h.recipeUC.GetOptionIngredients(c.Request.Context(), optionID)
	if err != nil {
		h.log.Error("failed to get option ingredients", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	// Convert to response
	response := make([]dto.OptionIngredientResponse, len(ingredients))
	for i, ing := range ingredients {
		response[i] = dto.ToOptionIngredientResponse(ing, "")
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  response,
		"error": nil,
	})
}
