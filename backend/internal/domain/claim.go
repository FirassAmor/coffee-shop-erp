package domain

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
)

// Claim errors.
var (
	ErrClaimNotFound = errors.New("claim not found")
)

// ClaimType represents the type of claim.
type ClaimType string

const (
	ClaimTypeProductQuality  ClaimType = "PRODUCT_QUALITY"
	ClaimTypeService         ClaimType = "SERVICE"
	ClaimTypeGeneralFeedback ClaimType = "GENERAL_FEEDBACK"
)

// ClaimCategory represents the category of a claim.
type ClaimCategory string

const (
	ClaimCategoryFoodQuality ClaimCategory = "FOOD_QUALITY"
	ClaimCategoryWrongItem   ClaimCategory = "WRONG_ITEM"
	ClaimCategoryMissingItem ClaimCategory = "MISSING_ITEM"
	ClaimCategorySlowService ClaimCategory = "SLOW_SERVICE"
	ClaimCategoryRudeStaff   ClaimCategory = "RUDE_STAFF"
	ClaimCategoryCleanliness ClaimCategory = "CLEANLINESS"
	ClaimCategoryCompliment  ClaimCategory = "COMPLIMENT"
	ClaimCategorySuggestion  ClaimCategory = "SUGGESTION"
	ClaimCategoryOther       ClaimCategory = "OTHER"
)

// ClaimPriority represents the priority level.
type ClaimPriority string

const (
	PriorityLow    ClaimPriority = "LOW"
	PriorityMedium ClaimPriority = "MEDIUM"
	PriorityHigh   ClaimPriority = "HIGH"
	PriorityUrgent ClaimPriority = "URGENT"
)

// ClaimStatus represents the status of a claim.
type ClaimStatus string

const (
	ClaimStatusPending     ClaimStatus = "PENDING"
	ClaimStatusUnderReview ClaimStatus = "UNDER_REVIEW"
	ClaimStatusResolved    ClaimStatus = "RESOLVED"
	ClaimStatusClosed      ClaimStatus = "CLOSED"
)

// Claim represents a customer feedback or complaint.
type Claim struct {
	ID           uuid.UUID  `db:"id" json:"id"`
	RestaurantID uuid.UUID  `db:"restaurant_id" json:"restaurant_id"`
	OrderID      *uuid.UUID `db:"order_id" json:"order_id,omitempty"`
	MenuItemID   *uuid.UUID `db:"menu_item_id" json:"menu_item_id,omitempty"`
	MenuItemName string     `db:"menu_item_name" json:"menu_item_name,omitempty"`

	ClaimType ClaimType     `db:"claim_type" json:"claim_type"`
	Category  ClaimCategory `db:"category" json:"category"`
	Priority  ClaimPriority `db:"priority" json:"priority"`
	Status    ClaimStatus   `db:"status" json:"status"`

	CustomerName  string `db:"customer_name" json:"customer_name"`
	CustomerEmail string `db:"customer_email" json:"customer_email"`
	CustomerPhone string `db:"customer_phone" json:"customer_phone"`

	Title       string   `db:"title" json:"title"`
	Description string   `db:"description" json:"description"`
	Images      []string `db:"-" json:"images,omitempty"`

	AssignedToID    *uuid.UUID `db:"assigned_to_id" json:"assigned_to_id,omitempty"`
	AssignedToName  string     `db:"-" json:"assigned_to_name,omitempty"`
	ResolvedAt      *time.Time `db:"resolved_at" json:"resolved_at,omitempty"`
	ResolutionNotes string     `db:"resolution_notes" json:"resolution_notes,omitempty"`

	CreatedAt time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt time.Time  `db:"updated_at" json:"updated_at"`
	DeletedAt *time.Time `db:"deleted_at" json:"deleted_at,omitempty"`

	// Joined fields
	OrderNumber string `db:"order_number" json:"order_number,omitempty"`

	// Loaded separately
	Responses []ClaimResponse `db:"-" json:"responses,omitempty"`
}

// ClaimResponse represents a response/comment on a claim.
type ClaimResponse struct {
	ID         uuid.UUID `db:"id" json:"id"`
	ClaimID    uuid.UUID `db:"claim_id" json:"claim_id"`
	UserID     uuid.UUID `db:"user_id" json:"user_id"`
	UserName   string    `db:"user_name" json:"user_name"`
	Message    string    `db:"message" json:"message"`
	IsInternal bool      `db:"is_internal" json:"is_internal"`
	CreatedAt  time.Time `db:"created_at" json:"created_at"`
	UpdatedAt  time.Time `db:"updated_at" json:"updated_at"`
}

// ClaimFilter contains filters for querying claims.
type ClaimFilter struct {
	RestaurantID *uuid.UUID
	Status       *ClaimStatus
	Priority     *ClaimPriority
	ClaimType    *ClaimType
	Category     *ClaimCategory
	OrderID      *uuid.UUID
	MenuItemID   *uuid.UUID
	Search       string
	Limit        int
	Offset       int
}

// AutoAssignPriority sets priority based on category if not already set.
func AutoAssignPriority(category ClaimCategory) ClaimPriority {
	switch category {
	case ClaimCategoryFoodQuality, ClaimCategoryMissingItem:
		return PriorityHigh
	case ClaimCategoryCompliment, ClaimCategorySuggestion:
		return PriorityLow
	default:
		return PriorityMedium
	}
}

// ClaimStats contains claim analytics.
type ClaimStats struct {
	TotalClaims        int            `json:"totalClaims"`
	PendingClaims      int            `json:"pendingClaims"`
	UnderReviewClaims  int            `json:"underReviewClaims"`
	ResolvedClaims     int            `json:"resolvedClaims"`
	ByCategory         map[string]int `json:"byCategory"`
	ByPriority         map[string]int `json:"byPriority"`
	ByMenuItem         map[string]int `json:"byMenuItem"`
	AvgResolutionHours float64        `json:"avgResolutionHours"`
}

// ClaimRepository defines the interface for claim data access.
type ClaimRepository interface {
	Create(ctx context.Context, claim *Claim) error
	GetByID(ctx context.Context, id uuid.UUID) (*Claim, error)
	Update(ctx context.Context, claim *Claim) error
	Delete(ctx context.Context, id uuid.UUID) error
	List(ctx context.Context, filter ClaimFilter) ([]*Claim, int, error)

	// Status updates
	UpdateStatus(ctx context.Context, id uuid.UUID, status ClaimStatus) error
	Assign(ctx context.Context, id uuid.UUID, userID uuid.UUID) error
	Resolve(ctx context.Context, id uuid.UUID, notes string) error

	// Responses
	AddResponse(ctx context.Context, resp *ClaimResponse) error
	GetResponses(ctx context.Context, claimID uuid.UUID, includeInternal bool) ([]ClaimResponse, error)

	// Analytics
	GetStats(ctx context.Context, restaurantID uuid.UUID) (*ClaimStats, error)
}
