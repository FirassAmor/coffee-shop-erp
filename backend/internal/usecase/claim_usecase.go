package usecase

import (
	"context"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

// ClaimUseCase handles claim business logic.
type ClaimUseCase struct {
	claimRepo domain.ClaimRepository
	log       *zap.Logger
}

// NewClaimUseCase creates a new ClaimUseCase.
func NewClaimUseCase(claimRepo domain.ClaimRepository, log *zap.Logger) *ClaimUseCase {
	return &ClaimUseCase{
		claimRepo: claimRepo,
		log:       log,
	}
}

// Create creates a new claim with auto-priority assignment.
func (uc *ClaimUseCase) Create(ctx context.Context, claim *domain.Claim) error {
	if claim.Status == "" {
		claim.Status = domain.ClaimStatusPending
	}
	if claim.Priority == "" {
		claim.Priority = domain.AutoAssignPriority(claim.Category)
	}
	return uc.claimRepo.Create(ctx, claim)
}

// GetByID retrieves a claim by ID.
func (uc *ClaimUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Claim, error) {
	claim, err := uc.claimRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	// Load responses (include internal for staff)
	responses, err := uc.claimRepo.GetResponses(ctx, id, true)
	if err != nil {
		uc.log.Warn("failed to load claim responses", zap.Error(err))
	} else {
		claim.Responses = responses
	}

	return claim, nil
}

// List lists claims with filtering.
func (uc *ClaimUseCase) List(ctx context.Context, filter domain.ClaimFilter) ([]*domain.Claim, int, error) {
	return uc.claimRepo.List(ctx, filter)
}

// UpdateStatus updates a claim's status.
func (uc *ClaimUseCase) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.ClaimStatus) error {
	return uc.claimRepo.UpdateStatus(ctx, id, status)
}

// Assign assigns a claim to a staff member.
func (uc *ClaimUseCase) Assign(ctx context.Context, id uuid.UUID, userID uuid.UUID) error {
	return uc.claimRepo.Assign(ctx, id, userID)
}

// Resolve marks a claim as resolved.
func (uc *ClaimUseCase) Resolve(ctx context.Context, id uuid.UUID, notes string) error {
	return uc.claimRepo.Resolve(ctx, id, notes)
}

// AddResponse adds a response to a claim.
func (uc *ClaimUseCase) AddResponse(ctx context.Context, resp *domain.ClaimResponse) error {
	return uc.claimRepo.AddResponse(ctx, resp)
}

// GetStats retrieves claim analytics.
func (uc *ClaimUseCase) GetStats(ctx context.Context, restaurantID uuid.UUID) (*domain.ClaimStats, error) {
	return uc.claimRepo.GetStats(ctx, restaurantID)
}

// Delete soft-deletes a claim.
func (uc *ClaimUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	return uc.claimRepo.Delete(ctx, id)
}
