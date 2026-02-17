package postgres

import (
	"context"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// SubscriptionRepository implements domain.SubscriptionRepository.
type SubscriptionRepository struct {
	db *DB
}

// NewSubscriptionRepository creates a new SubscriptionRepository.
func NewSubscriptionRepository(db *DB) domain.SubscriptionRepository {
	return &SubscriptionRepository{db: db}
}

// GetPlanByName retrieves a subscription plan by name.
func (r *SubscriptionRepository) GetPlanByName(ctx context.Context, name string) (*domain.SubscriptionPlan, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var plan domain.SubscriptionPlan
	query := `SELECT id, name, display_name, max_tables, max_staff, max_menu_items, is_active, created_at
		FROM subscription_plans WHERE name = $1`

	if err := r.db.GetContext(ctx, &plan, query, name); err != nil {
		if IsNotFound(err) {
			return nil, errors.NotFound("subscription plan", "name", name)
		}
		return nil, errors.Wrap(err, "failed to get subscription plan", errors.CodeDBQuery)
	}

	return &plan, nil
}

// CreateWithTx creates a new subscription within a transaction.
func (r *SubscriptionRepository) CreateWithTx(ctx context.Context, tx *sqlx.Tx, subscription *domain.Subscription) error {
	query := `INSERT INTO subscriptions (id, restaurant_id, plan_id, status, trial_ends_at, current_period_start, current_period_end, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`

	_, err := tx.ExecContext(ctx, query,
		subscription.ID,
		subscription.RestaurantID,
		subscription.PlanID,
		subscription.Status,
		NullTime(subscription.TrialEndsAt),
		subscription.CurrentPeriodStart,
		NullTime(subscription.CurrentPeriodEnd),
		NullString(subscription.Notes),
		subscription.CreatedAt,
		subscription.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create subscription", errors.CodeDBQuery)
	}

	return nil
}

// GetByRestaurantID retrieves a subscription by restaurant ID.
func (r *SubscriptionRepository) GetByRestaurantID(ctx context.Context, restaurantID uuid.UUID) (*domain.Subscription, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var subscription domain.Subscription
	query := `SELECT s.id, s.restaurant_id, s.plan_id, s.status, s.trial_ends_at,
			s.current_period_start, s.current_period_end, s.notes, s.created_at, s.updated_at
		FROM subscriptions s WHERE s.restaurant_id = $1`

	if err := r.db.GetContext(ctx, &subscription, query, restaurantID); err != nil {
		if IsNotFound(err) {
			return nil, errors.NotFound("subscription", "restaurant_id", restaurantID.String())
		}
		return nil, errors.Wrap(err, "failed to get subscription", errors.CodeDBQuery)
	}

	return &subscription, nil
}

// GetPlanByID retrieves a subscription plan by ID.
func (r *SubscriptionRepository) GetPlanByID(ctx context.Context, id uuid.UUID) (*domain.SubscriptionPlan, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var plan domain.SubscriptionPlan
	query := `SELECT id, name, display_name, max_tables, max_staff, max_menu_items, is_active, created_at
		FROM subscription_plans WHERE id = $1`

	if err := r.db.GetContext(ctx, &plan, query, id); err != nil {
		if IsNotFound(err) {
			return nil, errors.NotFound("subscription plan", "id", id.String())
		}
		return nil, errors.Wrap(err, "failed to get subscription plan", errors.CodeDBQuery)
	}

	return &plan, nil
}

// ListPlans retrieves all subscription plans.
func (r *SubscriptionRepository) ListPlans(ctx context.Context) ([]*domain.SubscriptionPlan, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var plans []*domain.SubscriptionPlan
	query := `SELECT id, name, display_name, max_tables, max_staff, max_menu_items, is_active, created_at
		FROM subscription_plans ORDER BY created_at ASC`

	if err := r.db.SelectContext(ctx, &plans, query); err != nil {
		return nil, errors.Wrap(err, "failed to list subscription plans", errors.CodeDBQuery)
	}

	return plans, nil
}

// Update updates an existing subscription.
func (r *SubscriptionRepository) Update(ctx context.Context, subscription *domain.Subscription) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE subscriptions SET plan_id = $1, status = $2, trial_ends_at = $3,
		current_period_start = $4, current_period_end = $5, notes = $6, updated_at = NOW()
		WHERE id = $7`

	_, err := r.db.ExecContext(ctx, query,
		subscription.PlanID,
		subscription.Status,
		NullTime(subscription.TrialEndsAt),
		subscription.CurrentPeriodStart,
		NullTime(subscription.CurrentPeriodEnd),
		NullString(subscription.Notes),
		subscription.ID,
	)
	if err != nil {
		return errors.Wrap(err, "failed to update subscription", errors.CodeDBQuery)
	}

	return nil
}
