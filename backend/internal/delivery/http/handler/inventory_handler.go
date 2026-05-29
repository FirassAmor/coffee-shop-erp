package handler

import (
	"fmt"
	"net/http"
	"strconv"

	"github.com/coffee-shop-erp/backend/internal/delivery/http/dto"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// Error messages constants
const (
	errMsgInvalidRestaurant = "INVALID_RESTAURANT"
	errMsgInvalidID         = "INVALID_ID"
	errMsgNotFound          = "NOT_FOUND"
	errMsgValidation        = "VALIDATION_ERROR"
	errMsgInvalidCategory   = "INVALID_CATEGORY"
	errMsgInvalidUnit       = "INVALID_UNIT"
	errMsgInvalidReason     = "INVALID_REASON"
	errMsgInternalError     = "INTERNAL_ERROR"
	errMsgInsufficientStock = "INSUFFICIENT_STOCK"

	msgIngredientNotFound    = "Ingredient not found"
	msgInvalidIngredientID   = "Invalid ingredient ID"
	msgSupplyNotFound        = "Supply not found"
	msgInvalidSupplyID       = "Invalid supply ID"
	msgInvalidMovementReason = "Invalid movement reason"
)

// ============================================================================
// Ingredient Handler
// ============================================================================

// IngredientHandler handles ingredient endpoints.
type IngredientHandler struct {
	baseHandler
	ingredientUC *usecase.IngredientUseCase
	alertUC      *usecase.InventoryAlertUseCase
}

// NewIngredientHandler creates a new IngredientHandler.
func NewIngredientHandler(
	ingredientUC *usecase.IngredientUseCase,
	alertUC *usecase.InventoryAlertUseCase,
	log *zap.Logger,
) *IngredientHandler {
	return &IngredientHandler{
		baseHandler:  newBaseHandler(log),
		ingredientUC: ingredientUC,
		alertUC:      alertUC,
	}
}

// List godoc
// @Summary      List ingredients
// @Description  Get paginated list of ingredients with optional filters
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        search     query     string  false  "Search by name"
// @Param        category   query     string  false  "Filter by category (COFFEE, MILK, SYRUP, PASTRY, PRODUCE, CONDIMENT, OTHER)"
// @Param        isActive   query     bool    false  "Filter by active status"
// @Param        lowStock   query     bool    false  "Filter low stock items only"
// @Param        outOfStock query     bool    false  "Filter out of stock items only"
// @Success      200        {object}  map[string]dto.IngredientListResponse  "List of ingredients"
// @Failure      400        {object}  map[string]interface{}  "Invalid request"
// @Failure      401        {object}  map[string]interface{}  "Unauthorized"
// @Failure      500        {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients [get]
func (h *IngredientHandler) List(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	// Build filters
	filters := &domain.IngredientFilters{}

	if search := c.Query("search"); search != "" {
		filters.Search = search
	}
	if category := c.Query("category"); category != "" {
		cat := domain.IngredientCategory(category)
		filters.Category = &cat
	}
	if isActive := c.Query("isActive"); isActive != "" {
		active := isActive == "true"
		filters.IsActive = &active
	}
	if c.Query("lowStock") == "true" {
		filters.LowStock = true
	}
	if c.Query("outOfStock") == "true" {
		filters.OutOfStock = true
	}

	ingredients, err := h.ingredientUC.List(c.Request.Context(), restaurantID, filters)
	if err != nil {
		h.log.Error("Failed to list ingredients", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, "Failed to list ingredients")
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"ingredients": dto.ToIngredientResponses(ingredients)}})
}

// Create godoc
// @Summary      Create ingredient
// @Description  Create a new ingredient for the restaurant
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        body  body      dto.CreateIngredientRequest  true  "Ingredient details"
// @Success      201   {object}  map[string]dto.IngredientResponse  "Created ingredient"
// @Failure      400   {object}  map[string]interface{}  "Invalid request"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      500   {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients [post]
func (h *IngredientHandler) Create(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	var req dto.CreateIngredientRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Validate category
	category := domain.IngredientCategory(req.Category)
	if !category.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidCategory, "Invalid ingredient category")
		return
	}

	// Validate purchase unit
	unit := domain.PurchaseUnit(req.PurchaseUnit)
	if !unit.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidUnit, "Invalid purchase unit")
		return
	}

	input := usecase.CreateIngredientInput{
		RestaurantID:         restaurantID,
		Name:                 req.Name,
		Category:             category,
		PurchaseUnit:         unit,
		PortionsPerUnit:      req.PortionsPerUnit,
		CurrentPortions:      req.CurrentPortions,
		MinimumAlertPortions: req.MinimumAlertPortions,
		CostPerUnit:          req.CostPerUnit,
	}

	ingredient, err := h.ingredientUC.Create(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to create ingredient", zap.Error(err))
		respondError(c, http.StatusBadRequest, "CREATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": dto.ToIngredientResponse(ingredient)})
}

// Get godoc
// @Summary      Get ingredient
// @Description  Get a single ingredient by ID
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        id   path      string  true  "Ingredient ID"
// @Success      200  {object}  map[string]dto.IngredientResponse  "Ingredient details"
// @Failure      400  {object}  map[string]interface{}  "Invalid ID"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      404  {object}  map[string]interface{}  "Ingredient not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/{id} [get]
func (h *IngredientHandler) Get(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidIngredientID)
		return
	}

	ingredient, err := h.ingredientUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	// Verify restaurant ownership
	restaurantID, _ := getRestaurantIDFromContext(c)
	if ingredient.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
}

// Update godoc
// @Summary      Update ingredient
// @Description  Update an existing ingredient
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        id    path      string                       true  "Ingredient ID"
// @Param        body  body      dto.UpdateIngredientRequest  true  "Ingredient updates"
// @Success      200   {object}  map[string]dto.IngredientResponse  "Updated ingredient"
// @Failure      400   {object}  map[string]interface{}  "Invalid request"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404   {object}  map[string]interface{}  "Ingredient not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/{id} [put]
func (h *IngredientHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidIngredientID)
		return
	}

	// Verify ownership first
	existing, err := h.ingredientUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	restaurantID, _ := getRestaurantIDFromContext(c)
	if existing.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	var req dto.UpdateIngredientRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	input := usecase.UpdateIngredientInput{
		Name:                 req.Name,
		PortionsPerUnit:      req.PortionsPerUnit,
		MinimumAlertPortions: req.MinimumAlertPortions,
		CostPerUnit:          req.CostPerUnit,
		IsActive:             req.IsActive,
	}

	if req.Category != nil {
		cat := domain.IngredientCategory(*req.Category)
		if !cat.IsValid() {
			respondError(c, http.StatusBadRequest, errMsgInvalidCategory, "Invalid ingredient category")
			return
		}
		input.Category = &cat
	}

	if req.PurchaseUnit != nil {
		unit := domain.PurchaseUnit(*req.PurchaseUnit)
		if !unit.IsValid() {
			respondError(c, http.StatusBadRequest, errMsgInvalidUnit, "Invalid purchase unit")
			return
		}
		input.PurchaseUnit = &unit
	}

	ingredient, err := h.ingredientUC.Update(c.Request.Context(), id, input)
	if err != nil {
		h.log.Error("Failed to update ingredient", zap.Error(err))
		respondError(c, http.StatusBadRequest, "UPDATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
}

// Delete godoc
// @Summary      Delete ingredient
// @Description  Soft delete an ingredient
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        id   path      string  true  "Ingredient ID"
// @Success      200  {object}  map[string]interface{}  "Success message"
// @Failure      400  {object}  map[string]interface{}  "Invalid ID"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      403  {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404  {object}  map[string]interface{}  "Ingredient not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/{id} [delete]
func (h *IngredientHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidIngredientID)
		return
	}

	// Verify ownership first
	existing, err := h.ingredientUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	restaurantID, _ := getRestaurantIDFromContext(c)
	if existing.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgIngredientNotFound)
		return
	}

	if err := h.ingredientUC.Delete(c.Request.Context(), id); err != nil {
		h.log.Error("Failed to delete ingredient", zap.Error(err))
		respondError(c, http.StatusInternalServerError, "DELETE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"message": "Ingredient deleted successfully"}})
}

// AddStock godoc
// @Summary      Add stock to ingredient
// @Description  Add stock units/portions to an ingredient (purchase, donation, correction)
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        id    path      string               true  "Ingredient ID"
// @Param        body  body      dto.AddStockRequest  true  "Stock details"
// @Success      200   {object}  map[string]dto.IngredientResponse  "Updated ingredient with new stock"
// @Failure      400   {object}  map[string]interface{}  "Invalid request or validation error"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404   {object}  map[string]interface{}  "Ingredient not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/{id}/add-stock [post]
func (h *IngredientHandler) AddStock(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidIngredientID)
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "user not found in context")
		return
	}
	restaurantID, _ := getRestaurantIDFromContext(c)

	var req dto.AddStockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Custom validation
	if err := req.Validate(); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Validate reason
	reason := domain.MovementReason(req.Reason)
	if !reason.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidReason, msgInvalidMovementReason)
		return
	}

	var cost *float64
	if req.Cost > 0 {
		cost = &req.Cost
	}

	input := usecase.AddStockInput{
		IngredientID: id,
		RestaurantID: restaurantID,
		Units:        req.Units,
		Portions:     req.Portions,
		Reason:       reason,
		Cost:         cost,
		Notes:        req.Notes,
		PerformedBy:  &user.ID,
	}

	ingredient, err := h.ingredientUC.AddStock(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to add stock", zap.Error(err))
		respondError(c, http.StatusBadRequest, "ADD_STOCK_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
}

// ReduceStock godoc
// @Summary      Reduce stock from ingredient
// @Description  Reduce stock portions from an ingredient (waste, damage, theft, correction)
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Param        id    path      string                  true  "Ingredient ID"
// @Param        body  body      dto.ReduceStockRequest  true  "Reduction details"
// @Success      200   {object}  map[string]dto.IngredientResponse  "Updated ingredient"
// @Failure      400   {object}  map[string]interface{}  "Insufficient stock or validation error"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404   {object}  map[string]interface{}  "Ingredient not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/{id}/reduce-stock [post]
func (h *IngredientHandler) ReduceStock(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidIngredientID)
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "user not found in context")
		return
	}
	restaurantID, _ := getRestaurantIDFromContext(c)

	var req dto.ReduceStockRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Validate reason
	reason := domain.MovementReason(req.Reason)
	if !reason.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidReason, msgInvalidMovementReason)
		return
	}

	input := usecase.ReduceStockInput{
		IngredientID: id,
		RestaurantID: restaurantID,
		Portions:     req.Portions,
		Reason:       reason,
		Notes:        req.Notes,
		PerformedBy:  &user.ID,
	}

	ingredient, err := h.ingredientUC.ReduceStock(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to reduce stock", zap.Error(err))
		if err.Error() == "insufficient stock" {
			respondError(c, http.StatusBadRequest, errMsgInsufficientStock, "Not enough stock available")
			return
		}
		respondError(c, http.StatusBadRequest, "REDUCE_STOCK_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
}

// GetAlerts godoc
// @Summary      Get stock alerts
// @Description  Get list of ingredients with low or out of stock status
// @Tags         Inventory - Ingredients
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]dto.StockAlertResponse  "Stock alerts grouped by severity"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      500  {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/ingredients/alerts [get]
func (h *IngredientHandler) GetAlerts(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	// Get low stock and out of stock ingredients
	lowStock, err := h.ingredientUC.GetLowStock(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("Failed to get low stock", zap.Error(err))
	}

	outOfStock, err := h.ingredientUC.GetOutOfStock(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("Failed to get out of stock", zap.Error(err))
	}

	// Build alert response
	response := &dto.StockAlertResponse{
		Critical: make([]*dto.IngredientAlertItem, 0),
		Low:      make([]*dto.IngredientAlertItem, 0),
	}

	for _, ing := range outOfStock {
		response.Critical = append(response.Critical, &dto.IngredientAlertItem{
			ID:              ing.ID.String(),
			Name:            ing.Name,
			Category:        string(ing.Category),
			CurrentPortions: ing.CurrentPortions,
			MinimumPortions: ing.MinimumAlertPortions,
			CurrentUnits:    ing.GetUnits(),
			PurchaseUnit:    string(ing.PurchaseUnit),
		})
	}

	for _, ing := range lowStock {
		response.Low = append(response.Low, &dto.IngredientAlertItem{
			ID:              ing.ID.String(),
			Name:            ing.Name,
			Category:        string(ing.Category),
			CurrentPortions: ing.CurrentPortions,
			MinimumPortions: ing.MinimumAlertPortions,
			CurrentUnits:    ing.GetUnits(),
			PurchaseUnit:    string(ing.PurchaseUnit),
		})
	}

	response.Summary.TotalCritical = len(response.Critical)
	response.Summary.TotalLow = len(response.Low)

	c.JSON(http.StatusOK, gin.H{"data": response})
}

// ============================================================================
// Supply Handler
// ============================================================================

// SupplyHandler handles supply endpoints.
type SupplyHandler struct {
	baseHandler
	supplyUC *usecase.SupplyUseCase
}

// NewSupplyHandler creates a new SupplyHandler.
func NewSupplyHandler(supplyUC *usecase.SupplyUseCase, log *zap.Logger) *SupplyHandler {
	return &SupplyHandler{
		baseHandler: newBaseHandler(log),
		supplyUC:    supplyUC,
	}
}

// List godoc
// @Summary      List supplies
// @Description  Get list of supplies with optional filters
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        search   query     string  false  "Search by name"
// @Param        category query     string  false  "Filter by category (CUPS, LIDS, NAPKINS, STRAWS, BAGS, UTENSILS, CLEANING, OTHER)"
// @Param        isActive query     bool    false  "Filter by active status"
// @Param        lowStock query     bool    false  "Filter low stock items only"
// @Success      200      {object}  map[string]dto.SupplyListResponse  "List of supplies"
// @Failure      400      {object}  map[string]interface{}  "Invalid request"
// @Failure      401      {object}  map[string]interface{}  "Unauthorized"
// @Failure      500      {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies [get]
func (h *SupplyHandler) List(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	filters := &domain.SupplyFilters{}

	if search := c.Query("search"); search != "" {
		filters.Search = search
	}
	if category := c.Query("category"); category != "" {
		cat := domain.SupplyCategory(category)
		filters.Category = &cat
	}
	if isActive := c.Query("isActive"); isActive != "" {
		active := isActive == "true"
		filters.IsActive = &active
	}
	if c.Query("lowStock") == "true" {
		filters.LowStock = true
	}

	supplies, err := h.supplyUC.List(c.Request.Context(), restaurantID, filters)
	if err != nil {
		h.log.Error("Failed to list supplies", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, "Failed to list supplies")
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"supplies": dto.ToSupplyResponses(supplies)}})
}

// Create godoc
// @Summary      Create supply
// @Description  Create a new supply item for the restaurant
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        body  body      dto.CreateSupplyRequest  true  "Supply details"
// @Success      201   {object}  map[string]dto.SupplyResponse  "Created supply"
// @Failure      400   {object}  map[string]interface{}  "Invalid request"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      500   {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies [post]
func (h *SupplyHandler) Create(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	var req dto.CreateSupplyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	// Validate category
	category := domain.SupplyCategory(req.Category)
	if !category.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidCategory, "Invalid supply category")
		return
	}

	input := usecase.CreateSupplyInput{
		RestaurantID:      restaurantID,
		Name:              req.Name,
		Category:          category,
		Unit:              req.Unit,
		ItemsPerUnit:      req.ItemsPerUnit,
		CurrentBoxes:      req.CurrentBoxes,
		MinimumAlertBoxes: req.MinimumAlertBoxes,
		CostPerUnit:       req.CostPerUnit,
	}

	supply, err := h.supplyUC.Create(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to create supply", zap.Error(err))
		respondError(c, http.StatusBadRequest, "CREATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusCreated, gin.H{"data": dto.ToSupplyResponse(supply)})
}

// Get godoc
// @Summary      Get supply
// @Description  Get a single supply item by ID
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        id   path      string  true  "Supply ID"
// @Success      200  {object}  map[string]dto.SupplyResponse  "Supply details"
// @Failure      400  {object}  map[string]interface{}  "Invalid ID"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      404  {object}  map[string]interface{}  "Supply not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies/{id} [get]
func (h *SupplyHandler) Get(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidSupplyID)
		return
	}

	supply, err := h.supplyUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	restaurantID, _ := getRestaurantIDFromContext(c)
	if supply.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
}

// Update godoc
// @Summary      Update supply
// @Description  Update an existing supply item
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        id    path      string                   true  "Supply ID"
// @Param        body  body      dto.UpdateSupplyRequest  true  "Supply updates"
// @Success      200   {object}  map[string]dto.SupplyResponse  "Updated supply"
// @Failure      400   {object}  map[string]interface{}  "Invalid request"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404   {object}  map[string]interface{}  "Supply not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies/{id} [put]
func (h *SupplyHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidSupplyID)
		return
	}

	existing, err := h.supplyUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	restaurantID, _ := getRestaurantIDFromContext(c)
	if existing.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	var req dto.UpdateSupplyRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	input := usecase.UpdateSupplyInput{
		Name:              req.Name,
		Unit:              req.Unit,
		ItemsPerUnit:      req.ItemsPerUnit,
		MinimumAlertBoxes: req.MinimumAlertBoxes,
		CostPerUnit:       req.CostPerUnit,
		IsActive:          req.IsActive,
	}

	if req.Category != nil {
		cat := domain.SupplyCategory(*req.Category)
		if !cat.IsValid() {
			respondError(c, http.StatusBadRequest, errMsgInvalidCategory, "Invalid supply category")
			return
		}
		input.Category = &cat
	}

	supply, err := h.supplyUC.Update(c.Request.Context(), id, input)
	if err != nil {
		h.log.Error("Failed to update supply", zap.Error(err))
		respondError(c, http.StatusBadRequest, "UPDATE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
}

// Delete godoc
// @Summary      Delete supply
// @Description  Soft delete a supply item
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        id   path      string  true  "Supply ID"
// @Success      200  {object}  map[string]interface{}  "Success message"
// @Failure      400  {object}  map[string]interface{}  "Invalid ID"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      403  {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404  {object}  map[string]interface{}  "Supply not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies/{id} [delete]
func (h *SupplyHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidSupplyID)
		return
	}

	existing, err := h.supplyUC.GetByID(c.Request.Context(), id)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	restaurantID, _ := getRestaurantIDFromContext(c)
	if existing.RestaurantID != restaurantID {
		respondError(c, http.StatusNotFound, errMsgNotFound, msgSupplyNotFound)
		return
	}

	if err := h.supplyUC.Delete(c.Request.Context(), id); err != nil {
		h.log.Error("Failed to delete supply", zap.Error(err))
		respondError(c, http.StatusInternalServerError, "DELETE_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"message": "Supply deleted successfully"}})
}

// AddBoxes godoc
// @Summary      Add boxes to supply
// @Description  Add boxes to a supply item (purchase, donation, correction)
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        id    path      string               true  "Supply ID"
// @Param        body  body      dto.AddBoxesRequest  true  "Box details"
// @Success      200   {object}  map[string]dto.SupplyResponse  "Updated supply"
// @Failure      400   {object}  map[string]interface{}  "Invalid request"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER or MANAGER role"
// @Failure      404   {object}  map[string]interface{}  "Supply not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies/{id}/add-boxes [post]
func (h *SupplyHandler) AddBoxes(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidSupplyID)
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "user not found in context")
		return
	}
	restaurantID, _ := getRestaurantIDFromContext(c)

	var req dto.AddBoxesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	reason := domain.MovementReason(req.Reason)
	if !reason.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidReason, msgInvalidMovementReason)
		return
	}

	var cost *float64
	if req.Cost > 0 {
		cost = &req.Cost
	}

	input := usecase.AddSupplyStockInput{
		SupplyID:     id,
		RestaurantID: restaurantID,
		Boxes:        req.Boxes,
		Reason:       reason,
		Cost:         cost,
		Notes:        req.Notes,
		PerformedBy:  &user.ID,
	}

	supply, err := h.supplyUC.AddStock(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to add boxes", zap.Error(err))
		respondError(c, http.StatusBadRequest, "ADD_BOXES_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
}

// UseBox godoc
// @Summary      Use boxes from supply
// @Description  Use/reduce boxes from a supply item (waste, damage, theft, correction)
// @Tags         Inventory - Supplies
// @Accept       json
// @Produce      json
// @Param        id    path      string             true  "Supply ID"
// @Param        body  body      dto.UseBoxRequest  true  "Usage details"
// @Success      200   {object}  map[string]dto.SupplyResponse  "Updated supply"
// @Failure      400   {object}  map[string]interface{}  "Insufficient stock or validation error"
// @Failure      401   {object}  map[string]interface{}  "Unauthorized"
// @Failure      403   {object}  map[string]interface{}  "Forbidden - requires OWNER, MANAGER, or STAFF role"
// @Failure      404   {object}  map[string]interface{}  "Supply not found"
// @Security     BearerAuth
// @Router       /api/v1/inventory/supplies/{id}/use-box [post]
func (h *SupplyHandler) UseBox(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, msgInvalidSupplyID)
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "user not found in context")
		return
	}
	restaurantID, _ := getRestaurantIDFromContext(c)

	var req dto.UseBoxRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	reason := domain.MovementReason(req.Reason)
	if !reason.IsValid() {
		respondError(c, http.StatusBadRequest, errMsgInvalidReason, msgInvalidMovementReason)
		return
	}

	input := usecase.ReduceSupplyStockInput{
		SupplyID:     id,
		RestaurantID: restaurantID,
		Boxes:        req.Boxes,
		Reason:       reason,
		Notes:        req.Notes,
		PerformedBy:  &user.ID,
	}

	supply, err := h.supplyUC.ReduceStock(c.Request.Context(), input)
	if err != nil {
		h.log.Error("Failed to use boxes", zap.Error(err))
		if err.Error() == "insufficient stock" {
			respondError(c, http.StatusBadRequest, errMsgInsufficientStock, "Not enough boxes available")
			return
		}
		respondError(c, http.StatusBadRequest, "USE_BOX_FAILED", err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
}

// ============================================================================
// Stock Movement Handler
// ============================================================================

// StockMovementHandler handles stock movement endpoints.
type StockMovementHandler struct {
	baseHandler
	movementUC *usecase.StockMovementUseCase
}

// NewStockMovementHandler creates a new StockMovementHandler.
func NewStockMovementHandler(movementUC *usecase.StockMovementUseCase, log *zap.Logger) *StockMovementHandler {
	return &StockMovementHandler{
		baseHandler: newBaseHandler(log),
		movementUC:  movementUC,
	}
}

// List godoc
// @Summary      List stock movements
// @Description  Get paginated list of stock movements with optional filters
// @Tags         Inventory - Movements
// @Accept       json
// @Produce      json
// @Param        page         query     int     false  "Page number"          default(1)
// @Param        limit        query     int     false  "Items per page"       default(20)
// @Param        itemType     query     string  false  "Filter by item type (INGREDIENT, SUPPLY)"
// @Param        itemId       query     string  false  "Filter by item ID"
// @Param        movementType query     string  false  "Filter by movement type (ADD, REDUCE, AUTO_DEDUCT, RESTORE)"
// @Param        reason       query     string  false  "Filter by reason"
// @Success      200          {object}  map[string]dto.StockMovementListResponse  "List of movements with pagination"
// @Failure      400          {object}  map[string]interface{}  "Invalid request"
// @Failure      401          {object}  map[string]interface{}  "Unauthorized"
// @Failure      500          {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/movements [get]
func (h *StockMovementHandler) List(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	filters := &domain.MovementFilters{
		RestaurantID: restaurantID,
		Page:         1,
		Limit:        20,
	}

	if page := c.Query("page"); page != "" {
		if p, err := strconv.Atoi(page); err == nil && p > 0 {
			filters.Page = p
		}
	}
	if limit := c.Query("limit"); limit != "" {
		if l, err := strconv.Atoi(limit); err == nil && l > 0 && l <= 100 {
			filters.Limit = l
		}
	}

	if itemType := c.Query("itemType"); itemType != "" {
		it := domain.ItemType(itemType)
		filters.ItemType = &it
	}
	if itemID := c.Query("itemId"); itemID != "" {
		if id, err := uuid.Parse(itemID); err == nil {
			filters.ItemID = &id
		}
	}
	if movementType := c.Query("movementType"); movementType != "" {
		mt := domain.MovementType(movementType)
		filters.MovementType = &mt
	}
	if reason := c.Query("reason"); reason != "" {
		r := domain.MovementReason(reason)
		filters.Reason = &r
	}

	movements, pagination, err := h.movementUC.List(c.Request.Context(), filters)
	if err != nil {
		h.log.Error("Failed to list movements", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, "Failed to list movements")
		return
	}

	paginationResp := &dto.PaginationResponse{
		Page:       pagination.Page,
		Limit:      pagination.Limit,
		Total:      pagination.Total,
		TotalPages: pagination.TotalPages,
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"movements":  dto.ToStockMovementResponses(movements),
			"pagination": paginationResp,
		},
	})
}

// GetByItem godoc
// @Summary      Get movements by item
// @Description  Get stock movement history for a specific ingredient or supply
// @Tags         Inventory - Movements
// @Accept       json
// @Produce      json
// @Param        itemType path      string  true   "Item type (INGREDIENT or SUPPLY)"
// @Param        itemId   path      string  true   "Item ID"
// @Param        limit    query     int     false  "Maximum number of movements to return"  default(20)
// @Success      200      {object}  map[string]interface{}  "List of movements for the item"
// @Failure      400      {object}  map[string]interface{}  "Invalid item type or ID"
// @Failure      401      {object}  map[string]interface{}  "Unauthorized"
// @Failure      500      {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/movements/item/{itemType}/{itemId} [get]
func (h *StockMovementHandler) GetByItem(c *gin.Context) {
	itemType := domain.ItemType(c.Param("itemType"))
	if itemType != domain.ItemTypeIngredient && itemType != domain.ItemTypeSupply {
		respondError(c, http.StatusBadRequest, "INVALID_ITEM_TYPE", "Item type must be INGREDIENT or SUPPLY")
		return
	}

	itemID, err := uuid.Parse(c.Param("itemId"))
	if err != nil {
		respondError(c, http.StatusBadRequest, "INVALID_ITEM_ID", "Invalid item ID")
		return
	}

	limit := 20
	if l := c.Query("limit"); l != "" {
		if parsed, err := strconv.Atoi(l); err == nil && parsed > 0 && parsed <= 100 {
			limit = parsed
		}
	}

	movements, err := h.movementUC.GetByItem(c.Request.Context(), itemType, itemID, limit)
	if err != nil {
		h.log.Error("Failed to get movements by item", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, "Failed to get movements")
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": gin.H{"movements": dto.ToStockMovementResponses(movements)}})
}

// ============================================================================
// Dashboard Handler
// ============================================================================

// InventoryDashboardHandler handles inventory dashboard endpoints.
type InventoryDashboardHandler struct {
	baseHandler
	ingredientUC    *usecase.IngredientUseCase
	supplyUC        *usecase.SupplyUseCase
	alertUC         *usecase.InventoryAlertUseCase
	stockMovementUC *usecase.StockMovementUseCase
}

// NewInventoryDashboardHandler creates a new InventoryDashboardHandler.
func NewInventoryDashboardHandler(
	ingredientUC *usecase.IngredientUseCase,
	supplyUC *usecase.SupplyUseCase,
	alertUC *usecase.InventoryAlertUseCase,
	stockMovementUC *usecase.StockMovementUseCase,
	log *zap.Logger,
) *InventoryDashboardHandler {
	return &InventoryDashboardHandler{
		baseHandler:     newBaseHandler(log),
		ingredientUC:    ingredientUC,
		supplyUC:        supplyUC,
		alertUC:         alertUC,
		stockMovementUC: stockMovementUC,
	}
}

// Get godoc
// @Summary      Get inventory dashboard
// @Description  Get inventory dashboard summary with counts, alerts, and recent activity
// @Tags         Inventory - Dashboard
// @Accept       json
// @Produce      json
// @Success      200  {object}  map[string]dto.InventoryDashboardResponse  "Dashboard summary"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Failure      500  {object}  map[string]interface{}  "Internal server error"
// @Security     BearerAuth
// @Router       /api/v1/inventory/dashboard [get]
func (h *InventoryDashboardHandler) Get(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	ctx := c.Request.Context()

	// Get all ingredients
	activeFilter := true
	ingredients, err := h.ingredientUC.List(ctx, restaurantID, &domain.IngredientFilters{IsActive: &activeFilter})
	if err != nil {
		h.log.Error("Failed to get ingredients", zap.Error(err))
	}

	// Get all supplies
	supplies, err := h.supplyUC.List(ctx, restaurantID, &domain.SupplyFilters{IsActive: &activeFilter})
	if err != nil {
		h.log.Error("Failed to get supplies", zap.Error(err))
	}

	// Count low/out of stock
	lowStockCount := 0
	outOfStockCount := 0
	for _, ing := range ingredients {
		if ing.IsOutOfStock() {
			outOfStockCount++
		} else if ing.IsLowStock() {
			lowStockCount++
		}
	}
	for _, sup := range supplies {
		if sup.IsOutOfStock() {
			outOfStockCount++
		} else if sup.IsLowStock() {
			lowStockCount++
		}
	}

	// Build response
	response := dto.InventoryDashboardResponse{}
	response.Summary.TotalIngredients = len(ingredients)
	response.Summary.TotalSupplies = len(supplies)
	response.Summary.ActiveIngredients = len(ingredients)
	response.Summary.ActiveSupplies = len(supplies)
	response.Summary.LowStockCount = lowStockCount
	response.Summary.OutOfStockCount = outOfStockCount

	// Recent ingredients (first 5)
	recentIngredients := make([]*dto.IngredientResponse, 0)
	for i := 0; i < len(ingredients) && i < 5; i++ {
		recentIngredients = append(recentIngredients, dto.ToIngredientResponse(ingredients[i]))
	}
	response.RecentIngredients = recentIngredients

	// Recent supplies (first 5)
	recentSupplies := make([]*dto.SupplyResponse, 0)
	for i := 0; i < len(supplies) && i < 5; i++ {
		recentSupplies = append(recentSupplies, dto.ToSupplyResponse(supplies[i]))
	}
	response.RecentSupplies = recentSupplies

	// Fetch recent stock movements (item names provided by JOIN in repository)
	recentMovements, _, err := h.stockMovementUC.List(ctx, &domain.MovementFilters{
		RestaurantID: restaurantID,
		Page:         1,
		Limit:        10,
	})
	if err != nil {
		h.log.Warn("Failed to get recent stock movements", zap.Error(err))
	} else {
		response.RecentMovements = dto.ToStockMovementResponses(recentMovements)
	}

	c.JSON(http.StatusOK, gin.H{"data": response})
}

// ============================================================================
// Helper Functions
// ============================================================================

// getRestaurantIDFromContext extracts restaurant ID from context.
func getRestaurantIDFromContext(c *gin.Context) (uuid.UUID, error) {
	// Prefer explicit request scope (query or header) so UI restaurant switch works.
	if id := c.Query("restaurant_id"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID, nil
		}
	}

	if id := c.Query("restaurantId"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID, nil
		}
	}

	if id := c.GetHeader("X-Restaurant-ID"); id != "" {
		if restaurantID, err := uuid.Parse(id); err == nil {
			return restaurantID, nil
		}
	}

	// Get from context (set by auth/tenant middleware from JWT claims)
	if id, exists := c.Get("restaurant_id"); exists {
		if restaurantID, ok := id.(uuid.UUID); ok {
			return restaurantID, nil
		}
	}

	return uuid.Nil, fmt.Errorf("restaurant_id is required")
}

// respondError sends an error response.
func respondError(c *gin.Context, status int, code, message string) {
	c.JSON(status, gin.H{
		"data": nil,
		"error": gin.H{
			"code":    code,
			"message": message,
		},
	})
}
