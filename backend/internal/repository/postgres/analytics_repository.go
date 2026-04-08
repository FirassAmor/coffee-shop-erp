package postgres

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
)

// AnalyticsRepository implements domain.AnalyticsRepository.
type AnalyticsRepository struct {
	db *DB
}

// NewAnalyticsRepository creates a new AnalyticsRepository.
func NewAnalyticsRepository(db *DB) *AnalyticsRepository {
	return &AnalyticsRepository{db: db}
}

// GetDashboardAnalytics retrieves comprehensive analytics for a date range.
func (r *AnalyticsRepository) GetDashboardAnalytics(
	ctx context.Context,
	input *domain.DateRangeInput,
) (*domain.DashboardAnalytics, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	analytics := &domain.DashboardAnalytics{}

	// 1. Revenue metrics
	revenueQuery := `
		SELECT
			COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) AS total_revenue,
			COUNT(*) AS total_orders,
			COALESCE(AVG(CASE WHEN status = 'completed' THEN total END)::bigint, 0) AS avg_order_value,
			COUNT(*) FILTER (WHERE status = 'completed') AS completed_orders,
			COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_orders -- nolint:misspell (DB value uses British spelling)
		FROM orders
		WHERE restaurant_id = $1
		  AND created_at >= $2
		  AND created_at < $3
		  AND deleted_at IS NULL
	`
	err := r.db.GetContext(ctx, analytics, revenueQuery,
		input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("revenue query failed: %w", err)
	}

	// 2. Table metrics
	tableMetricsQuery := `
		SELECT
			COUNT(*) AS total_sessions,
			COALESCE(AVG(
				EXTRACT(EPOCH FROM (COALESCE(ended_at, NOW()) - started_at)) / 60
			), 0) AS avg_session_minutes
		FROM table_sessions
		WHERE restaurant_id = $1
		  AND started_at >= $2
		  AND started_at < $3
	`
	var tableMetrics struct {
		TotalSessions     int     `db:"total_sessions"`
		AvgSessionMinutes float64 `db:"avg_session_minutes"`
	}
	err = r.db.GetContext(ctx, &tableMetrics, tableMetricsQuery,
		input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("table metrics query failed: %w", err)
	}
	analytics.TotalTableSessions = tableMetrics.TotalSessions
	analytics.AverageSessionTime = int(tableMetrics.AvgSessionMinutes)

	// Calculate occupancy rate
	totalTablesQuery := `
		SELECT COUNT(*) FROM tables
		WHERE restaurant_id = $1 AND is_active = true AND deleted_at IS NULL
	`
	err = r.db.GetContext(ctx, &analytics.TotalTables, totalTablesQuery, input.RestaurantID)
	if err != nil {
		return nil, fmt.Errorf("total tables query failed: %w", err)
	}
	if analytics.TotalTables > 0 {
		periodHours := input.EndDate.Sub(input.StartDate).Hours()
		if periodHours > 0 {
			totalPossibleHours := float64(analytics.TotalTables) * periodHours
			actualHours := float64(analytics.TotalTableSessions) * (float64(analytics.AverageSessionTime) / 60.0)
			analytics.TableOccupancyRate = (actualHours / totalPossibleHours) * 100
		}
	}

	// 3. Top selling items
	topItemsQuery := `
		SELECT
			mi.id AS menu_item_id,
			mi.name AS menu_item_name,
			mc.name AS category,
			SUM(oi.quantity) AS quantity_sold,
			SUM(oi.total_price) AS revenue
		FROM order_items oi
		JOIN menu_items mi ON mi.id = oi.menu_item_id
		JOIN menu_categories mc ON mc.id = mi.category_id
		JOIN orders o ON o.id = oi.order_id
		WHERE o.restaurant_id = $1
		  AND o.created_at >= $2
		  AND o.created_at < $3
		  AND o.deleted_at IS NULL
		  AND o.status = 'completed'
		GROUP BY mi.id, mi.name, mc.name
		ORDER BY quantity_sold DESC
		LIMIT 10
	`
	err = r.db.SelectContext(ctx, &analytics.TopSellingItems,
		topItemsQuery, input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("top items query failed: %w", err)
	}

	// 4. Category breakdown
	categoryQuery := `
		SELECT
			mc.name AS category,
			SUM(oi.total_price) AS revenue,
			COUNT(DISTINCT o.id) AS orders
		FROM order_items oi
		JOIN menu_items mi ON mi.id = oi.menu_item_id
		JOIN menu_categories mc ON mc.id = mi.category_id
		JOIN orders o ON o.id = oi.order_id
		WHERE o.restaurant_id = $1
		  AND o.created_at >= $2
		  AND o.created_at < $3
		  AND o.deleted_at IS NULL
		  AND o.status = 'completed'
		GROUP BY mc.name
		ORDER BY revenue DESC
	`
	err = r.db.SelectContext(ctx, &analytics.CategoryBreakdown,
		categoryQuery, input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("category query failed: %w", err)
	}

	// 5. Revenue by day
	revenueByDayQuery := `
		SELECT
			DATE(created_at) AS date,
			SUM(total) AS revenue,
			COUNT(*) AS orders
		FROM orders
		WHERE restaurant_id = $1
		  AND created_at >= $2
		  AND created_at < $3
		  AND status = 'completed'
		  AND deleted_at IS NULL
		GROUP BY DATE(created_at)
		ORDER BY date ASC
	`
	err = r.db.SelectContext(ctx, &analytics.RevenueByDay,
		revenueByDayQuery, input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("revenue by day query failed: %w", err)
	}

	// 6. Revenue by hour
	revenueByHourQuery := `
		SELECT
			EXTRACT(HOUR FROM created_at)::int AS hour,
			SUM(total) AS revenue,
			COUNT(*) AS orders
		FROM orders
		WHERE restaurant_id = $1
		  AND created_at >= $2
		  AND created_at < $3
		  AND status = 'completed'
		  AND deleted_at IS NULL
		GROUP BY EXTRACT(HOUR FROM created_at)
		ORDER BY hour ASC
	`
	err = r.db.SelectContext(ctx, &analytics.RevenueByHour,
		revenueByHourQuery, input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("revenue by hour query failed: %w", err)
	}

	// 7. Peak hours
	peakHoursQuery := `
		SELECT
			EXTRACT(HOUR FROM created_at)::int AS hour,
			COUNT(*) AS order_count
		FROM orders
		WHERE restaurant_id = $1
		  AND created_at >= $2
		  AND created_at < $3
		  AND status = 'completed'
		  AND deleted_at IS NULL
		GROUP BY EXTRACT(HOUR FROM created_at)
		ORDER BY order_count DESC
		LIMIT 5
	`
	err = r.db.SelectContext(ctx, &analytics.PeakHours,
		peakHoursQuery, input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("peak hours query failed: %w", err)
	}

	// 8. Previous period comparison
	periodDuration := input.EndDate.Sub(input.StartDate)
	previousStart := input.StartDate.Add(-periodDuration)
	previousEnd := input.StartDate

	var prevRevenue int64
	prevRevenueQuery := `
		SELECT COALESCE(SUM(total), 0)
		FROM orders
		WHERE restaurant_id = $1
		  AND created_at >= $2
		  AND created_at < $3
		  AND status = 'completed'
		  AND deleted_at IS NULL
	`
	err = r.db.GetContext(ctx, &prevRevenue, prevRevenueQuery,
		input.RestaurantID, previousStart, previousEnd)
	if err == nil && prevRevenue > 0 {
		analytics.PreviousPeriodRevenue = &prevRevenue
		growth := (float64(analytics.TotalRevenue-prevRevenue) / float64(prevRevenue)) * 100
		analytics.RevenueGrowth = &growth
	}

	return analytics, nil
}

// ExportOrdersCSV exports orders to CSV format.
func (r *AnalyticsRepository) ExportOrdersCSV(
	ctx context.Context,
	input *domain.DateRangeInput,
) ([]byte, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT
			o.id,
			TO_CHAR(o.created_at, 'YYYY-MM-DD HH24:MI:SS') AS created_at_str,
			COALESCE(t.table_number::text, 'N/A') AS table_number,
			COALESCE(o.customer_name, '') AS customer_name,
			o.status,
			COALESCE(o.order_source, 'COUNTER') AS order_source,
			o.total,
			COALESCE(o.payment_method, 'N/A') AS payment_method,
			COALESCE(TO_CHAR(o.paid_at, 'YYYY-MM-DD HH24:MI:SS'), 'N/A') AS paid_at_str
		FROM orders o
		LEFT JOIN tables t ON t.id = o.table_id
		WHERE o.restaurant_id = $1
		  AND o.created_at >= $2
		  AND o.created_at < $3
		  AND o.deleted_at IS NULL
		ORDER BY o.created_at DESC
	`

	type csvRow struct {
		ID            uuid.UUID `db:"id"`
		CreatedAtStr  string    `db:"created_at_str"`
		TableNumber   string    `db:"table_number"`
		CustomerName  string    `db:"customer_name"`
		Status        string    `db:"status"`
		OrderSource   string    `db:"order_source"`
		Total         int64     `db:"total"`
		PaymentMethod string    `db:"payment_method"`
		PaidAtStr     string    `db:"paid_at_str"`
	}

	var rows []csvRow
	err := r.db.SelectContext(ctx, &rows, query,
		input.RestaurantID, input.StartDate, input.EndDate)
	if err != nil {
		return nil, fmt.Errorf("export query failed: %w", err)
	}

	buf := new(bytes.Buffer)
	writer := csv.NewWriter(buf)

	header := []string{
		"Order ID", "Created At", "Table", "Customer",
		"Status", "Source", "Total", "Payment Method", "Paid At",
	}
	if err := writer.Write(header); err != nil {
		return nil, fmt.Errorf("CSV header write failed: %w", err)
	}

	for i := range rows { //nolint:gocritic // row copy is small in context of CSV export
		row := &rows[i]
		record := []string{
			row.ID.String(),
			row.CreatedAtStr,
			row.TableNumber,
			row.CustomerName,
			row.Status,
			row.OrderSource,
			fmt.Sprintf("%.2f", float64(row.Total)/100.0),
			row.PaymentMethod,
			row.PaidAtStr,
		}
		if err := writer.Write(record); err != nil {
			return nil, fmt.Errorf("CSV row write failed: %w", err)
		}
	}

	writer.Flush()
	if err := writer.Error(); err != nil {
		return nil, fmt.Errorf("CSV generation failed: %w", err)
	}

	return buf.Bytes(), nil
}
