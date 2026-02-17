package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// SubscriptionPlan represents a subscription plan in the system.
type SubscriptionPlan struct {
	ID           uuid.UUID `json:"id" db:"id"`
	Name         string    `json:"name" db:"name"`
	DisplayName  string    `json:"displayName" db:"display_name"`
	MaxTables    int       `json:"maxTables" db:"max_tables"`
	MaxStaff     int       `json:"maxStaff" db:"max_staff"`
	MaxMenuItems int       `json:"maxMenuItems" db:"max_menu_items"`
	IsActive     bool      `json:"isActive" db:"is_active"`
	CreatedAt    time.Time `json:"createdAt" db:"created_at"`
}

// Subscription represents a restaurant's subscription.
type Subscription struct {
	ID                 uuid.UUID  `json:"id" db:"id"`
	RestaurantID       uuid.UUID  `json:"restaurantId" db:"restaurant_id"`
	PlanID             uuid.UUID  `json:"planId" db:"plan_id"`
	Status             string     `json:"status" db:"status"`
	TrialEndsAt        *time.Time `json:"trialEndsAt,omitempty" db:"trial_ends_at"`
	CurrentPeriodStart time.Time  `json:"currentPeriodStart" db:"current_period_start"`
	CurrentPeriodEnd   *time.Time `json:"currentPeriodEnd,omitempty" db:"current_period_end"`
	Notes              *string    `json:"notes,omitempty" db:"notes"`
	CreatedAt          time.Time  `json:"createdAt" db:"created_at"`
	UpdatedAt          time.Time  `json:"updatedAt" db:"updated_at"`

	// Populated on queries
	Plan *SubscriptionPlan `json:"plan,omitempty"`
}

// SubscriptionRepository defines the interface for subscription data access.
type SubscriptionRepository interface {
	// GetPlanByName retrieves a subscription plan by name.
	GetPlanByName(ctx context.Context, name string) (*SubscriptionPlan, error)

	// GetPlanByID retrieves a subscription plan by ID.
	GetPlanByID(ctx context.Context, id uuid.UUID) (*SubscriptionPlan, error)

	// ListPlans retrieves all subscription plans.
	ListPlans(ctx context.Context) ([]*SubscriptionPlan, error)

	// CreateWithTx creates a new subscription within a transaction.
	CreateWithTx(ctx context.Context, tx *sqlx.Tx, subscription *Subscription) error

	// GetByRestaurantID retrieves a subscription by restaurant ID.
	GetByRestaurantID(ctx context.Context, restaurantID uuid.UUID) (*Subscription, error)

	// Update updates an existing subscription.
	Update(ctx context.Context, subscription *Subscription) error
}
