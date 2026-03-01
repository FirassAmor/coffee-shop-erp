package usecase

import (
	"context"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// AnalyticsUseCase handles analytics business logic.
type AnalyticsUseCase struct {
	analyticsRepo domain.AnalyticsRepository
	log           *zap.Logger
}

// NewAnalyticsUseCase creates a new AnalyticsUseCase.
func NewAnalyticsUseCase(analyticsRepo domain.AnalyticsRepository, log *zap.Logger) *AnalyticsUseCase {
	return &AnalyticsUseCase{
		analyticsRepo: analyticsRepo,
		log:           log,
	}
}

// GetDashboardAnalytics retrieves comprehensive analytics for a restaurant and date range.
func (uc *AnalyticsUseCase) GetDashboardAnalytics(
	ctx context.Context,
	restaurantID uuid.UUID,
	startDate, endDate time.Time,
) (*domain.DashboardAnalytics, error) {
	return uc.analyticsRepo.GetDashboardAnalytics(ctx, &domain.DateRangeInput{
		RestaurantID: restaurantID,
		StartDate:    startDate,
		EndDate:      endDate,
	})
}

// ExportOrders exports orders to CSV for a restaurant and date range.
func (uc *AnalyticsUseCase) ExportOrders(
	ctx context.Context,
	restaurantID uuid.UUID,
	startDate, endDate time.Time,
) ([]byte, error) {
	return uc.analyticsRepo.ExportOrdersCSV(ctx, &domain.DateRangeInput{
		RestaurantID: restaurantID,
		StartDate:    startDate,
		EndDate:      endDate,
	})
}
