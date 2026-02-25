package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// AdminUser represents a super admin user.
type AdminUser struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	Email        string     `json:"email" db:"email"`
	PasswordHash string     `json:"-" db:"password_hash"`
	FullName     string     `json:"fullName" db:"full_name"`
	IsActive     bool       `json:"isActive" db:"is_active"`
	LastLoginAt  *time.Time `json:"lastLoginAt,omitempty" db:"last_login_at"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
	UpdatedAt    time.Time  `json:"updatedAt" db:"updated_at"`
}

// ImpersonationToken represents an admin impersonation token.
type ImpersonationToken struct {
	ID           uuid.UUID  `json:"id" db:"id"`
	AdminID      uuid.UUID  `json:"adminId" db:"admin_id"`
	RestaurantID uuid.UUID  `json:"restaurantId" db:"restaurant_id"`
	TargetUserID uuid.UUID  `json:"targetUserId" db:"target_user_id"`
	Token        string     `json:"-" db:"token"`
	ExpiresAt    time.Time  `json:"expiresAt" db:"expires_at"`
	UsedAt       *time.Time `json:"usedAt,omitempty" db:"used_at"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
}

// IsValid checks if the impersonation token is still valid.
func (it *ImpersonationToken) IsValid() bool {
	return it.UsedAt == nil && it.ExpiresAt.After(time.Now())
}

// AuditLog represents an admin action audit log entry.
type AuditLog struct {
	ID          uuid.UUID              `json:"id" db:"id"`
	AdminID     *uuid.UUID             `json:"adminId,omitempty" db:"admin_id"`
	Action      string                 `json:"action" db:"action"`
	TargetType  string                 `json:"targetType" db:"target_type"`
	TargetID    *uuid.UUID             `json:"targetId,omitempty" db:"target_id"`
	BeforeState map[string]interface{} `json:"beforeState,omitempty" db:"before_state"`
	AfterState  map[string]interface{} `json:"afterState,omitempty" db:"after_state"`
	IPAddress   string                 `json:"ipAddress,omitempty" db:"ip_address"`
	UserAgent   string                 `json:"userAgent,omitempty" db:"user_agent"`
	CreatedAt   time.Time              `json:"createdAt" db:"created_at"`
}

// AdminFilter defines filters for querying admin users.
type AdminFilter struct {
	Search   string
	IsActive *bool
	Page     int
	PageSize int
}

// AdminRepository defines the interface for admin user data access.
type AdminRepository interface {
	// GetByEmail retrieves an admin user by email.
	GetByEmail(ctx context.Context, email string) (*AdminUser, error)

	// GetByID retrieves an admin user by ID.
	GetByID(ctx context.Context, id uuid.UUID) (*AdminUser, error)

	// UpdateLastLogin updates the admin's last login timestamp.
	UpdateLastLogin(ctx context.Context, id uuid.UUID) error

	// Create inserts a new admin user.
	Create(ctx context.Context, admin *AdminUser) error

	// List retrieves admin users with filters and pagination.
	List(ctx context.Context, filter *AdminFilter) ([]*AdminUser, int, error)

	// Update updates an admin user.
	Update(ctx context.Context, admin *AdminUser) error

	// Delete soft-deletes an admin user (sets is_active = false).
	Delete(ctx context.Context, id uuid.UUID) error

	// ExistsByEmail checks if an admin user with the given email exists.
	ExistsByEmail(ctx context.Context, email string) (bool, error)
}

// ImpersonationRepository defines the interface for impersonation token management.
type ImpersonationRepository interface {
	// Create stores a new impersonation token.
	Create(ctx context.Context, token *ImpersonationToken) error

	// GetByToken retrieves an impersonation token by its value.
	GetByToken(ctx context.Context, token string) (*ImpersonationToken, error)

	// MarkUsed marks an impersonation token as used.
	MarkUsed(ctx context.Context, id uuid.UUID) error
}

// AuditFilter defines filters for querying audit logs.
type AuditFilter struct {
	AdminID    *uuid.UUID
	Action     string
	TargetType string
	TargetID   *uuid.UUID
	Page       int
	PageSize   int
}

// AuditRepository defines the interface for audit log storage.
type AuditRepository interface {
	// Create stores a new audit log entry.
	Create(ctx context.Context, log *AuditLog) error

	// List retrieves audit logs with filters and pagination.
	List(ctx context.Context, filter *AuditFilter) ([]*AuditLog, int, error)
}

// SignupRepository defines the interface for signup attempt tracking.
type SignupRepository interface {
	// CountRecentAttempts counts signup attempts from an IP within a time window.
	CountRecentAttempts(ctx context.Context, ipAddress string, window time.Duration) (int, error)

	// LogAttempt records a signup attempt.
	LogAttempt(ctx context.Context, ipAddress, email string, success bool) error
}
