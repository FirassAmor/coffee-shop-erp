package security

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewJWTService(t *testing.T) {
	t.Run("creates service with valid secret", func(t *testing.T) {
		secret := "this-is-a-very-secure-secret-key!!"
		service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)

		require.NoError(t, err)
		assert.NotNil(t, service)
	})

	t.Run("fails with empty secret", func(t *testing.T) {
		service, err := NewJWTService("", 15*time.Minute, 7*24*time.Hour)

		assert.Error(t, err)
		assert.Nil(t, service)
		assert.ErrorIs(t, err, ErrMissingSecret)
	})

	t.Run("fails with short secret", func(t *testing.T) {
		service, err := NewJWTService("short", 15*time.Minute, 7*24*time.Hour)

		assert.Error(t, err)
		assert.Nil(t, service)
	})
}

func TestJWTService_GenerateAccessToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	restaurantID := uuid.New()

	t.Run("generates valid access token", func(t *testing.T) {
		token, expiresAt, err := service.GenerateAccessToken(
			userID,
			"test@example.com",
			"OWNER",
			&restaurantID,
			"session-123",
		)

		require.NoError(t, err)
		assert.NotEmpty(t, token)
		assert.True(t, expiresAt.After(time.Now()))
		assert.True(t, expiresAt.Before(time.Now().Add(16*time.Minute)))
	})

	t.Run("token can be validated", func(t *testing.T) {
		token, _, err := service.GenerateAccessToken(
			userID,
			"test@example.com",
			"OWNER",
			&restaurantID,
			"session-123",
		)
		require.NoError(t, err)

		claims, err := service.ValidateAccessToken(token)

		require.NoError(t, err)
		assert.Equal(t, userID, claims.UserID)
		assert.Equal(t, "test@example.com", claims.Email)
		assert.Equal(t, "OWNER", claims.Role)
		assert.Equal(t, &restaurantID, claims.RestaurantID)
		assert.Equal(t, TokenTypeAccess, claims.TokenType)
	})
}

func TestJWTService_GenerateRefreshToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()

	t.Run("generates valid refresh token", func(t *testing.T) {
		token, expiresAt, err := service.GenerateRefreshToken(userID, "session-123")

		require.NoError(t, err)
		assert.NotEmpty(t, token)
		assert.True(t, expiresAt.After(time.Now().Add(6*24*time.Hour)))
	})

	t.Run("token can be validated", func(t *testing.T) {
		token, _, err := service.GenerateRefreshToken(userID, "session-123")
		require.NoError(t, err)

		claims, err := service.ValidateRefreshToken(token)

		require.NoError(t, err)
		assert.Equal(t, userID, claims.UserID)
		assert.Equal(t, TokenTypeRefresh, claims.TokenType)
	})
}

func TestJWTService_GenerateTokenPair(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	restaurantID := uuid.New()

	t.Run("generates both tokens", func(t *testing.T) {
		accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, sessionID, err := service.GenerateTokenPair(
			userID,
			"test@example.com",
			"OWNER",
			&restaurantID,
		)

		require.NoError(t, err)
		assert.NotEmpty(t, accessToken)
		assert.NotEmpty(t, refreshToken)
		assert.NotEmpty(t, sessionID)
		assert.True(t, accessExpiresAt.Before(refreshExpiresAt))
	})
}

func TestJWTService_ValidateToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()

	t.Run("validates valid token", func(t *testing.T) {
		token, _, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")
		claims, err := service.ValidateToken(token)

		require.NoError(t, err)
		assert.NotNil(t, claims)
	})

	t.Run("rejects invalid token", func(t *testing.T) {
		claims, err := service.ValidateToken("invalid-token")

		assert.Error(t, err)
		assert.Nil(t, claims)
	})

	t.Run("rejects malformed token", func(t *testing.T) {
		claims, err := service.ValidateToken("not.a.valid.token.format")

		assert.Error(t, err)
		assert.Nil(t, claims)
	})

	t.Run("rejects token with wrong secret", func(t *testing.T) {
		otherService, _ := NewJWTService("another-very-secure-secret-key!!", 15*time.Minute, 7*24*time.Hour)
		token, _, _ := otherService.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

		claims, err := service.ValidateToken(token)

		assert.Error(t, err)
		assert.Nil(t, claims)
	})
}

func TestJWTService_ValidateAccessToken_RejectsRefreshToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	refreshToken, _, _ := service.GenerateRefreshToken(userID, "session-123")

	claims, err := service.ValidateAccessToken(refreshToken)

	assert.Error(t, err)
	assert.Nil(t, claims)
	assert.Contains(t, err.Error(), "expected access token")
}

func TestJWTService_ValidateRefreshToken_RejectsAccessToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	accessToken, _, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

	claims, err := service.ValidateRefreshToken(accessToken)

	assert.Error(t, err)
	assert.Nil(t, claims)
	assert.Contains(t, err.Error(), "expected refresh token")
}

func TestJWTService_ExpiredToken(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	// Create service with very short expiry
	service, err := NewJWTService(secret, 1*time.Millisecond, 1*time.Millisecond)
	require.NoError(t, err)

	userID := uuid.New()
	token, _, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

	// Wait for token to expire
	time.Sleep(10 * time.Millisecond)

	claims, err := service.ValidateToken(token)

	assert.Error(t, err)
	assert.Nil(t, claims)
	assert.ErrorIs(t, err, ErrTokenExpired)
}

func TestJWTService_GetTokenExpiry(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	token, expectedExpiry, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

	expiry, err := service.GetTokenExpiry(token)

	require.NoError(t, err)
	// Allow 1 second tolerance
	assert.WithinDuration(t, expectedExpiry, expiry, 1*time.Second)
}

func TestExtractUserID(t *testing.T) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, err := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	require.NoError(t, err)

	userID := uuid.New()
	token, _, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

	extractedID, err := ExtractUserID(token)

	require.NoError(t, err)
	assert.Equal(t, userID, extractedID)
}

func BenchmarkGenerateAccessToken(b *testing.B) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, _ := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	userID := uuid.New()

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")
	}
}

func BenchmarkValidateToken(b *testing.B) {
	secret := "this-is-a-very-secure-secret-key!!"
	service, _ := NewJWTService(secret, 15*time.Minute, 7*24*time.Hour)
	userID := uuid.New()
	token, _, _ := service.GenerateAccessToken(userID, "test@example.com", "OWNER", nil, "")

	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		service.ValidateToken(token)
	}
}
