// Package domain contains the core business entities and interfaces.
// This package has ZERO external dependencies - it only uses standard library types.
package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
)

// UserRole represents the role of a user in the system.
type UserRole string

const (
	RoleOwner      UserRole = "owner"
	RoleManager    UserRole = "manager"
	RoleStaff      UserRole = "staff"
	RoleKitchen    UserRole = "kitchen"
	RoleCustomer   UserRole = "customer"
	RoleSuperAdmin UserRole = "super_admin"
)

// UserStatus represents the status of a user account.
type UserStatus string

const (
	UserStatusActive    UserStatus = "active"
	UserStatusInactive  UserStatus = "inactive"
	UserStatusSuspended UserStatus = "suspended"
	UserStatusPending   UserStatus = "pending"
)

// User represents a user in the system.
type User struct {
	ID                  uuid.UUID  `db:"id" json:"id"`
	Email               string     `db:"email" json:"email"`
	PasswordHash        string     `db:"password_hash" json:"-"`
	FirstName           string     `db:"first_name" json:"first_name"`
	LastName            string     `db:"last_name" json:"last_name"`
	Phone               *string    `db:"phone" json:"phone,omitempty"`
	Avatar              *string    `db:"avatar" json:"avatar,omitempty"`
	Role                UserRole   `db:"role" json:"role"`
	Status              UserStatus `db:"status" json:"status"`
	IsActive            bool       `db:"is_active" json:"is_active"`
	IsEmailVerified     bool       `db:"is_email_verified" json:"is_email_verified"`
	EmailVerifiedAt     *time.Time `db:"email_verified_at" json:"email_verified_at,omitempty"`
	FailedLoginAttempts int        `db:"failed_login_attempts" json:"-"`
	LockedUntil         *time.Time `db:"locked_until" json:"locked_until,omitempty"`
	RestaurantID        *uuid.UUID `db:"restaurant_id" json:"restaurant_id,omitempty"`
	LastLoginAt         *time.Time `db:"last_login_at" json:"last_login_at,omitempty"`
	CreatedAt           time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt           time.Time  `db:"updated_at" json:"updated_at"`
	DeletedAt           *time.Time `db:"deleted_at" json:"deleted_at,omitempty"`
}

// FullName returns the user's full name.
func (u *User) FullName() string {
	return u.FirstName + " " + u.LastName
}

// IsDeleted returns true if the user is soft-deleted.
func (u *User) IsDeleted() bool {
	return u.DeletedAt != nil
}

// IsLocked returns true if the user account is currently locked.
func (u *User) IsLocked() bool {
	if u.LockedUntil == nil {
		return false
	}
	return time.Now().Before(*u.LockedUntil)
}

// CanManageRestaurant returns true if the user can manage restaurant settings.
func (u *User) CanManageRestaurant() bool {
	return u.Role == RoleOwner || u.Role == RoleManager
}

// CanManageOrders returns true if the user can manage orders.
func (u *User) CanManageOrders() bool {
	return u.Role == RoleOwner || u.Role == RoleManager || u.Role == RoleStaff || u.Role == RoleKitchen
}

// CanViewKitchen returns true if the user can view the kitchen display.
func (u *User) CanViewKitchen() bool {
	return u.Role == RoleOwner || u.Role == RoleManager || u.Role == RoleKitchen
}

// UserFilter contains filters for querying users.
type UserFilter struct {
	Role         *UserRole
	Status       *UserStatus
	RestaurantID *uuid.UUID
	Search       *string
	Limit        int
	Offset       int
}

// UserRepository defines the interface for user data access.
type UserRepository interface {
	// Create inserts a new user into the database.
	Create(ctx context.Context, user *User) error

	// GetByID retrieves a user by their ID.
	GetByID(ctx context.Context, id uuid.UUID) (*User, error)

	// GetByEmail retrieves a user by their email address.
	GetByEmail(ctx context.Context, email string) (*User, error)

	// Update updates a user's information.
	Update(ctx context.Context, user *User) error

	// Delete soft-deletes a user.
	Delete(ctx context.Context, id uuid.UUID) error

	// List retrieves users based on filters.
	List(ctx context.Context, filter UserFilter) ([]*User, int, error)

	// ExistsByEmail checks if a user with the given email exists.
	ExistsByEmail(ctx context.Context, email string) (bool, error)

	// UpdateLastLogin updates the user's last login timestamp.
	UpdateLastLogin(ctx context.Context, id uuid.UUID) error

	// CreateWithTx inserts a new user within a transaction.
	CreateWithTx(ctx context.Context, tx *sqlx.Tx, user *User) error

	// IncrementFailedAttempts increments the failed login attempt counter and optionally locks the account.
	IncrementFailedAttempts(ctx context.Context, id uuid.UUID, lockUntil *time.Time) error

	// ResetFailedAttempts resets the failed login attempts counter.
	ResetFailedAttempts(ctx context.Context, id uuid.UUID) error
}
