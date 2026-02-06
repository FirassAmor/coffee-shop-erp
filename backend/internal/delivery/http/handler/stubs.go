// Package handler contains stub implementations for handlers.
// These are placeholder implementations that need to be completed.
package handler

import (
	"context"
	"net/http"
	"strconv"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// UserHandler handles user management endpoints.
type UserHandler struct {
	baseHandler
	useCase interface{}
}

// NewUserHandler creates a new UserHandler.
func NewUserHandler(useCase interface{}, log *zap.Logger) *UserHandler {
	return &UserHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

func (h *UserHandler) List(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"users": []interface{}{}}) }
func (h *UserHandler) Create(c *gin.Context) {
	c.JSON(http.StatusCreated, gin.H{"message": "user created"})
}
func (h *UserHandler) Get(c *gin.Context)    { c.JSON(http.StatusOK, gin.H{"user": nil}) }
func (h *UserHandler) Update(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"message": "user updated"}) }
func (h *UserHandler) Delete(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"message": "user deleted"}) }

// MenuUseCaseInterface defines the menu use case methods.
type MenuUseCaseInterface interface {
	GetPublicMenu(ctx context.Context, slug string) ([]*usecase.PublicMenuCategory, error)
	// Category CRUD
	CreateCategory(ctx context.Context, input *usecase.CreateCategoryInput) (*domain.MenuCategory, error)
	ListCategories(ctx context.Context, restaurantID uuid.UUID) ([]*domain.MenuCategory, error)
	GetCategory(ctx context.Context, id uuid.UUID) (*domain.MenuCategory, error)
	UpdateCategory(ctx context.Context, id uuid.UUID, input *usecase.UpdateCategoryInput) (*domain.MenuCategory, error)
	DeleteCategory(ctx context.Context, id uuid.UUID) error
	// Item CRUD
	CreateItem(ctx context.Context, input *usecase.CreateItemInput) (*domain.MenuItem, error)
	ListItems(ctx context.Context, filter domain.MenuFilter) ([]*domain.MenuItem, int, error)
	GetItem(ctx context.Context, id uuid.UUID) (*domain.MenuItem, error)
	UpdateItem(ctx context.Context, id uuid.UUID, input *usecase.UpdateItemInput) (*domain.MenuItem, error)
	DeleteItem(ctx context.Context, id uuid.UUID) error
	SetItemAvailability(ctx context.Context, id uuid.UUID, available bool) error
}

// MenuHandler handles menu management endpoints.
type MenuHandler struct {
	baseHandler
	useCase MenuUseCaseInterface
}

// NewMenuHandler creates a new MenuHandler.
func NewMenuHandler(useCase MenuUseCaseInterface, log *zap.Logger) *MenuHandler {
	return &MenuHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

func (h *MenuHandler) GetPublicMenu(c *gin.Context) {
	slug := c.Param("slug")
	if slug == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_SLUG", "message": "restaurant slug is required"}})
		return
	}

	categories, err := h.useCase.GetPublicMenu(c.Request.Context(), slug)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"categories": categories})
}

// respondMenuError handles error responses for MenuHandler.
func (h *MenuHandler) respondMenuError(c *gin.Context, err error) {
	h.log.Error("menu handler error", zap.Error(err))
	c.JSON(http.StatusInternalServerError, gin.H{
		"error": gin.H{
			"code":    "INTERNAL_ERROR",
			"message": err.Error(),
		},
	})
}

// ListCategories returns all categories for a restaurant.
func (h *MenuHandler) ListCategories(c *gin.Context) {
	restaurantID := h.getRestaurantIDFromContext(c)
	if restaurantID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_RESTAURANT", "message": "restaurant ID required"}})
		return
	}

	categories, err := h.useCase.ListCategories(c.Request.Context(), restaurantID)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"categories": h.toCategoryResponses(categories)})
}

// CreateCategory creates a new category.
func (h *MenuHandler) CreateCategory(c *gin.Context) {
	restaurantID := h.getRestaurantIDFromContext(c)
	if restaurantID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_RESTAURANT", "message": "restaurant ID required"}})
		return
	}

	var req struct {
		Name        string `json:"name" binding:"required,min=2,max=100"`
		Description string `json:"description"`
		Image       string `json:"image"`
		SortOrder   int    `json:"sortOrder"`
		IsActive    *bool  `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	isActive := true
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	input := &usecase.CreateCategoryInput{
		RestaurantID: restaurantID,
		Name:         req.Name,
		Description:  req.Description,
		Image:        req.Image,
		SortOrder:    req.SortOrder,
		IsActive:     isActive,
	}

	category, err := h.useCase.CreateCategory(c.Request.Context(), input)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"category": h.toCategoryResponse(category)})
}

// GetCategory returns a single category.
func (h *MenuHandler) GetCategory(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid category ID"}})
		return
	}

	category, err := h.useCase.GetCategory(c.Request.Context(), id)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"category": h.toCategoryResponse(category)})
}

// UpdateCategory updates a category.
func (h *MenuHandler) UpdateCategory(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid category ID"}})
		return
	}

	var req struct {
		Name        *string `json:"name"`
		Description *string `json:"description"`
		Image       *string `json:"image"`
		SortOrder   *int    `json:"sortOrder"`
		IsActive    *bool   `json:"isActive"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	input := &usecase.UpdateCategoryInput{
		Name:        req.Name,
		Description: req.Description,
		Image:       req.Image,
		SortOrder:   req.SortOrder,
		IsActive:    req.IsActive,
	}

	category, err := h.useCase.UpdateCategory(c.Request.Context(), id, input)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"category": h.toCategoryResponse(category)})
}

// DeleteCategory deletes a category.
func (h *MenuHandler) DeleteCategory(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid category ID"}})
		return
	}

	if err := h.useCase.DeleteCategory(c.Request.Context(), id); err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "category deleted"})
}

// ReorderCategories reorders categories.
func (h *MenuHandler) ReorderCategories(c *gin.Context) {
	// TODO: Implement category reordering
	c.JSON(http.StatusOK, gin.H{"message": "categories reordered"})
}

// ListItems returns menu items.
func (h *MenuHandler) ListItems(c *gin.Context) {
	restaurantID := h.getRestaurantIDFromContext(c)
	if restaurantID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_RESTAURANT", "message": "restaurant ID required"}})
		return
	}

	filter := domain.MenuFilter{
		RestaurantID: &restaurantID,
	}

	// Parse optional category filter
	if categoryID := c.Query("categoryId"); categoryID != "" {
		if id, err := uuid.Parse(categoryID); err == nil {
			filter.CategoryID = &id
		}
	}

	// Parse availability filter
	if available := c.Query("available"); available != "" {
		isAvailable := available == "true"
		filter.IsAvailable = &isAvailable
	}

	// Parse search filter
	if search := c.Query("search"); search != "" {
		filter.Search = &search
	}

	items, total, err := h.useCase.ListItems(c.Request.Context(), filter)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"items": h.toItemResponses(items),
		"total": total,
	})
}

// CreateItem creates a new menu item.
func (h *MenuHandler) CreateItem(c *gin.Context) {
	var req struct {
		CategoryID  string   `json:"categoryId" binding:"required,uuid"`
		Name        string   `json:"name" binding:"required,min=2,max=200"`
		Description string   `json:"description"`
		Price       int64    `json:"price" binding:"required,min=0"`
		Image       string   `json:"image"`
		SortOrder   int      `json:"sortOrder"`
		IsAvailable *bool    `json:"isAvailable"`
		IsFeatured  *bool    `json:"isFeatured"`
		PrepTime    *int     `json:"prepTime"`
		Calories    *int     `json:"calories"`
		Allergens   []string `json:"allergens"`
		Tags        []string `json:"tags"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	categoryID, _ := uuid.Parse(req.CategoryID)

	isAvailable := true
	if req.IsAvailable != nil {
		isAvailable = *req.IsAvailable
	}

	isFeatured := false
	if req.IsFeatured != nil {
		isFeatured = *req.IsFeatured
	}

	input := &usecase.CreateItemInput{
		CategoryID:  categoryID,
		Name:        req.Name,
		Description: req.Description,
		Price:       req.Price,
		Image:       req.Image,
		SortOrder:   req.SortOrder,
		IsAvailable: isAvailable,
		IsFeatured:  isFeatured,
		PrepTime:    req.PrepTime,
		Calories:    req.Calories,
		Allergens:   req.Allergens,
		Tags:        req.Tags,
	}

	item, err := h.useCase.CreateItem(c.Request.Context(), input)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"item": h.toItemResponse(item)})
}

// GetItem returns a single menu item.
func (h *MenuHandler) GetItem(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid item ID"}})
		return
	}

	item, err := h.useCase.GetItem(c.Request.Context(), id)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"item": h.toItemResponse(item)})
}

// UpdateItem updates a menu item.
func (h *MenuHandler) UpdateItem(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid item ID"}})
		return
	}

	var req struct {
		CategoryID  *string  `json:"categoryId"`
		Name        *string  `json:"name"`
		Description *string  `json:"description"`
		Price       *int64   `json:"price"`
		Image       *string  `json:"image"`
		SortOrder   *int     `json:"sortOrder"`
		IsAvailable *bool    `json:"isAvailable"`
		IsFeatured  *bool    `json:"isFeatured"`
		PrepTime    *int     `json:"prepTime"`
		Calories    *int     `json:"calories"`
		Allergens   []string `json:"allergens"`
		Tags        []string `json:"tags"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	input := &usecase.UpdateItemInput{
		Name:        req.Name,
		Description: req.Description,
		Price:       req.Price,
		Image:       req.Image,
		SortOrder:   req.SortOrder,
		IsAvailable: req.IsAvailable,
		IsFeatured:  req.IsFeatured,
		PrepTime:    req.PrepTime,
		Calories:    req.Calories,
		Allergens:   req.Allergens,
		Tags:        req.Tags,
	}

	if req.CategoryID != nil {
		if catID, err := uuid.Parse(*req.CategoryID); err == nil {
			input.CategoryID = &catID
		}
	}

	item, err := h.useCase.UpdateItem(c.Request.Context(), id, input)
	if err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"item": h.toItemResponse(item)})
}

// DeleteItem deletes a menu item.
func (h *MenuHandler) DeleteItem(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid item ID"}})
		return
	}

	if err := h.useCase.DeleteItem(c.Request.Context(), id); err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "item deleted"})
}

// SetItemAvailability updates item availability.
func (h *MenuHandler) SetItemAvailability(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid item ID"}})
		return
	}

	var req struct {
		Available bool `json:"available"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	if err := h.useCase.SetItemAvailability(c.Request.Context(), id, req.Available); err != nil {
		h.respondMenuError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "availability updated"})
}

// getRestaurantIDFromContext extracts restaurant ID from JWT or query parameter.
func (h *MenuHandler) getRestaurantIDFromContext(c *gin.Context) uuid.UUID {
	// First, try to get from query parameter (for testing)
	if restaurantIDStr := c.Query("restaurantId"); restaurantIDStr != "" {
		if id, err := uuid.Parse(restaurantIDStr); err == nil {
			return id
		}
	}
	// Then try JWT context
	if restaurantID, exists := c.Get("restaurantID"); exists {
		if id, ok := restaurantID.(uuid.UUID); ok {
			return id
		}
		if idStr, ok := restaurantID.(string); ok {
			if id, err := uuid.Parse(idStr); err == nil {
				return id
			}
		}
	}
	return uuid.Nil
}

// CategoryResponse represents a category in API responses.
type CategoryResponse struct {
	ID           string  `json:"id"`
	RestaurantID string  `json:"restaurantId"`
	Name         string  `json:"name"`
	Description  *string `json:"description,omitempty"`
	Image        *string `json:"image,omitempty"`
	SortOrder    int     `json:"sortOrder"`
	IsActive     bool    `json:"isActive"`
	ItemCount    int     `json:"itemCount"`
	CreatedAt    string  `json:"createdAt"`
	UpdatedAt    string  `json:"updatedAt"`
}

func (h *MenuHandler) toCategoryResponse(cat *domain.MenuCategory) *CategoryResponse {
	return &CategoryResponse{
		ID:           cat.ID.String(),
		RestaurantID: cat.RestaurantID.String(),
		Name:         cat.Name,
		Description:  cat.Description,
		Image:        cat.Image,
		SortOrder:    cat.SortOrder,
		IsActive:     cat.IsActive,
		ItemCount:    len(cat.Items), // Calculate from loaded items
		CreatedAt:    cat.CreatedAt.Format("2006-01-02T15:04:05Z"),
		UpdatedAt:    cat.UpdatedAt.Format("2006-01-02T15:04:05Z"),
	}
}

func (h *MenuHandler) toCategoryResponses(cats []*domain.MenuCategory) []*CategoryResponse {
	result := make([]*CategoryResponse, len(cats))
	for i, cat := range cats {
		result[i] = h.toCategoryResponse(cat)
	}
	return result
}

// ItemResponse represents a menu item in API responses.
type ItemResponse struct {
	ID          string   `json:"id"`
	CategoryID  string   `json:"categoryId"`
	Name        string   `json:"name"`
	Description *string  `json:"description,omitempty"`
	Price       int64    `json:"price"`
	Image       *string  `json:"image,omitempty"`
	SortOrder   int      `json:"sortOrder"`
	IsAvailable bool     `json:"isAvailable"`
	IsFeatured  bool     `json:"isFeatured"`
	PrepTime    *int     `json:"prepTime,omitempty"`
	Calories    *int     `json:"calories,omitempty"`
	Allergens   []string `json:"allergens,omitempty"`
	Tags        []string `json:"tags,omitempty"`
	CreatedAt   string   `json:"createdAt"`
	UpdatedAt   string   `json:"updatedAt"`
}

func (h *MenuHandler) toItemResponse(item *domain.MenuItem) *ItemResponse {
	return &ItemResponse{
		ID:          item.ID.String(),
		CategoryID:  item.CategoryID.String(),
		Name:        item.Name,
		Description: item.Description,
		Price:       item.Price,
		Image:       item.Image,
		SortOrder:   item.SortOrder,
		IsAvailable: item.IsAvailable,
		IsFeatured:  item.IsFeatured,
		PrepTime:    item.PrepTime,
		Calories:    item.Calories,
		Allergens:   item.Allergens,
		Tags:        item.Tags,
		CreatedAt:   item.CreatedAt.Format("2006-01-02T15:04:05Z"),
		UpdatedAt:   item.UpdatedAt.Format("2006-01-02T15:04:05Z"),
	}
}

func (h *MenuHandler) toItemResponses(items []*domain.MenuItem) []*ItemResponse {
	result := make([]*ItemResponse, len(items))
	for i, item := range items {
		result[i] = h.toItemResponse(item)
	}
	return result
}

// TableHandler handles table management endpoints.
type TableHandler struct {
	baseHandler
	useCase *usecase.TableUseCase
}

// NewTableHandler creates a new TableHandler.
func NewTableHandler(useCase *usecase.TableUseCase, log *zap.Logger) *TableHandler {
	return &TableHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

// TableResponse represents a table in API responses.
type TableResponse struct {
	ID           string  `json:"id"`
	RestaurantID string  `json:"restaurantId"`
	TableNumber  int     `json:"tableNumber"`
	Name         *string `json:"name,omitempty"`
	QRCode       string  `json:"qrCode"`
	Capacity     int     `json:"capacity"`
	Status       string  `json:"status"`
	Section      *string `json:"section,omitempty"`
	Notes        *string `json:"notes,omitempty"`
	CreatedAt    string  `json:"createdAt"`
	UpdatedAt    string  `json:"updatedAt"`
}

func toTableResponse(t *domain.Table) *TableResponse {
	return &TableResponse{
		ID:           t.ID.String(),
		RestaurantID: t.RestaurantID.String(),
		TableNumber:  t.TableNumber,
		Name:         t.Name,
		QRCode:       t.QRCode,
		Capacity:     t.Capacity,
		Status:       string(t.Status),
		Section:      t.Section,
		Notes:        t.Notes,
		CreatedAt:    t.CreatedAt.Format("2006-01-02T15:04:05Z"),
		UpdatedAt:    t.UpdatedAt.Format("2006-01-02T15:04:05Z"),
	}
}

func respondTableError(c *gin.Context, err error) {
	c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "INTERNAL_ERROR", "message": err.Error()}})
}

func respondTableValidationError(c *gin.Context, err error) {
	c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
}

func (h *TableHandler) List(c *gin.Context) {
	filter := domain.TableFilter{}
	if restaurantID := c.Query("restaurantId"); restaurantID != "" {
		if id, err := uuid.Parse(restaurantID); err == nil {
			filter.RestaurantID = &id
		}
	}
	if restaurantID := c.Query("restaurant_id"); restaurantID != "" {
		if id, err := uuid.Parse(restaurantID); err == nil {
			filter.RestaurantID = &id
		}
	}
	if status := c.Query("status"); status != "" {
		s := domain.TableStatus(status)
		filter.Status = &s
	}

	tables, err := h.useCase.List(c.Request.Context(), filter)
	if err != nil {
		respondTableError(c, err)
		return
	}

	response := make([]*TableResponse, len(tables))
	for i, t := range tables {
		response[i] = toTableResponse(t)
	}
	c.JSON(http.StatusOK, gin.H{"tables": response})
}

func (h *TableHandler) Create(c *gin.Context) {
	var req struct {
		RestaurantID string `json:"restaurantId" binding:"required,uuid"`
		TableNumber  int    `json:"tableNumber" binding:"required,min=1"`
		Name         string `json:"name"`
		Capacity     int    `json:"capacity" binding:"required,min=1"`
		Section      string `json:"section"`
		Notes        string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		respondTableValidationError(c, err)
		return
	}

	restaurantID, _ := uuid.Parse(req.RestaurantID)
	input := &usecase.CreateTableInput{
		RestaurantID: restaurantID,
		TableNumber:  req.TableNumber,
		Name:         req.Name,
		Capacity:     req.Capacity,
		Section:      req.Section,
		Notes:        req.Notes,
	}

	table, err := h.useCase.Create(c.Request.Context(), input)
	if err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"table": toTableResponse(table)})
}

func (h *TableHandler) Get(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}
	table, err := h.useCase.GetByID(c.Request.Context(), id)
	if err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"table": toTableResponse(table)})
}

func (h *TableHandler) GetByQRCode(c *gin.Context) {
	qrCode := c.Param("code")
	table, err := h.useCase.GetByQRCode(c.Request.Context(), qrCode)
	if err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"table": toTableResponse(table)})
}

func (h *TableHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	var req struct {
		TableNumber *int    `json:"tableNumber"`
		Name        *string `json:"name"`
		Capacity    *int    `json:"capacity"`
		Section     *string `json:"section"`
		Notes       *string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		respondTableValidationError(c, err)
		return
	}

	input := &usecase.UpdateTableInput{
		TableNumber: req.TableNumber,
		Name:        req.Name,
		Capacity:    req.Capacity,
		Section:     req.Section,
		Notes:       req.Notes,
	}

	table, err := h.useCase.Update(c.Request.Context(), id, input)
	if err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"table": toTableResponse(table)})
}

func (h *TableHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}
	if err := h.useCase.Delete(c.Request.Context(), id); err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "table deleted"})
}

func (h *TableHandler) UpdateStatus(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	var req struct {
		Status string `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		respondTableValidationError(c, err)
		return
	}

	table, err := h.useCase.UpdateStatus(c.Request.Context(), id, domain.TableStatus(req.Status))
	if err != nil {
		respondTableError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"table": toTableResponse(table)})
}

func (h *TableHandler) StartSession(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "session started"})
}
func (h *TableHandler) EndSession(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"message": "session ended"})
}

// DownloadQRCode generates and downloads a QR code PNG for a single table.
func (h *TableHandler) DownloadQRCode(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	// Parse optional size parameter (default 256)
	size := 256
	if sizeStr := c.Query("size"); sizeStr != "" {
		if parsed, err := strconv.Atoi(sizeStr); err == nil {
			size = parsed
		}
	}

	pngData, filename, err := h.useCase.GenerateQRCode(c.Request.Context(), id, size)
	if err != nil {
		respondTableError(c, err)
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, "image/png", pngData)
}

// DownloadAllQRCodes generates and downloads a ZIP file containing QR codes for all tables.
func (h *TableHandler) DownloadAllQRCodes(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid restaurant ID"}})
		return
	}

	// Parse optional size parameter (default 256)
	size := 256
	if sizeStr := c.Query("size"); sizeStr != "" {
		if parsed, err := strconv.Atoi(sizeStr); err == nil {
			size = parsed
		}
	}

	zipData, filename, err := h.useCase.GenerateBulkQRCodes(c.Request.Context(), restaurantID, size)
	if err != nil {
		respondTableError(c, err)
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, "application/zip", zipData)
}

// ClaimTable allows a customer to claim a table (public endpoint).
// POST /api/v1/public/tables/:id/claim
func (h *TableHandler) ClaimTable(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	var req struct {
		CustomerName string `json:"customerName"`
		PartySize    int    `json:"partySize"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		// If no body provided, use defaults
		req.PartySize = 1
	}

	if req.PartySize < 1 {
		req.PartySize = 1
	}

	input := &usecase.ClaimTableInput{
		TableID:      tableID,
		CustomerName: req.CustomerName,
		PartySize:    req.PartySize,
	}

	result, err := h.useCase.ClaimTable(c.Request.Context(), input)
	if err != nil {
		respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"table":   toTableResponse(result.Table),
		"session": result.Session,
	})
}

// WaiterRequestResponse represents a waiter request in API responses.
type WaiterRequestResponse struct {
	ID             string  `json:"id"`
	TableID        string  `json:"tableId"`
	RestaurantID   string  `json:"restaurantId"`
	Type           string  `json:"type"`
	Status         string  `json:"status"`
	Notes          *string `json:"notes,omitempty"`
	RequestedAt    string  `json:"requestedAt"`
	AcknowledgedAt *string `json:"acknowledgedAt,omitempty"`
	CompletedAt    *string `json:"completedAt,omitempty"`
	TableNumber    int     `json:"tableNumber,omitempty"`
}

func toWaiterRequestResponse(r *domain.WaiterRequest) *WaiterRequestResponse {
	resp := &WaiterRequestResponse{
		ID:           r.ID.String(),
		TableID:      r.TableID.String(),
		RestaurantID: r.RestaurantID.String(),
		Type:         string(r.Type),
		Status:       string(r.Status),
		Notes:        r.Notes,
		RequestedAt:  r.RequestedAt.Format("2006-01-02T15:04:05Z"),
	}
	if r.AcknowledgedAt != nil {
		t := r.AcknowledgedAt.Format("2006-01-02T15:04:05Z")
		resp.AcknowledgedAt = &t
	}
	if r.CompletedAt != nil {
		t := r.CompletedAt.Format("2006-01-02T15:04:05Z")
		resp.CompletedAt = &t
	}
	if r.Table != nil {
		resp.TableNumber = r.Table.TableNumber
	}
	return resp
}

// RequestWaiter creates a waiter request (public endpoint).
// POST /api/v1/public/tables/:id/request-waiter
func (h *TableHandler) RequestWaiter(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	var req struct {
		Type  string `json:"type"`
		Notes string `json:"notes"`
	}
	c.ShouldBindJSON(&req)

	// Default type is assistance
	requestType := domain.WaiterRequestTypeAssistance
	if req.Type != "" {
		requestType = domain.WaiterRequestType(req.Type)
	}

	input := &usecase.RequestWaiterInput{
		TableID: tableID,
		Type:    requestType,
		Notes:   req.Notes,
	}

	request, err := h.useCase.RequestWaiter(c.Request.Context(), input)
	if err != nil {
		respondTableError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"request": toWaiterRequestResponse(request)})
}

// CancelWaiterRequest cancels a waiter request (public endpoint).
// DELETE /api/v1/public/tables/:tableId/waiter-request
func (h *TableHandler) CancelWaiterRequest(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	// Get pending request for this table
	filter := domain.WaiterRequestFilter{
		TableID: &tableID,
	}
	status := domain.WaiterRequestStatusPending
	filter.Status = &status

	requests, err := h.useCase.ListWaiterRequests(c.Request.Context(), filter)
	if err != nil || len(requests) == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": gin.H{"code": "NOT_FOUND", "message": "no pending waiter request"}})
		return
	}

	if err := h.useCase.CancelWaiterRequest(c.Request.Context(), requests[0].ID); err != nil {
		respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "waiter request cancelled"})
}

// ListWaiterRequests lists waiter requests for a restaurant (staff endpoint).
// GET /api/v1/restaurants/:id/waiter-requests
func (h *TableHandler) ListWaiterRequests(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid restaurant ID"}})
		return
	}

	filter := domain.WaiterRequestFilter{
		RestaurantID: &restaurantID,
		Limit:        100,
	}

	// Filter by status if provided
	if statusStr := c.Query("status"); statusStr != "" {
		status := domain.WaiterRequestStatus(statusStr)
		filter.Status = &status
	}

	requests, err := h.useCase.ListWaiterRequests(c.Request.Context(), filter)
	if err != nil {
		respondTableError(c, err)
		return
	}

	var response []*WaiterRequestResponse
	for _, r := range requests {
		response = append(response, toWaiterRequestResponse(r))
	}

	c.JSON(http.StatusOK, gin.H{"requests": response})
}

// AcknowledgeWaiterRequest marks a waiter request as acknowledged (staff endpoint).
// PATCH /api/v1/waiter-requests/:id/acknowledge
func (h *TableHandler) AcknowledgeWaiterRequest(c *gin.Context) {
	requestID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid request ID"}})
		return
	}

	// Get user from context (staff who acknowledged)
	userID := uuid.Nil
	// TODO: Get from auth context

	if err := h.useCase.AcknowledgeWaiterRequest(c.Request.Context(), requestID, userID); err != nil {
		respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "request acknowledged"})
}

// CompleteWaiterRequest marks a waiter request as completed (staff endpoint).
// PATCH /api/v1/waiter-requests/:id/complete
func (h *TableHandler) CompleteWaiterRequest(c *gin.Context) {
	requestID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid request ID"}})
		return
	}

	if err := h.useCase.CompleteWaiterRequest(c.Request.Context(), requestID); err != nil {
		respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "request completed"})
}

// GetTableSession gets the active session for a table (public endpoint).
// GET /api/v1/public/tables/:id/session
func (h *TableHandler) GetTableSession(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "invalid table ID"}})
		return
	}

	session, err := h.useCase.GetActiveSession(c.Request.Context(), tableID)
	if err != nil {
		respondTableError(c, err)
		return
	}

	if session == nil {
		c.JSON(http.StatusOK, gin.H{"session": nil})
		return
	}

	c.JSON(http.StatusOK, gin.H{"session": session})
}
