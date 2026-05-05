package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// ClaimHandler handles claim endpoints.
type ClaimHandler struct {
	baseHandler
	useCase *usecase.ClaimUseCase
}

// NewClaimHandler creates a new ClaimHandler.
func NewClaimHandler(useCase *usecase.ClaimUseCase, log *zap.Logger) *ClaimHandler {
	return &ClaimHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

// -- Response types --

type claimResponse struct {
	ID              string              `json:"id"`
	RestaurantID    string              `json:"restaurantId"`
	OrderID         *string             `json:"orderId,omitempty"`
	MenuItemID      *string             `json:"menuItemId,omitempty"`
	MenuItemName    string              `json:"menuItemName,omitempty"`
	ClaimType       string              `json:"claimType"`
	Category        string              `json:"category"`
	Priority        string              `json:"priority"`
	Status          string              `json:"status"`
	CustomerName    string              `json:"customerName"`
	CustomerEmail   string              `json:"customerEmail"`
	CustomerPhone   string              `json:"customerPhone"`
	Title           string              `json:"title"`
	Description     string              `json:"description"`
	Images          []string            `json:"images"`
	AssignedToID    *string             `json:"assignedToId,omitempty"`
	AssignedToName  string              `json:"assignedToName,omitempty"`
	ResolvedAt      *string             `json:"resolvedAt,omitempty"`
	ResolutionNotes string              `json:"resolutionNotes,omitempty"`
	OrderNumber     string              `json:"orderNumber,omitempty"`
	CreatedAt       string              `json:"createdAt"`
	UpdatedAt       string              `json:"updatedAt"`
	Responses       []claimResponseItem `json:"responses,omitempty"`
}

type claimResponseItem struct {
	ID         string `json:"id"`
	ClaimID    string `json:"claimId"`
	UserID     string `json:"userId"`
	UserName   string `json:"userName"`
	Message    string `json:"message"`
	IsInternal bool   `json:"isInternal"`
	CreatedAt  string `json:"createdAt"`
}

func toClaimResponse(c *domain.Claim) claimResponse {
	resp := claimResponse{
		ID:              c.ID.String(),
		RestaurantID:    c.RestaurantID.String(),
		ClaimType:       string(c.ClaimType),
		Category:        string(c.Category),
		Priority:        string(c.Priority),
		Status:          string(c.Status),
		CustomerName:    c.CustomerName,
		CustomerEmail:   c.CustomerEmail,
		CustomerPhone:   c.CustomerPhone,
		Title:           c.Title,
		Description:     c.Description,
		Images:          c.Images,
		AssignedToName:  c.AssignedToName,
		ResolutionNotes: c.ResolutionNotes,
		OrderNumber:     c.OrderNumber,
		CreatedAt:       c.CreatedAt.Format("2006-01-02T15:04:05Z"),
		UpdatedAt:       c.UpdatedAt.Format("2006-01-02T15:04:05Z"),
	}

	if resp.Images == nil {
		resp.Images = []string{}
	}

	if c.OrderID != nil {
		s := c.OrderID.String()
		resp.OrderID = &s
	}
	if c.MenuItemID != nil {
		s := c.MenuItemID.String()
		resp.MenuItemID = &s
	}
	resp.MenuItemName = c.MenuItemName
	if c.AssignedToID != nil {
		s := c.AssignedToID.String()
		resp.AssignedToID = &s
	}
	if c.ResolvedAt != nil {
		s := c.ResolvedAt.Format("2006-01-02T15:04:05Z")
		resp.ResolvedAt = &s
	}

	for _, r := range c.Responses {
		resp.Responses = append(resp.Responses, claimResponseItem{
			ID:         r.ID.String(),
			ClaimID:    r.ClaimID.String(),
			UserID:     r.UserID.String(),
			UserName:   r.UserName,
			Message:    r.Message,
			IsInternal: r.IsInternal,
			CreatedAt:  r.CreatedAt.Format("2006-01-02T15:04:05Z"),
		})
	}

	return resp
}

// -- Request types --

type createClaimRequest struct {
	RestaurantID  string   `json:"restaurantId" binding:"required"`
	OrderID       *string  `json:"orderId"`
	MenuItemID    *string  `json:"menuItemId"`
	MenuItemName  string   `json:"menuItemName"`
	ClaimType     string   `json:"claimType" binding:"required"`
	Category      string   `json:"category" binding:"required"`
	Priority      string   `json:"priority"`
	CustomerName  string   `json:"customerName"`
	CustomerEmail string   `json:"customerEmail"`
	CustomerPhone string   `json:"customerPhone"`
	Title         string   `json:"title" binding:"required"`
	Description   string   `json:"description" binding:"required"`
	Images        []string `json:"images"`
}

type updateStatusRequest struct {
	Status string `json:"status" binding:"required"`
}

type assignRequest struct {
	UserID string `json:"userId" binding:"required"`
}

type resolveRequest struct {
	Notes string `json:"notes"`
}

type addResponseRequest struct {
	Message    string `json:"message" binding:"required"`
	IsInternal bool   `json:"isInternal"`
}

// -- Handlers --

// Create handles POST /api/v1/claims (public - customers can submit)
func (h *ClaimHandler) Create(c *gin.Context) {
	var req createClaimRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	restaurantID, err := uuid.Parse(req.RestaurantID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid restaurantId"})
		return
	}

	claim := &domain.Claim{
		RestaurantID:  restaurantID,
		ClaimType:     domain.ClaimType(req.ClaimType),
		Category:      domain.ClaimCategory(req.Category),
		Priority:      domain.ClaimPriority(req.Priority),
		CustomerName:  req.CustomerName,
		CustomerEmail: req.CustomerEmail,
		CustomerPhone: req.CustomerPhone,
		Title:         req.Title,
		Description:   req.Description,
		Images:        req.Images,
	}

	if req.OrderID != nil {
		orderID, err := uuid.Parse(*req.OrderID)
		if err == nil {
			claim.OrderID = &orderID
		}
	}

	if req.MenuItemID != nil {
		menuItemID, err := uuid.Parse(*req.MenuItemID)
		if err == nil {
			claim.MenuItemID = &menuItemID
			claim.MenuItemName = req.MenuItemName
		}
	}

	if err := h.useCase.Create(c.Request.Context(), claim); err != nil {
		h.log.Error("failed to create claim", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create claim"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"claim": toClaimResponse(claim)})
}

// List handles GET /api/v1/claims
func (h *ClaimHandler) List(c *gin.Context) {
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

	filter := domain.ClaimFilter{
		RestaurantID: &restaurantID,
	}

	if s := c.Query("status"); s != "" {
		status := domain.ClaimStatus(s)
		filter.Status = &status
	}
	if p := c.Query("priority"); p != "" {
		priority := domain.ClaimPriority(p)
		filter.Priority = &priority
	}
	if t := c.Query("claimType"); t != "" {
		claimType := domain.ClaimType(t)
		filter.ClaimType = &claimType
	}
	if cat := c.Query("category"); cat != "" {
		category := domain.ClaimCategory(cat)
		filter.Category = &category
	}
	if search := c.Query("search"); search != "" {
		filter.Search = search
	}

	if l, convErr := strconv.Atoi(c.DefaultQuery("limit", "20")); convErr == nil {
		filter.Limit = l
	}
	if o, convErr := strconv.Atoi(c.DefaultQuery("offset", "0")); convErr == nil {
		filter.Offset = o
	}

	claims, total, err := h.useCase.List(c.Request.Context(), filter)
	if err != nil {
		h.log.Error("failed to list claims", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list claims"})
		return
	}

	var items []claimResponse
	for _, claim := range claims {
		items = append(items, toClaimResponse(claim))
	}
	if items == nil {
		items = []claimResponse{}
	}

	c.JSON(http.StatusOK, gin.H{
		"claims": items,
		"total":  total,
		"limit":  filter.Limit,
		"offset": filter.Offset,
	})
}

// Get handles GET /api/v1/claims/:id
func (h *ClaimHandler) Get(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	claim, err := h.useCase.GetByID(c.Request.Context(), id)
	if err != nil {
		if errors.Is(err, domain.ErrClaimNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "claim not found"})
			return
		}
		h.log.Error("failed to get claim", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get claim"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"claim": toClaimResponse(claim)})
}

// UpdateStatus handles PATCH /api/v1/claims/:id/status
func (h *ClaimHandler) UpdateStatus(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	var req updateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	if err := h.useCase.UpdateStatus(c.Request.Context(), id, domain.ClaimStatus(req.Status)); err != nil {
		if errors.Is(err, domain.ErrClaimNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "claim not found"})
			return
		}
		h.log.Error("failed to update claim status", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update status"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "status updated"})
}

// Assign handles POST /api/v1/claims/:id/assign
func (h *ClaimHandler) Assign(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	var req assignRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	userID, err := uuid.Parse(req.UserID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid userId"})
		return
	}

	if err := h.useCase.Assign(c.Request.Context(), id, userID); err != nil {
		if errors.Is(err, domain.ErrClaimNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "claim not found"})
			return
		}
		h.log.Error("failed to assign claim", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to assign claim"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "claim assigned"})
}

// Resolve handles POST /api/v1/claims/:id/resolve
func (h *ClaimHandler) Resolve(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	var req resolveRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	if err := h.useCase.Resolve(c.Request.Context(), id, req.Notes); err != nil {
		if errors.Is(err, domain.ErrClaimNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "claim not found"})
			return
		}
		h.log.Error("failed to resolve claim", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to resolve claim"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "claim resolved"})
}

// AddResponse handles POST /api/v1/claims/:id/responses
func (h *ClaimHandler) AddResponse(c *gin.Context) {
	claimID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	var req addResponseRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
		return
	}

	userID, ok := middleware.GetUserIDFromContext(c)
	if !ok || userID == uuid.Nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "user not authenticated"})
		return
	}

	resp := &domain.ClaimResponse{
		ClaimID:    claimID,
		UserID:     userID,
		Message:    req.Message,
		IsInternal: req.IsInternal,
	}

	if err := h.useCase.AddResponse(c.Request.Context(), resp); err != nil {
		h.log.Error("failed to add claim response", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to add response"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"response": claimResponseItem{
			ID:         resp.ID.String(),
			ClaimID:    resp.ClaimID.String(),
			UserID:     resp.UserID.String(),
			Message:    resp.Message,
			IsInternal: resp.IsInternal,
			CreatedAt:  resp.CreatedAt.Format("2006-01-02T15:04:05Z"),
		},
	})
}

// Delete handles DELETE /api/v1/claims/:id
func (h *ClaimHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid claim id"})
		return
	}

	if err := h.useCase.Delete(c.Request.Context(), id); err != nil {
		if errors.Is(err, domain.ErrClaimNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "claim not found"})
			return
		}
		h.log.Error("failed to delete claim", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete claim"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "claim deleted"})
}

// GetStats handles GET /api/v1/claims/stats
func (h *ClaimHandler) GetStats(c *gin.Context) {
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

	stats, err := h.useCase.GetStats(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get claim stats", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get stats"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"stats": stats})
}
