// Package utils provides common utility functions used across the application.
package utils

import (
	"crypto/rand"
	"encoding/base64"
	"regexp"
	"strings"
	"unicode"

	"github.com/google/uuid"
)

// GenerateUUID creates a new UUID v4.
func GenerateUUID() uuid.UUID {
	return uuid.New()
}

// GenerateRandomString generates a cryptographically secure random string.
func GenerateRandomString(length int) (string, error) {
	bytes := make([]byte, length)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return base64.URLEncoding.EncodeToString(bytes)[:length], nil
}

// GenerateQRCode generates a unique QR code string for a table.
func GenerateQRCode(restaurantID uuid.UUID, _ int) string {
	return strings.ToUpper(restaurantID.String()[:8]) + "-T" + strings.ToUpper(uuid.New().String()[:6])
}

// ValidateEmail checks if an email address is valid.
func ValidateEmail(email string) bool {
	emailRegex := regexp.MustCompile(`^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`)
	return emailRegex.MatchString(email)
}

// ValidatePassword checks if a password meets minimum requirements.
// Requirements: at least 8 characters, one uppercase, one lowercase, one number.
func ValidatePassword(password string) (valid bool, reason string) {
	if len(password) < 8 {
		return false, "password must be at least 8 characters long"
	}

	var hasUpper, hasLower, hasNumber bool
	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsNumber(char):
			hasNumber = true
		}
	}

	if !hasUpper {
		return false, "password must contain at least one uppercase letter"
	}
	if !hasLower {
		return false, "password must contain at least one lowercase letter"
	}
	if !hasNumber {
		return false, "password must contain at least one number"
	}

	return true, ""
}

// Slugify converts a string to a URL-friendly slug.
func Slugify(s string) string {
	// Convert to lowercase
	s = strings.ToLower(s)

	// Replace spaces with hyphens
	s = strings.ReplaceAll(s, " ", "-")

	// Remove non-alphanumeric characters except hyphens
	reg := regexp.MustCompile(`[^a-z0-9-]`)
	s = reg.ReplaceAllString(s, "")

	// Remove multiple consecutive hyphens
	reg = regexp.MustCompile(`-+`)
	s = reg.ReplaceAllString(s, "-")

	// Trim hyphens from start and end
	s = strings.Trim(s, "-")

	return s
}

// TruncateString truncates a string to a maximum length with an ellipsis.
func TruncateString(s string, maxLen int) string {
	if len(s) <= maxLen {
		return s
	}
	if maxLen <= 3 {
		return s[:maxLen]
	}
	return s[:maxLen-3] + "..."
}

// FormatPhoneNumber formats a phone number to a standard format.
func FormatPhoneNumber(phone string) string {
	// Remove all non-digit characters
	digits := regexp.MustCompile(`\D`).ReplaceAllString(phone, "")

	// Basic US phone formatting
	if len(digits) == 10 {
		return "+1-" + digits[:3] + "-" + digits[3:6] + "-" + digits[6:]
	}
	if len(digits) == 11 && digits[0] == '1' {
		return "+" + digits[:1] + "-" + digits[1:4] + "-" + digits[4:7] + "-" + digits[7:]
	}

	return phone
}

// CentsToFloat converts cents (int64) to a float64 dollar amount.
func CentsToFloat(cents int64) float64 {
	return float64(cents) / 100.0
}

// FloatToCents converts a float64 dollar amount to cents (int64).
func FloatToCents(amount float64) int64 {
	return int64(amount * 100)
}

// Contains checks if a slice contains a string.
func Contains(slice []string, item string) bool {
	for _, s := range slice {
		if s == item {
			return true
		}
	}
	return false
}

// Unique returns a slice with duplicate strings removed.
func Unique(slice []string) []string {
	seen := make(map[string]struct{})
	result := make([]string, 0, len(slice))
	for _, s := range slice {
		if _, ok := seen[s]; !ok {
			seen[s] = struct{}{}
			result = append(result, s)
		}
	}
	return result
}

// Ptr returns a pointer to the given value.
func Ptr[T any](v T) *T {
	return &v
}
