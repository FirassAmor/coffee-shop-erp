// Package security provides security utilities for password hashing,
// token generation, and other security-related operations.
package security

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode"

	"golang.org/x/crypto/bcrypt"
)

const (
	// bcryptCost is the cost factor for bcrypt hashing.
	// Cost of 12 provides a good balance between security and performance.
	bcryptCost = 12

	// MinPasswordLength is the minimum required password length.
	MinPasswordLength = 8

	// TokenLength is the default length for generated tokens.
	TokenLength = 32
)

var (
	// ErrPasswordTooShort is returned when password is too short.
	ErrPasswordTooShort = errors.New("password must be at least 8 characters")

	// ErrPasswordNoUppercase is returned when password lacks uppercase.
	ErrPasswordNoUppercase = errors.New("password must contain at least one uppercase letter")

	// ErrPasswordNoLowercase is returned when password lacks lowercase.
	ErrPasswordNoLowercase = errors.New("password must contain at least one lowercase letter")

	// ErrPasswordNoNumber is returned when password lacks a number.
	ErrPasswordNoNumber = errors.New("password must contain at least one number")

	// ErrPasswordNoSpecial is returned when password lacks special character.
	ErrPasswordNoSpecial = errors.New("password must contain at least one special character")

	// ErrPasswordCommon is returned when password is too common.
	ErrPasswordCommon = errors.New("password is too common, please choose a different one")

	// emailRegex for basic email validation.
	emailRegex = regexp.MustCompile(`^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`)
)

// commonPasswords contains a list of common passwords to reject.
var commonPasswords = map[string]bool{
	"password":     true,
	"password1":    true,
	"password123":  true,
	"password123!": true,
	"12345678":     true,
	"123456789":    true,
	"qwerty123":    true,
	"letmein":      true,
	"welcome":      true,
	"admin123":     true,
	"iloveyou":     true,
	"sunshine":     true,
	"princess":     true,
	"football":     true,
	"baseball":     true,
	"dragon":       true,
	"master":       true,
	"monkey":       true,
	"shadow":       true,
	"michael":      true,
	"jennifer":     true,
}

// PasswordStrength represents the strength level of a password.
type PasswordStrength int

const (
	// PasswordWeak indicates a weak password.
	PasswordWeak PasswordStrength = iota
	// PasswordMedium indicates a medium strength password.
	PasswordMedium
	// PasswordStrong indicates a strong password.
	PasswordStrong
	// PasswordVeryStrong indicates a very strong password.
	PasswordVeryStrong
)

// String returns the string representation of password strength.
func (ps PasswordStrength) String() string {
	switch ps {
	case PasswordWeak:
		return "weak"
	case PasswordMedium:
		return "medium"
	case PasswordStrong:
		return "strong"
	case PasswordVeryStrong:
		return "very_strong"
	default:
		return "unknown"
	}
}

// HashPassword creates a bcrypt hash of the password.
func HashPassword(password string) (string, error) {
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
	if err != nil {
		return "", fmt.Errorf("failed to hash password: %w", err)
	}
	return string(bytes), nil
}

// CheckPassword compares a password with its hash.
// Returns nil if they match, or an error if they don't.
func CheckPassword(password, hash string) error {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password))
}

// ValidatePassword checks if a password meets all requirements.
// Returns nil if valid, or an error describing what's wrong.
func ValidatePassword(password string) error {
	if len(password) < MinPasswordLength {
		return ErrPasswordTooShort
	}

	var (
		hasUpper   bool
		hasLower   bool
		hasNumber  bool
		hasSpecial bool
	)

	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsNumber(char):
			hasNumber = true
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			hasSpecial = true
		}
	}

	if !hasUpper {
		return ErrPasswordNoUppercase
	}
	if !hasLower {
		return ErrPasswordNoLowercase
	}
	if !hasNumber {
		return ErrPasswordNoNumber
	}
	if !hasSpecial {
		return ErrPasswordNoSpecial
	}

	// Check for common passwords
	lowerPassword := strings.ToLower(password)
	if commonPasswords[lowerPassword] {
		return ErrPasswordCommon
	}

	return nil
}

// ValidatePasswordWithDetails returns detailed validation results.
func ValidatePasswordWithDetails(password string) (valid bool, issues []string) {
	var errs []string

	if len(password) < MinPasswordLength {
		errs = append(errs, fmt.Sprintf("at least %d characters required", MinPasswordLength))
	}

	var hasUpper, hasLower, hasNumber, hasSpecial bool
	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsNumber(char):
			hasNumber = true
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			hasSpecial = true
		}
	}

	if !hasUpper {
		errs = append(errs, "at least one uppercase letter required")
	}
	if !hasLower {
		errs = append(errs, "at least one lowercase letter required")
	}
	if !hasNumber {
		errs = append(errs, "at least one number required")
	}
	if !hasSpecial {
		errs = append(errs, "at least one special character required")
	}

	lowerPassword := strings.ToLower(password)
	if commonPasswords[lowerPassword] {
		errs = append(errs, "password is too common")
	}

	return len(errs) == 0, errs
}

// GetPasswordStrength calculates the strength of a password.
//
//nolint:gocyclo // password strength evaluation requires many conditions
func GetPasswordStrength(password string) PasswordStrength {
	if len(password) < MinPasswordLength {
		return PasswordWeak
	}

	var score int

	// Length scoring
	switch {
	case len(password) >= 16:
		score += 3
	case len(password) >= 12:
		score += 2
	case len(password) >= 8:
		score++
	}

	// Character variety
	var hasUpper, hasLower, hasNumber, hasSpecial bool
	for _, char := range password {
		switch {
		case unicode.IsUpper(char):
			hasUpper = true
		case unicode.IsLower(char):
			hasLower = true
		case unicode.IsNumber(char):
			hasNumber = true
		case unicode.IsPunct(char) || unicode.IsSymbol(char):
			hasSpecial = true
		}
	}

	if hasUpper {
		score++
	}
	if hasLower {
		score++
	}
	if hasNumber {
		score++
	}
	if hasSpecial {
		score += 2
	}

	// Penalize common passwords
	lowerPassword := strings.ToLower(password)
	if commonPasswords[lowerPassword] {
		return PasswordWeak
	}

	switch {
	case score >= 8:
		return PasswordVeryStrong
	case score >= 6:
		return PasswordStrong
	case score >= 4:
		return PasswordMedium
	default:
		return PasswordWeak
	}
}

// GenerateRandomToken generates a cryptographically secure random token.
func GenerateRandomToken(length int) (string, error) {
	bytes := make([]byte, length)
	if _, err := rand.Read(bytes); err != nil {
		return "", fmt.Errorf("failed to generate random token: %w", err)
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

// GenerateSecureToken generates a secure token and its hash.
// Returns the token (to send to user) and hash (to store in DB).
func GenerateSecureToken() (token, hash string, err error) {
	tokenBytes := make([]byte, TokenLength)
	if _, err := rand.Read(tokenBytes); err != nil {
		return "", "", fmt.Errorf("failed to generate token: %w", err)
	}

	token = base64.URLEncoding.EncodeToString(tokenBytes)
	hash = HashToken(token)

	return token, hash, nil
}

// HashToken creates a SHA-256 hash of a token.
func HashToken(token string) string {
	h := sha256.New()
	h.Write([]byte(token))
	return hex.EncodeToString(h.Sum(nil))
}

// ValidateEmail checks if an email address is valid.
func ValidateEmail(email string) bool {
	if len(email) > 255 {
		return false
	}
	return emailRegex.MatchString(email)
}

// SanitizeEmail normalizes an email address (lowercase, trimmed).
func SanitizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

// GenerateSessionID generates a unique session identifier.
func GenerateSessionID() (string, error) {
	bytes := make([]byte, 16)
	if _, err := rand.Read(bytes); err != nil {
		return "", fmt.Errorf("failed to generate session ID: %w", err)
	}
	return hex.EncodeToString(bytes), nil
}

// MaskEmail masks an email for display (e.g., "j***@example.com").
func MaskEmail(email string) string {
	parts := strings.Split(email, "@")
	if len(parts) != 2 {
		return "***"
	}

	local := parts[0]
	domain := parts[1]

	if len(local) < 2 {
		return local[:1] + "***@" + domain
	}

	return local[:1] + "***" + local[len(local)-1:] + "@" + domain
}
