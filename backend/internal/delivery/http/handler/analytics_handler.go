package handler

import (
	"fmt"
	"net/http"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// AnalyticsHandler handles analytics endpoints.
type AnalyticsHandler struct {
	baseHandler
	useCase *usecase.AnalyticsUseCase
}

// NewAnalyticsHandler creates a new AnalyticsHandler.
func NewAnalyticsHandler(useCase *usecase.AnalyticsUseCase, log *zap.Logger) *AnalyticsHandler {
	return &AnalyticsHandler{baseHandler: newBaseHandler(log), useCase: useCase}
}

// analyticsResponse represents the JSON response for dashboard analytics.
type analyticsResponse struct {
	TotalRevenue      int64   `json:"totalRevenue"`
	TotalOrders       int     `json:"totalOrders"`
	AverageOrderValue int64   `json:"averageOrderValue"`
	CompletedOrders   int     `json:"completedOrders"`
	CancelledOrders   int     `json:"cancelledOrders"`

	TotalTableSessions int     `json:"totalTableSessions"`
	AverageSessionTime int     `json:"averageSessionTime"`
	TableOccupancyRate float64 `json:"tableOccupancyRate"`
	TotalTables        int     `json:"totalTables"`

	TopSellingItems   []topSellingItemResponse  `json:"topSellingItems"`
	CategoryBreakdown []categoryRevenueResponse `json:"categoryBreakdown"`
	RevenueByDay      []revenueByDayResponse    `json:"revenueByDay"`
	RevenueByHour     []revenueByHourResponse   `json:"revenueByHour"`
	PeakHours         []peakHourResponse        `json:"peakHours"`

	PreviousPeriodRevenue *int64   `json:"previousPeriodRevenue,omitempty"`
	RevenueGrowth         *float64 `json:"revenueGrowth,omitempty"`
}

type topSellingItemResponse struct {
	MenuItemID   string `json:"menuItemId"`
	MenuItemName string `json:"menuItemName"`
	Category     string `json:"category"`
	QuantitySold int    `json:"quantitySold"`
	Revenue      int64  `json:"revenue"`
}

type categoryRevenueResponse struct {
	Category string `json:"category"`
	Revenue  int64  `json:"revenue"`
	Orders   int    `json:"orders"`
}

type revenueByDayResponse struct {
	Date    string `json:"date"`
	Revenue int64  `json:"revenue"`
	Orders  int    `json:"orders"`
}

type revenueByHourResponse struct {
	Hour    int   `json:"hour"`
	Revenue int64 `json:"revenue"`
	Orders  int   `json:"orders"`
}

type peakHourResponse struct {
	Hour       int `json:"hour"`
	OrderCount int `json:"orderCount"`
}

func toAnalyticsResponse(a *domain.DashboardAnalytics) analyticsResponse {
	resp := analyticsResponse{
		TotalRevenue:       a.TotalRevenue,
		TotalOrders:        a.TotalOrders,
		AverageOrderValue:  a.AverageOrderValue,
		CompletedOrders:    a.CompletedOrders,
		CancelledOrders:    a.CancelledOrders,
		TotalTableSessions: a.TotalTableSessions,
		AverageSessionTime: a.AverageSessionTime,
		TableOccupancyRate: a.TableOccupancyRate,
		TotalTables:        a.TotalTables,

		PreviousPeriodRevenue: a.PreviousPeriodRevenue,
		RevenueGrowth:         a.RevenueGrowth,
	}

	resp.TopSellingItems = make([]topSellingItemResponse, len(a.TopSellingItems))
	for i, item := range a.TopSellingItems {
		resp.TopSellingItems[i] = topSellingItemResponse{
			MenuItemID:   item.MenuItemID.String(),
			MenuItemName: item.MenuItemName,
			Category:     item.Category,
			QuantitySold: item.QuantitySold,
			Revenue:      item.Revenue,
		}
	}

	resp.CategoryBreakdown = make([]categoryRevenueResponse, len(a.CategoryBreakdown))
	for i, cat := range a.CategoryBreakdown {
		resp.CategoryBreakdown[i] = categoryRevenueResponse{
			Category: cat.Category,
			Revenue:  cat.Revenue,
			Orders:   cat.Orders,
		}
	}

	resp.RevenueByDay = make([]revenueByDayResponse, len(a.RevenueByDay))
	for i, day := range a.RevenueByDay {
		resp.RevenueByDay[i] = revenueByDayResponse{
			Date:    day.Date.Format("2006-01-02"),
			Revenue: day.Revenue,
			Orders:  day.Orders,
		}
	}

	resp.RevenueByHour = make([]revenueByHourResponse, len(a.RevenueByHour))
	for i, hour := range a.RevenueByHour {
		resp.RevenueByHour[i] = revenueByHourResponse{
			Hour:    hour.Hour,
			Revenue: hour.Revenue,
			Orders:  hour.Orders,
		}
	}

	resp.PeakHours = make([]peakHourResponse, len(a.PeakHours))
	for i, peak := range a.PeakHours {
		resp.PeakHours[i] = peakHourResponse{
			Hour:       peak.Hour,
			OrderCount: peak.OrderCount,
		}
	}

	return resp
}

// GetDashboardAnalytics handles GET /api/v1/analytics/dashboard
func (h *AnalyticsHandler) GetDashboardAnalytics(c *gin.Context) {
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

	startDateStr := c.Query("startDate")
	endDateStr := c.Query("endDate")

	startDate, err := time.Parse("2006-01-02", startDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{
			"code":    "INVALID_START_DATE",
			"message": "startDate must be in YYYY-MM-DD format",
		}})
		return
	}

	endDate, err := time.Parse("2006-01-02", endDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{
			"code":    "INVALID_END_DATE",
			"message": "endDate must be in YYYY-MM-DD format",
		}})
		return
	}

	// End date should be end of day
	endDate = endDate.Add(24 * time.Hour)

	analytics, err := h.useCase.GetDashboardAnalytics(
		c.Request.Context(), restaurantID, startDate, endDate)
	if err != nil {
		h.log.Error("failed to get dashboard analytics", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get analytics"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"analytics": toAnalyticsResponse(analytics)})
}

// ExportOrders handles GET /api/v1/analytics/export/orders
func (h *AnalyticsHandler) ExportOrders(c *gin.Context) {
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

	startDateStr := c.Query("startDate")
	endDateStr := c.Query("endDate")

	startDate, err := time.Parse("2006-01-02", startDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{
			"code":    "INVALID_START_DATE",
			"message": "startDate must be in YYYY-MM-DD format",
		}})
		return
	}

	endDate, err := time.Parse("2006-01-02", endDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{
			"code":    "INVALID_END_DATE",
			"message": "endDate must be in YYYY-MM-DD format",
		}})
		return
	}

	endDate = endDate.Add(24 * time.Hour)

	csvData, err := h.useCase.ExportOrders(
		c.Request.Context(), restaurantID, startDate, endDate)
	if err != nil {
		h.log.Error("failed to export orders", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to export orders"})
		return
	}

	filename := fmt.Sprintf("orders_%s_to_%s.csv", startDateStr, endDateStr)
	c.Header("Content-Type", "text/csv")
	c.Header("Content-Disposition", fmt.Sprintf("attachment; filename=%s", filename))
	c.Data(http.StatusOK, "text/csv", csvData)
}
