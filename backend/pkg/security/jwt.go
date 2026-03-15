// Package security provides JWT token generation and validation.
package security

import (
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

// Token-related errors.
var (
	ErrTokenExpired     = errors.New("token has expired")
	ErrTokenInvalid     = errors.New("token is invalid")
	ErrTokenMalformed   = errors.New("token is malformed")
	ErrTokenNotValidYet = errors.New("token is not valid yet")
	ErrInvalidClaims    = errors.New("invalid token claims")
	ErrMissingSecret    = errors.New("JWT secret is not configured")
)

// AdminJWTClaims represents the custom claims for admin JWT tokens.
type AdminJWTClaims struct {
	AdminID uuid.UUID `json:"admin_id"`
	Email   string    `json:"email"`
	Role    string    `json:"role"`
	jwt.RegisteredClaims
}

// JWTClaims represents the custom claims for our JWT tokens.
type JWTClaims struct {
	UserID       uuid.UUID  `json:"user_id"`
	Email        string     `json:"email"`
	Role         string     `json:"role"`
	RestaurantID *uuid.UUID `json:"restaurant_id,omitempty"`
	SessionID    string     `json:"session_id,omitempty"`
	TokenType    string     `json:"token_type"` // "access" or "refresh"
	jwt.RegisteredClaims
}

// TokenType constants.
const (
	TokenTypeAccess  = "access"
	TokenTypeRefresh = "refresh"
	TokenTypeAdmin   = "admin"
)

// JWTService handles JWT token operations.
type JWTService struct {
	secret               []byte
	accessTokenDuration  time.Duration
	refreshTokenDuration time.Duration
	issuer               string
}

// NewJWTService creates a new JWT service.
func NewJWTService(secret string, accessDuration, refreshDuration time.Duration) (*JWTService, error) {
	if secret == "" {
		return nil, ErrMissingSecret
	}

	if len(secret) < 32 {
		return nil, errors.New("JWT secret must be at least 32 characters")
	}

	return &JWTService{
		secret:               []byte(secret),
		accessTokenDuration:  accessDuration,
		refreshTokenDuration: refreshDuration,
		issuer:               "coffee-shop-erp",
	}, nil
}

// GenerateAccessToken generates a new access token.
func (s *JWTService) GenerateAccessToken(userID uuid.UUID, email, role string, restaurantID *uuid.UUID, sessionID string) (string, time.Time, error) {
	expiresAt := time.Now().Add(s.accessTokenDuration)

	claims := &JWTClaims{
		UserID:       userID,
		Email:        email,
		Role:         role,
		RestaurantID: restaurantID,
		SessionID:    sessionID,
		TokenType:    TokenTypeAccess,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
			Issuer:    s.issuer,
			Subject:   userID.String(),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(s.secret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("failed to sign access token: %w", err)
	}

	return tokenString, expiresAt, nil
}

// GenerateRefreshToken generates a new refresh token.
func (s *JWTService) GenerateRefreshToken(userID uuid.UUID, sessionID string) (string, time.Time, error) {
	expiresAt := time.Now().Add(s.refreshTokenDuration)

	claims := &JWTClaims{
		UserID:    userID,
		SessionID: sessionID,
		TokenType: TokenTypeRefresh,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
			Issuer:    s.issuer,
			Subject:   userID.String(),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(s.secret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("failed to sign refresh token: %w", err)
	}

	return tokenString, expiresAt, nil
}

// GenerateTokenPair generates both access and refresh tokens.
//
//nolint:gocritic // function necessarily returns 6 values for token pair with expiry and session
func (s *JWTService) GenerateTokenPair(userID uuid.UUID, email, role string, restaurantID *uuid.UUID) (accessToken, refreshToken string, accessExpiresAt, refreshExpiresAt time.Time, sessionID string, err error) {
	sessionID, err = GenerateSessionID()
	if err != nil {
		return "", "", time.Time{}, time.Time{}, "", err
	}

	accessToken, accessExpiresAt, err = s.GenerateAccessToken(userID, email, role, restaurantID, sessionID)
	if err != nil {
		return "", "", time.Time{}, time.Time{}, "", err
	}

	refreshToken, refreshExpiresAt, err = s.GenerateRefreshToken(userID, sessionID)
	if err != nil {
		return "", "", time.Time{}, time.Time{}, "", err
	}

	return accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, sessionID, nil
}

// ValidateToken validates a JWT token and returns the claims.
func (s *JWTService) ValidateToken(tokenString string) (*JWTClaims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &JWTClaims{}, func(token *jwt.Token) (interface{}, error) {
		// Validate the signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return s.secret, nil
	})

	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, ErrTokenExpired
		}
		if errors.Is(err, jwt.ErrTokenMalformed) {
			return nil, ErrTokenMalformed
		}
		if errors.Is(err, jwt.ErrTokenNotValidYet) {
			return nil, ErrTokenNotValidYet
		}
		return nil, fmt.Errorf("%w: %w", ErrTokenInvalid, err)
	}

	claims, ok := token.Claims.(*JWTClaims)
	if !ok || !token.Valid {
		return nil, ErrInvalidClaims
	}

	return claims, nil
}

// ValidateAccessToken validates an access token.
func (s *JWTService) ValidateAccessToken(tokenString string) (*JWTClaims, error) {
	claims, err := s.ValidateToken(tokenString)
	if err != nil {
		return nil, err
	}

	if claims.TokenType != TokenTypeAccess {
		return nil, fmt.Errorf("%w: expected access token", ErrInvalidClaims)
	}

	return claims, nil
}

// ValidateRefreshToken validates a refresh token.
func (s *JWTService) ValidateRefreshToken(tokenString string) (*JWTClaims, error) {
	claims, err := s.ValidateToken(tokenString)
	if err != nil {
		return nil, err
	}

	if claims.TokenType != TokenTypeRefresh {
		return nil, fmt.Errorf("%w: expected refresh token", ErrInvalidClaims)
	}

	return claims, nil
}

// GetTokenExpiry returns the expiry time from a token without full validation.
// Useful for scheduling token refresh.
func (s *JWTService) GetTokenExpiry(tokenString string) (time.Time, error) {
	parser := jwt.NewParser(jwt.WithoutClaimsValidation())
	token, _, err := parser.ParseUnverified(tokenString, &JWTClaims{})
	if err != nil {
		return time.Time{}, fmt.Errorf("failed to parse token: %w", err)
	}

	claims, ok := token.Claims.(*JWTClaims)
	if !ok {
		return time.Time{}, ErrInvalidClaims
	}

	return claims.ExpiresAt.Time, nil
}

// GetAccessTokenDuration returns the configured access token duration.
func (s *JWTService) GetAccessTokenDuration() time.Duration {
	return s.accessTokenDuration
}

// GetRefreshTokenDuration returns the configured refresh token duration.
func (s *JWTService) GetRefreshTokenDuration() time.Duration {
	return s.refreshTokenDuration
}

// ExtractUserID extracts the user ID from token claims without validation.
// Use with caution - only for logging purposes.
func ExtractUserID(tokenString string) (uuid.UUID, error) {
	parser := jwt.NewParser(jwt.WithoutClaimsValidation())
	token, _, err := parser.ParseUnverified(tokenString, &JWTClaims{})
	if err != nil {
		return uuid.Nil, fmt.Errorf("failed to parse token: %w", err)
	}

	claims, ok := token.Claims.(*JWTClaims)
	if !ok {
		return uuid.Nil, ErrInvalidClaims
	}

	return claims.UserID, nil
}

// GenerateAdminToken generates a JWT token for an admin user.
func (s *JWTService) GenerateAdminToken(adminID uuid.UUID, email string) (string, time.Time, error) {
	expiresAt := time.Now().Add(s.accessTokenDuration)

	claims := &AdminJWTClaims{
		AdminID: adminID,
		Email:   email,
		Role:    "super_admin",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expiresAt),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
			Issuer:    s.issuer + "-admin",
			Subject:   adminID.String(),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(s.secret)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("failed to sign admin token: %w", err)
	}

	return tokenString, expiresAt, nil
}

// ValidateAdminToken validates an admin JWT token and returns the claims.
func (s *JWTService) ValidateAdminToken(tokenString string) (*AdminJWTClaims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &AdminJWTClaims{}, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return s.secret, nil
	})

	if err != nil {
		if errors.Is(err, jwt.ErrTokenExpired) {
			return nil, ErrTokenExpired
		}
		if errors.Is(err, jwt.ErrTokenMalformed) {
			return nil, ErrTokenMalformed
		}
		if errors.Is(err, jwt.ErrTokenNotValidYet) {
			return nil, ErrTokenNotValidYet
		}
		return nil, fmt.Errorf("%w: %w", ErrTokenInvalid, err)
	}

	claims, ok := token.Claims.(*AdminJWTClaims)
	if !ok || !token.Valid {
		return nil, ErrInvalidClaims
	}

	// Verify this is an admin token by checking the issuer
	if claims.Issuer != s.issuer+"-admin" {
		return nil, fmt.Errorf("%w: not an admin token", ErrInvalidClaims)
	}

	return claims, nil
}
