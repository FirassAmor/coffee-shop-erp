package dto

import (
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/usecase"
)

// ============================================================================
// Table Request DTOs
// ============================================================================

// CreateTableRequest represents the request body for creating a table.
type CreateTableRequest struct {
	RestaurantID string `json:"restaurantId" binding:"required,uuid"`
	TableNumber  int    `json:"tableNumber" binding:"required,min=1"`
	Name         string `json:"name"`
	Capacity     int    `json:"capacity" binding:"required,min=1"`
	Section      string `json:"section"`
	Location     string `json:"location"`
	Notes        string `json:"notes"`
}

// UpdateTableRequest represents the request body for updating a table.
type UpdateTableRequest struct {
	TableNumber *int    `json:"tableNumber" binding:"omitempty,min=1"`
	Name        *string `json:"name"`
	Capacity    *int    `json:"capacity" binding:"omitempty,min=1"`
	Section     *string `json:"section"`
	Location    *string `json:"location"`
	Notes       *string `json:"notes"`
	IsActive    *bool   `json:"isActive"`
}

// UpdateTableStatusRequest represents the request body for updating table status.
type UpdateTableStatusRequest struct {
	Status string `json:"status" binding:"required"`
}

// OccupyTableRequest represents the request body for occupying a table.
type OccupyTableRequest struct {
	OrderID      *string `json:"orderId"`
	OccupiedBy   string  `json:"occupiedBy"`
	CustomerName string  `json:"customerName"`
	PartySize    int     `json:"partySize"`
}

// ReleaseTableRequest represents the request body for releasing a table.
type ReleaseTableRequest struct {
	TotalAmount   int64 `json:"totalAmount"`
	NeedsCleaning *bool `json:"needsCleaning"`
}

// ============================================================================
// Table Response DTOs
// ============================================================================

// TableResponse represents a table in API responses.
type TableResponse struct {
	ID              string  `json:"id"`
	RestaurantID    string  `json:"restaurantId"`
	TableNumber     int     `json:"tableNumber"`
	Name            *string `json:"name,omitempty"`
	QRCode          string  `json:"qrCode"`
	Capacity        int     `json:"capacity"`
	Status          string  `json:"status"`
	Section         *string `json:"section,omitempty"`
	Location        *string `json:"location,omitempty"`
	CurrentOrderID  *string `json:"currentOrderId,omitempty"`
	OccupiedAt      *string `json:"occupiedAt,omitempty"`
	OccupiedBy      *string `json:"occupiedBy,omitempty"`
	IsActive        bool    `json:"isActive"`
	Notes           *string `json:"notes,omitempty"`
	CreatedAt       string  `json:"createdAt"`
	UpdatedAt       string  `json:"updatedAt"`
}

// SessionResponse represents a table session in API responses.
type SessionResponse struct {
	ID              string  `json:"id"`
	TableID         string  `json:"tableId"`
	RestaurantID    *string `json:"restaurantId,omitempty"`
	OrderID         *string `json:"orderId,omitempty"`
	CustomerName    *string `json:"customerName,omitempty"`
	PartySize       int     `json:"partySize"`
	StartedAt       string  `json:"startedAt"`
	EndedAt         *string `json:"endedAt,omitempty"`
	DurationMinutes *int    `json:"durationMinutes,omitempty"`
	TotalAmount     *int64  `json:"totalAmount,omitempty"`
	Status          string  `json:"status"`
	CreatedAt       string  `json:"createdAt"`
}

// OccupancyStatsResponse represents table occupancy statistics.
type OccupancyStatsResponse struct {
	TotalTables        int     `json:"totalTables"`
	OccupiedTables     int     `json:"occupiedTables"`
	AvailableTables    int     `json:"availableTables"`
	ReservedTables     int     `json:"reservedTables"`
	CleaningTables     int     `json:"cleaningTables"`
	OutOfServiceTables int     `json:"outOfServiceTables"`
	OccupancyRate      float64 `json:"occupancyRate"`
	AvgSessionMinutes  float64 `json:"avgSessionMinutes"`
}

// ============================================================================
// Converter Functions
// ============================================================================

const timeFormat = "2006-01-02T15:04:05Z"

// ToTableResponse converts a domain table to API response.
func ToTableResponse(t *domain.Table) *TableResponse {
	if t == nil {
		return nil
	}

	resp := &TableResponse{
		ID:           t.ID.String(),
		RestaurantID: t.RestaurantID.String(),
		TableNumber:  t.TableNumber,
		Name:         t.Name,
		QRCode:       t.QRCode,
		Capacity:     t.Capacity,
		Status:       string(t.Status),
		Section:      t.Section,
		Location:     t.Location,
		OccupiedBy:   t.OccupiedBy,
		IsActive:     t.IsActive,
		Notes:        t.Notes,
		CreatedAt:    t.CreatedAt.Format(timeFormat),
		UpdatedAt:    t.UpdatedAt.Format(timeFormat),
	}

	if t.CurrentOrderID != nil {
		orderID := t.CurrentOrderID.String()
		resp.CurrentOrderID = &orderID
	}

	if t.OccupiedAt != nil {
		occupied := t.OccupiedAt.Format(timeFormat)
		resp.OccupiedAt = &occupied
	}

	return resp
}

// ToTableResponses converts a slice of domain tables to API responses.
func ToTableResponses(tables []*domain.Table) []*TableResponse {
	result := make([]*TableResponse, len(tables))
	for i, t := range tables {
		result[i] = ToTableResponse(t)
	}
	return result
}

// ToSessionResponse converts a domain table session to API response.
func ToSessionResponse(s *domain.TableSession) *SessionResponse {
	if s == nil {
		return nil
	}

	resp := &SessionResponse{
		ID:              s.ID.String(),
		TableID:         s.TableID.String(),
		CustomerName:    s.CustomerName,
		PartySize:       s.PartySize,
		StartedAt:       s.StartedAt.Format(timeFormat),
		DurationMinutes: s.DurationMinutes,
		TotalAmount:     s.TotalAmount,
		Status:          string(s.Status),
		CreatedAt:       s.CreatedAt.Format(timeFormat),
	}

	if s.RestaurantID != nil {
		rid := s.RestaurantID.String()
		resp.RestaurantID = &rid
	}

	if s.OrderID != nil {
		oid := s.OrderID.String()
		resp.OrderID = &oid
	}

	if s.EndedAt != nil {
		ended := s.EndedAt.Format(timeFormat)
		resp.EndedAt = &ended
	}

	return resp
}

// ToSessionResponses converts a slice of domain sessions to API responses.
func ToSessionResponses(sessions []*domain.TableSession) []*SessionResponse {
	result := make([]*SessionResponse, len(sessions))
	for i, s := range sessions {
		result[i] = ToSessionResponse(s)
	}
	return result
}

// ToOccupancyStatsResponse converts use case stats to API response.
func ToOccupancyStatsResponse(stats *usecase.TableOccupancyStats) *OccupancyStatsResponse {
	if stats == nil {
		return nil
	}

	return &OccupancyStatsResponse{
		TotalTables:        stats.TotalTables,
		OccupiedTables:     stats.OccupiedTables,
		AvailableTables:    stats.AvailableTables,
		ReservedTables:     stats.ReservedTables,
		CleaningTables:     stats.CleaningTables,
		OutOfServiceTables: stats.OutOfServiceTables,
		OccupancyRate:      stats.OccupancyRate,
		AvgSessionMinutes:  stats.AvgSessionMinutes,
	}
}

