package handler

import (
	"net/http"
	"strconv"

	"github.com/coffee-shop-erp/backend/internal/delivery/http/dto"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/middleware"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// TableHandler handles table management endpoints.
type TableHandler struct {
	baseHandler
	useCase        *usecase.TableUseCase
	visitSessionUC *usecase.VisitSessionUseCase
}

// NewTableHandler creates a new TableHandler.
func NewTableHandler(useCase *usecase.TableUseCase, visitSessionUC *usecase.VisitSessionUseCase, log *zap.Logger) *TableHandler {
	return &TableHandler{
		baseHandler:    newBaseHandler(log),
		useCase:        useCase,
		visitSessionUC: visitSessionUC,
	}
}

// ============================================================================
// Table CRUD Endpoints
// ============================================================================

// List godoc
// @Summary      List tables
// @Description  Get all tables with optional filters and occupancy stats
// @Tags         Tables
// @Produce      json
// @Param        status       query     string  false  "Filter by status (available, occupied, reserved, cleaning, out_of_service)"
// @Param        section      query     string  false  "Filter by section"
// @Param        location     query     string  false  "Filter by location"
// @Param        minCapacity  query     int     false  "Filter by minimum capacity"
// @Param        isActive     query     bool    false  "Filter by active status"
// @Success      200  {object}  map[string]interface{}  "Tables list with optional stats"
// @Failure      400  {object}  map[string]interface{}  "Invalid request"
// @Failure      401  {object}  map[string]interface{}  "Unauthorized"
// @Security     BearerAuth
// @Router       /api/v1/tables [get]
func (h *TableHandler) List(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	filter := domain.TableFilter{
		RestaurantID: &restaurantID,
	}

	if status := c.Query("status"); status != "" {
		s := domain.TableStatus(status)
		filter.Status = &s
	}
	if section := c.Query("section"); section != "" {
		filter.Section = &section
	}
	if location := c.Query("location"); location != "" {
		filter.Location = &location
	}
	if minCap := c.Query("minCapacity"); minCap != "" {
		if v, err := strconv.Atoi(minCap); err == nil {
			filter.MinCapacity = &v
		}
	}
	if isActive := c.Query("isActive"); isActive != "" {
		v := isActive == "true"
		filter.IsActive = &v
	}

	tables, err := h.useCase.List(c.Request.Context(), filter)
	if err != nil {
		h.log.Error("failed to list tables", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	response := gin.H{
		"tables": dto.ToTableResponses(tables),
	}

	// Include stats if no status filter applied (full listing)
	if c.Query("status") == "" {
		stats, err := h.useCase.GetTableOccupancyStats(c.Request.Context(), restaurantID)
		if err == nil {
			response["stats"] = dto.ToOccupancyStatsResponse(stats)
		}
	}

	c.JSON(http.StatusOK, response)
}

// Create godoc
// @Summary      Create a new table
// @Description  Create a new table with auto-generated QR code
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        body  body      dto.CreateTableRequest  true  "Table details"
// @Success      201   {object}  map[string]interface{}  "Created table"
// @Failure      400   {object}  map[string]interface{}  "Validation error"
// @Failure      409   {object}  map[string]interface{}  "Duplicate table number"
// @Security     BearerAuth
// @Router       /api/v1/tables [post]
func (h *TableHandler) Create(c *gin.Context) {
	var req dto.CreateTableRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	restaurantID, _ := uuid.Parse(req.RestaurantID) //nolint:errcheck

	input := &usecase.CreateTableInput{
		RestaurantID: restaurantID,
		TableNumber:  req.TableNumber,
		Name:         req.Name,
		Capacity:     req.Capacity,
		Section:      req.Section,
		Location:     req.Location,
		Notes:        req.Notes,
	}

	table, err := h.useCase.Create(c.Request.Context(), input)
	if err != nil {
		h.log.Error("failed to create table", zap.Error(err))
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"table": dto.ToTableResponse(table)})
}

// Get godoc
// @Summary      Get table details
// @Description  Get a table by ID with active session info
// @Tags         Tables
// @Produce      json
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Table with session"
// @Failure      400 {object}  map[string]interface{}  "Invalid ID"
// @Failure      404 {object}  map[string]interface{}  "Table not found"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id} [get]
func (h *TableHandler) Get(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	table, err := h.useCase.GetByID(c.Request.Context(), id)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	response := gin.H{
		"table": dto.ToTableResponse(table),
	}

	// Include active session if table is occupied
	if table.IsOccupied() {
		session, err := h.useCase.GetActiveSession(c.Request.Context(), id)
		if err == nil && session != nil {
			response["session"] = dto.ToSessionResponse(session)
		}
	}

	c.JSON(http.StatusOK, response)
}

// Update godoc
// @Summary      Update a table
// @Description  Update table details (number, capacity, location, etc.)
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                  true  "Table ID"
// @Param        body  body      dto.UpdateTableRequest  true  "Updated fields"
// @Success      200   {object}  map[string]interface{}  "Updated table"
// @Failure      400   {object}  map[string]interface{}  "Validation error"
// @Failure      404   {object}  map[string]interface{}  "Table not found"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id} [put]
func (h *TableHandler) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req dto.UpdateTableRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	input := &usecase.UpdateTableInput{
		TableNumber: req.TableNumber,
		Name:        req.Name,
		Capacity:    req.Capacity,
		Section:     req.Section,
		Location:    req.Location,
		Notes:       req.Notes,
		IsActive:    req.IsActive,
	}

	table, err := h.useCase.Update(c.Request.Context(), id, input)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"table": dto.ToTableResponse(table)})
}

// Delete godoc
// @Summary      Delete a table
// @Description  Soft-delete a table
// @Tags         Tables
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Deletion confirmation"
// @Failure      400 {object}  map[string]interface{}  "Invalid ID"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id} [delete]
func (h *TableHandler) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	if err := h.useCase.Delete(c.Request.Context(), id); err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "table deleted"})
}

// ============================================================================
// Status Management Endpoints
// ============================================================================

// UpdateStatus godoc
// @Summary      Update table status
// @Description  Change table status with transition validation
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                        true  "Table ID"
// @Param        body  body      dto.UpdateTableStatusRequest  true  "New status"
// @Success      200   {object}  map[string]interface{}        "Updated table"
// @Failure      400   {object}  map[string]interface{}        "Invalid transition"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/status [patch]
func (h *TableHandler) UpdateStatus(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req dto.UpdateTableStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, errMsgValidation, err.Error())
		return
	}

	table, err := h.useCase.UpdateStatus(c.Request.Context(), id, domain.TableStatus(req.Status))
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"table": dto.ToTableResponse(table)})
}

// OccupyTable godoc
// @Summary      Occupy a table
// @Description  Transition table to occupied and start a session
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                   true  "Table ID"
// @Param        body  body      dto.OccupyTableRequest   true  "Occupy details"
// @Success      200   {object}  map[string]interface{}   "Table and session"
// @Failure      400   {object}  map[string]interface{}   "Invalid transition"
// @Failure      409   {object}  map[string]interface{}   "Table already occupied"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/occupy [post]
func (h *TableHandler) OccupyTable(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req dto.OccupyTableRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// Allow empty body, defaults will apply
		req.PartySize = 1
	}

	input := &usecase.OccupyTableInput{
		TableID:      tableID,
		OccupiedBy:   req.OccupiedBy,
		CustomerName: req.CustomerName,
		PartySize:    req.PartySize,
	}

	if req.OrderID != nil {
		if oid, err := uuid.Parse(*req.OrderID); err == nil {
			input.OrderID = &oid
		}
	}

	result, err := h.useCase.OccupyTable(c.Request.Context(), input)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"table":   dto.ToTableResponse(result.Table),
		"session": dto.ToSessionResponse(result.Session),
	})
}

// ReleaseTable godoc
// @Summary      Release a table
// @Description  End session and transition to cleaning or available
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                    true  "Table ID"
// @Param        body  body      dto.ReleaseTableRequest   true  "Release details"
// @Success      200   {object}  map[string]interface{}    "Released table"
// @Failure      400   {object}  map[string]interface{}    "Table not occupied"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/release [post]
func (h *TableHandler) ReleaseTable(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req dto.ReleaseTableRequest
	c.ShouldBindJSON(&req) //nolint:errcheck

	needsCleaning := true
	if req.NeedsCleaning != nil {
		needsCleaning = *req.NeedsCleaning
	}

	input := &usecase.ReleaseTableInput{
		TableID:       tableID,
		TotalAmount:   req.TotalAmount,
		NeedsCleaning: needsCleaning,
	}

	table, err := h.useCase.ReleaseTable(c.Request.Context(), input)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"table": dto.ToTableResponse(table)})
}

// MarkAsClean godoc
// @Summary      Mark table as clean
// @Description  Transition a cleaning table back to available
// @Tags         Tables
// @Produce      json
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Available table"
// @Failure      400 {object}  map[string]interface{}  "Invalid transition"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/mark-clean [post]
func (h *TableHandler) MarkAsClean(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	table, err := h.useCase.MarkTableAsClean(c.Request.Context(), tableID)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"table": dto.ToTableResponse(table)})
}

// MarkForCleaning godoc
// @Summary      Mark table for cleaning
// @Description  Transition occupied table to cleaning, ending session
// @Tags         Tables
// @Produce      json
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Cleaning table"
// @Failure      400 {object}  map[string]interface{}  "Invalid transition"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/mark-cleaning [post]
func (h *TableHandler) MarkForCleaning(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	table, err := h.useCase.MarkTableForCleaning(c.Request.Context(), tableID)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"table": dto.ToTableResponse(table)})
}

// ============================================================================
// QR Code Endpoints
// ============================================================================

// DownloadQRCode godoc
// @Summary      Download table QR code
// @Description  Generate and download a QR code PNG for a table
// @Tags         Tables
// @Produce      image/png
// @Param        id    path      string  true   "Table ID"
// @Param        size  query     int     false  "QR code size in pixels (128-1024)" default(256)
// @Success      200   {file}    file    "QR code PNG"
// @Failure      400   {object}  map[string]interface{}  "Invalid ID"
// @Failure      404   {object}  map[string]interface{}  "Table not found"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/qrcode [get]
func (h *TableHandler) DownloadQRCode(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	size := 256
	if sizeStr := c.Query("size"); sizeStr != "" {
		if parsed, err := strconv.Atoi(sizeStr); err == nil {
			size = parsed
		}
	}

	pngData, filename, err := h.useCase.GenerateQRCode(c.Request.Context(), id, size)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, "image/png", pngData)
}

// DownloadAllQRCodes godoc
// @Summary      Download all QR codes as ZIP
// @Description  Generate QR codes for all tables in a restaurant as a ZIP file
// @Tags         Tables
// @Produce      application/zip
// @Param        id    path      string  true   "Restaurant ID"
// @Param        size  query     int     false  "QR code size in pixels" default(256)
// @Success      200   {file}    file    "ZIP of QR code PNGs"
// @Failure      400   {object}  map[string]interface{}  "Invalid ID"
// @Security     BearerAuth
// @Router       /api/v1/restaurants/{id}/qrcodes [get]
func (h *TableHandler) DownloadAllQRCodes(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid restaurant ID")
		return
	}

	size := 256
	if sizeStr := c.Query("size"); sizeStr != "" {
		if parsed, err := strconv.Atoi(sizeStr); err == nil {
			size = parsed
		}
	}

	zipData, filename, err := h.useCase.GenerateBulkQRCodes(c.Request.Context(), restaurantID, size)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	c.Header("Content-Disposition", "attachment; filename="+filename)
	c.Data(http.StatusOK, "application/zip", zipData)
}

// GetByQRCode godoc
// @Summary      Get table by QR code (public)
// @Description  Public endpoint for QR code scanning, returns table info
// @Tags         Public
// @Produce      json
// @Param        code  path      string  true  "QR code value"
// @Success      200   {object}  map[string]interface{}  "Table info"
// @Failure      404   {object}  map[string]interface{}  "Table not found"
// @Router       /api/v1/tables/qr/{code} [get]
func (h *TableHandler) GetByQRCode(c *gin.Context) {
	qrCode := c.Param("code")
	if qrCode == "" {
		respondError(c, http.StatusBadRequest, errMsgValidation, "QR code is required")
		return
	}

	table, err := h.useCase.GetByQRCode(c.Request.Context(), qrCode)
	if err != nil {
		respondError(c, http.StatusNotFound, errMsgNotFound, "table not found")
		return
	}
	if table.Status == domain.TableStatusOutOfService {
		c.JSON(http.StatusGone, gin.H{"error": "table_unavailable", "message": "This table is currently unavailable"})
		return
	}
	if table.Status == domain.TableStatusCleaning {
		c.JSON(http.StatusConflict, gin.H{"error": "table_cleaning", "message": "This table is being cleaned. Please wait for staff to finish."})
		return
	}

	// Create a visit session for this QR scan. The token is returned to the
	// customer and must be sent with every subsequent order request.
	var visitToken *string
	if h.visitSessionUC != nil {
		session, err := h.visitSessionUC.Create(table.ID, table.RestaurantID)
		if err != nil {
			// Non-fatal: log and continue without a token. Orders will still
			// succeed when visitSessionUC is not injected into the order handler.
			h.log.Warn("failed to create visit session", zap.Error(err))
		} else {
			visitToken = &session.Token
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"table":      dto.ToTableResponse(table),
		"visitToken": visitToken,
	})
}

// ============================================================================
// Session Endpoints
// ============================================================================

// StartSession godoc
// @Summary      Start a table session
// @Description  Occupy a table and start tracking a session
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                   true  "Table ID"
// @Param        body  body      dto.OccupyTableRequest   true  "Session details"
// @Success      200   {object}  map[string]interface{}   "Table and session"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/session [post]
func (h *TableHandler) StartSession(c *gin.Context) {
	h.OccupyTable(c)
}

// EndSession godoc
// @Summary      End a table session
// @Description  Release table and end the active session
// @Tags         Tables
// @Accept       json
// @Produce      json
// @Param        id    path      string                    true  "Table ID"
// @Param        body  body      dto.ReleaseTableRequest   true  "Release details"
// @Success      200   {object}  map[string]interface{}    "Released table"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/session [delete]
func (h *TableHandler) EndSession(c *gin.Context) {
	h.ReleaseTable(c)
}

// GetTableSession godoc
// @Summary      Get active session (public)
// @Description  Get the active session for a table
// @Tags         Public
// @Produce      json
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Active session or null"
// @Router       /public/tables/{id}/session [get]
func (h *TableHandler) GetTableSession(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	session, err := h.useCase.GetActiveSession(c.Request.Context(), tableID)
	if err != nil || session == nil {
		c.JSON(http.StatusOK, gin.H{"session": nil})
		return
	}

	c.JSON(http.StatusOK, gin.H{"session": dto.ToSessionResponse(session)})
}

// GetSessions godoc
// @Summary      Get table session history
// @Description  Get past sessions for a table with pagination
// @Tags         Tables
// @Produce      json
// @Param        id      path      string  true   "Table ID"
// @Param        limit   query     int     false  "Limit (default 20, max 100)"
// @Param        offset  query     int     false  "Offset"
// @Success      200     {object}  map[string]interface{}  "Sessions list"
// @Security     BearerAuth
// @Router       /api/v1/tables/{id}/sessions [get]
func (h *TableHandler) GetSessions(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	limit := 20
	if l := c.Query("limit"); l != "" {
		if parsed, err := strconv.Atoi(l); err == nil && parsed > 0 && parsed <= 100 {
			limit = parsed
		}
	}

	offset := 0
	if o := c.Query("offset"); o != "" {
		if parsed, err := strconv.Atoi(o); err == nil && parsed >= 0 {
			offset = parsed
		}
	}

	filter := domain.SessionFilter{
		TableID: &tableID,
		Limit:   limit,
		Offset:  offset,
	}

	sessions, total, err := h.useCase.ListSessions(c.Request.Context(), filter)
	if err != nil {
		h.log.Error("failed to list sessions", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"sessions": dto.ToSessionResponses(sessions),
		"total":    total,
	})
}

// ============================================================================
// Analytics Endpoints
// ============================================================================

// GetStats godoc
// @Summary      Get table occupancy statistics
// @Description  Get real-time occupancy stats and average session duration
// @Tags         Tables
// @Produce      json
// @Success      200 {object}  map[string]interface{}  "Occupancy stats"
// @Failure      400 {object}  map[string]interface{}  "Invalid restaurant"
// @Security     BearerAuth
// @Router       /api/v1/tables/stats [get]
func (h *TableHandler) GetStats(c *gin.Context) {
	restaurantID, err := getRestaurantIDFromContext(c)
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidRestaurant, err.Error())
		return
	}

	stats, err := h.useCase.GetTableOccupancyStats(c.Request.Context(), restaurantID)
	if err != nil {
		h.log.Error("failed to get occupancy stats", zap.Error(err))
		respondError(c, http.StatusInternalServerError, errMsgInternalError, err.Error())
		return
	}

	c.JSON(http.StatusOK, gin.H{"stats": dto.ToOccupancyStatsResponse(stats)})
}

// ============================================================================
// Public Table Endpoints (Customer-facing)
// ============================================================================

// ClaimTable godoc
// @Summary      Claim a table (public)
// @Description  Customer claims a table after scanning QR code
// @Tags         Public
// @Accept       json
// @Produce      json
// @Param        id    path      string  true  "Table ID"
// @Param        body  body      object  true  "Claim details"
// @Success      200   {object}  map[string]interface{}  "Table and session"
// @Failure      400   {object}  map[string]interface{}  "Table not available"
// @Router       /public/tables/{id}/claim [post]
func (h *TableHandler) ClaimTable(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req struct {
		CustomerName string `json:"customerName"`
		PartySize    int    `json:"partySize"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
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
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"table":   dto.ToTableResponse(result.Table),
		"session": dto.ToSessionResponse(result.Session),
	})
}

// ============================================================================
// Waiter Request Endpoints
// ============================================================================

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

// RequestWaiter godoc
// @Summary      Request waiter (public)
// @Description  Customer requests waiter assistance from a table
// @Tags         Public
// @Accept       json
// @Produce      json
// @Param        id    path      string  true  "Table ID"
// @Param        body  body      object  true  "Request details"
// @Success      201   {object}  map[string]interface{}  "Waiter request"
// @Router       /public/tables/{id}/request-waiter [post]
func (h *TableHandler) RequestWaiter(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	var req struct {
		Type  string `json:"type"`
		Notes string `json:"notes"`
	}
	c.ShouldBindJSON(&req) //nolint:errcheck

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
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusCreated, gin.H{"request": toWaiterRequestResponse(request)})
}

// CancelWaiterRequest godoc
// @Summary      Cancel waiter request (public)
// @Description  Customer cancels a pending waiter request
// @Tags         Public
// @Param        id  path      string  true  "Table ID"
// @Success      200 {object}  map[string]interface{}  "Cancellation confirmation"
// @Failure      404 {object}  map[string]interface{}  "No pending request"
// @Router       /public/tables/{id}/waiter-request [delete]
func (h *TableHandler) CancelWaiterRequest(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	status := domain.WaiterRequestStatusPending
	filter := domain.WaiterRequestFilter{
		TableID: &tableID,
		Status:  &status,
	}

	requests, err := h.useCase.ListWaiterRequests(c.Request.Context(), filter)
	if err != nil || len(requests) == 0 {
		respondError(c, http.StatusNotFound, errMsgNotFound, "no pending waiter request")
		return
	}

	if err := h.useCase.CancelWaiterRequest(c.Request.Context(), requests[0].ID); err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "waiter request canceled"})
}

// GetWaiterRequestStatus godoc
// @Summary      Get current waiter request status for a table
// @Description  Returns the current pending/acknowledged waiter request for a table (public, no auth)
// @Tags         Tables
// @Produce      json
// @Param        id  path  string  true  "Table ID"
// @Success      200 {object} map[string]interface{} "Waiter request status"
// @Router       /public/tables/{id}/waiter-request [get]
func (h *TableHandler) GetWaiterRequestStatus(c *gin.Context) {
	tableID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid table ID")
		return
	}

	request, _ := h.useCase.GetPendingWaiterRequest(c.Request.Context(), tableID) //nolint:errcheck
	if request == nil {
		c.JSON(http.StatusOK, gin.H{"request": nil})
		return
	}

	c.JSON(http.StatusOK, gin.H{"request": request})
}

// ListWaiterRequests godoc
// @Summary      List waiter requests
// @Description  Get waiter requests for a restaurant
// @Tags         Tables
// @Produce      json
// @Param        id      path      string  true   "Restaurant ID"
// @Param        status  query     string  false  "Filter by status"
// @Success      200     {object}  map[string]interface{}  "Waiter requests"
// @Security     BearerAuth
// @Router       /api/v1/restaurants/{id}/waiter-requests [get]
func (h *TableHandler) ListWaiterRequests(c *gin.Context) {
	restaurantID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid restaurant ID")
		return
	}

	filter := domain.WaiterRequestFilter{
		RestaurantID: &restaurantID,
		Limit:        100,
	}

	if statusStr := c.Query("status"); statusStr != "" {
		status := domain.WaiterRequestStatus(statusStr)
		filter.Status = &status
	}

	requests, err := h.useCase.ListWaiterRequests(c.Request.Context(), filter)
	if err != nil {
		h.respondTableError(c, err)
		return
	}

	var response []*WaiterRequestResponse
	for _, r := range requests {
		response = append(response, toWaiterRequestResponse(r))
	}

	c.JSON(http.StatusOK, gin.H{"requests": response})
}

// AcknowledgeWaiterRequest godoc
// @Summary      Acknowledge waiter request
// @Description  Staff acknowledges a waiter request
// @Tags         Tables
// @Param        id  path      string  true  "Request ID"
// @Success      200 {object}  map[string]interface{}  "Acknowledgement confirmation"
// @Security     BearerAuth
// @Router       /api/v1/waiter-requests/{id}/acknowledge [patch]
func (h *TableHandler) AcknowledgeWaiterRequest(c *gin.Context) {
	requestID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid request ID")
		return
	}

	user, ok := middleware.GetUserFromContext(c)
	if !ok {
		respondError(c, http.StatusUnauthorized, "UNAUTHORIZED", "user not found in context")
		return
	}

	if err := h.useCase.AcknowledgeWaiterRequest(c.Request.Context(), requestID, user.ID); err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "request acknowledged"})
}

// CompleteWaiterRequest godoc
// @Summary      Complete waiter request
// @Description  Staff marks a waiter request as completed
// @Tags         Tables
// @Param        id  path      string  true  "Request ID"
// @Success      200 {object}  map[string]interface{}  "Completion confirmation"
// @Security     BearerAuth
// @Router       /api/v1/waiter-requests/{id}/complete [patch]
func (h *TableHandler) CompleteWaiterRequest(c *gin.Context) {
	requestID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		respondError(c, http.StatusBadRequest, errMsgInvalidID, "invalid request ID")
		return
	}

	if err := h.useCase.CompleteWaiterRequest(c.Request.Context(), requestID); err != nil {
		h.respondTableError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "request completed"})
}

// ============================================================================
// Error Handling
// ============================================================================

// respondTableError maps use case errors to appropriate HTTP responses.
func (h *TableHandler) respondTableError(c *gin.Context, err error) {
	h.log.Error("table handler error", zap.Error(err))

	if appErr := errors.GetAppError(err); appErr != nil {
		c.JSON(appErr.HTTPStatus, gin.H{
			"error": gin.H{
				"code":    appErr.Code,
				"message": appErr.Message,
			},
		})
		return
	}

	c.JSON(http.StatusInternalServerError, gin.H{
		"error": gin.H{
			"code":    errMsgInternalError,
			"message": err.Error(),
		},
	})
}
