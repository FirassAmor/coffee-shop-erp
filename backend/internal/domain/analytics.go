package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// DateRangeInput for analytics queries.
type DateRangeInput struct {
	RestaurantID uuid.UUID
	StartDate    time.Time
	EndDate      time.Time
}

// DashboardAnalytics contains comprehensive dashboard metrics.
type DashboardAnalytics struct {
	// Revenue metrics (cents)
	TotalRevenue      int64 `db:"total_revenue"`
	TotalOrders       int   `db:"total_orders"`
	AverageOrderValue int64 `db:"avg_order_value"`
	CompletedOrders   int   `db:"completed_orders"`
	CancelledOrders   int   `db:"cancelled_orders"` //nolint:misspell // API/DB compatibility

	// Table metrics
	TotalTableSessions int     `db:"-"`
	AverageSessionTime int     `db:"-"` // minutes
	TableOccupancyRate float64 `db:"-"` // percentage
	TotalTables        int     `db:"-"`

	// Product metrics
	TopSellingItems   []*TopSellingItem  `db:"-"`
	CategoryBreakdown []*CategoryRevenue `db:"-"`

	// Time-based metrics
	RevenueByDay  []*RevenueByDay  `db:"-"`
	RevenueByHour []*RevenueByHour `db:"-"`
	PeakHours     []*PeakHour      `db:"-"`

	// Comparison (optional)
	PreviousPeriodRevenue *int64   `db:"-"`
	RevenueGrowth         *float64 `db:"-"` // percentage
}

// TopSellingItem represents a best-selling menu item.
type TopSellingItem struct {
	MenuItemID   uuid.UUID `db:"menu_item_id"`
	MenuItemName string    `db:"menu_item_name"`
	Category     string    `db:"category"`
	QuantitySold int       `db:"quantity_sold"`
	Revenue      int64     `db:"revenue"` // cents
}

// CategoryRevenue represents revenue breakdown by menu category.
type CategoryRevenue struct {
	Category string `db:"category"`
	Revenue  int64  `db:"revenue"` // cents
	Orders   int    `db:"orders"`
}

// RevenueByDay represents daily revenue data.
type RevenueByDay struct {
	Date    time.Time `db:"date"`
	Revenue int64     `db:"revenue"` // cents
	Orders  int       `db:"orders"`
}

// RevenueByHour represents hourly revenue data.
type RevenueByHour struct {
	Hour    int   `db:"hour"` // 0-23
	Revenue int64 `db:"revenue"`
	Orders  int   `db:"orders"`
}

// PeakHour represents a peak ordering hour.
type PeakHour struct {
	Hour       int `db:"hour"`
	OrderCount int `db:"order_count"`
}

// AnalyticsRepository defines analytics data access methods.
type AnalyticsRepository interface {
	GetDashboardAnalytics(ctx context.Context, input *DateRangeInput) (*DashboardAnalytics, error)
	ExportOrdersCSV(ctx context.Context, input *DateRangeInput) ([]byte, error)
}
