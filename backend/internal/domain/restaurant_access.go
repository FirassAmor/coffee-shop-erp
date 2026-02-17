package domain

import (
	"fmt"
	"math"
	"time"
)

const dateFormat = "January 2, 2006"

// AccessStatus represents the result of an access schedule check.
type AccessStatus string

const (
	AccessAllowed      AccessStatus = "ALLOWED"
	AccessNotYetActive AccessStatus = "NOT_YET_ACTIVE"
	AccessExpired      AccessStatus = "EXPIRED"
	AccessSuspended    AccessStatus = "SUSPENDED"
)

// AccessCheckResult contains the result of checking a restaurant's access schedule.
type AccessCheckResult struct {
	Allowed         bool         `json:"allowed"`
	Status          AccessStatus `json:"status"`
	Message         string       `json:"message"`
	ActiveFrom      *time.Time   `json:"activeFrom,omitempty"`
	ActiveUntil     *time.Time   `json:"activeUntil,omitempty"`
	DaysUntilExpiry *int         `json:"daysUntilExpiry,omitempty"`
}

// CheckAccess checks whether the restaurant's access schedule allows access at the current time.
func (r *Restaurant) CheckAccess() *AccessCheckResult {
	now := time.Now()

	if r.Status == "suspended" {
		return &AccessCheckResult{
			Allowed: false,
			Status:  AccessSuspended,
			Message: "this restaurant has been suspended, please contact support",
		}
	}

	if r.ActiveFrom != nil && now.Before(*r.ActiveFrom) {
		return &AccessCheckResult{
			Allowed:    false,
			Status:     AccessNotYetActive,
			Message:    fmt.Sprintf("restaurant access begins on %s", r.ActiveFrom.Format(dateFormat)),
			ActiveFrom: r.ActiveFrom,
		}
	}

	if r.ActiveUntil != nil && now.After(*r.ActiveUntil) {
		return &AccessCheckResult{
			Allowed:     false,
			Status:      AccessExpired,
			Message:     fmt.Sprintf("restaurant access expired on %s", r.ActiveUntil.Format(dateFormat)),
			ActiveUntil: r.ActiveUntil,
		}
	}

	result := &AccessCheckResult{
		Allowed:     true,
		Status:      AccessAllowed,
		Message:     "access granted",
		ActiveFrom:  r.ActiveFrom,
		ActiveUntil: r.ActiveUntil,
	}

	if r.ActiveUntil != nil {
		days := int(math.Ceil(r.ActiveUntil.Sub(now).Hours() / 24))
		result.DaysUntilExpiry = &days
	}

	return result
}

// WarnIfExpiringSoon returns a warning message if access expires within 7 days, empty string otherwise.
func (r *Restaurant) WarnIfExpiringSoon() string {
	if r.ActiveUntil == nil {
		return ""
	}

	now := time.Now()
	if now.After(*r.ActiveUntil) {
		return ""
	}

	daysLeft := int(math.Ceil(r.ActiveUntil.Sub(now).Hours() / 24))
	if daysLeft <= 7 {
		return fmt.Sprintf("your restaurant access expires in %d day(s) on %s", daysLeft, r.ActiveUntil.Format(dateFormat))
	}

	return ""
}
