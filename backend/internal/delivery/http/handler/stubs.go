// Package handler contains stub implementations for handlers.
// These are placeholder implementations that need to be completed.
package handler

import (
	"context"
	"net/http"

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

	categoryID, _ := uuid.Parse(req.CategoryID) //nolint:errcheck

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

// TableHandler, NewTableHandler, and all table-related methods are now in table_handler.go
