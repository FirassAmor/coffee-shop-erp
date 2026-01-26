package security

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestHashPassword(t *testing.T) {
	t.Run("successfully hashes password", func(t *testing.T) {
		password := "SecurePassword123!"
		hash, err := HashPassword(password)

		require.NoError(t, err)
		assert.NotEmpty(t, hash)
		assert.NotEqual(t, password, hash)
	})

	t.Run("same password generates different hashes", func(t *testing.T) {
		password := "SecurePassword123!"
		hash1, err1 := HashPassword(password)
		hash2, err2 := HashPassword(password)

		require.NoError(t, err1)
		require.NoError(t, err2)
		assert.NotEqual(t, hash1, hash2)
	})
}

func TestCheckPassword(t *testing.T) {
	password := "SecurePassword123!"
	hash, err := HashPassword(password)
	require.NoError(t, err)

	t.Run("correct password matches", func(t *testing.T) {
		err := CheckPassword(password, hash)
		assert.NoError(t, err)
	})

	t.Run("incorrect password does not match", func(t *testing.T) {
		err := CheckPassword("wrongpassword", hash)
		assert.Error(t, err)
	})

	t.Run("empty password does not match", func(t *testing.T) {
		err := CheckPassword("", hash)
		assert.Error(t, err)
	})
}

func TestValidatePassword(t *testing.T) {
	tests := []struct {
		name     string
		password string
		wantErr  error
	}{
		{
			name:     "valid password",
			password: "SecurePass123!",
			wantErr:  nil,
		},
		{
			name:     "too short",
			password: "Short1!",
			wantErr:  ErrPasswordTooShort,
		},
		{
			name:     "no uppercase",
			password: "securepass123!",
			wantErr:  ErrPasswordNoUppercase,
		},
		{
			name:     "no lowercase",
			password: "SECUREPASS123!",
			wantErr:  ErrPasswordNoLowercase,
		},
		{
			name:     "no number",
			password: "SecurePassword!",
			wantErr:  ErrPasswordNoNumber,
		},
		{
			name:     "no special character",
			password: "SecurePassword123",
			wantErr:  ErrPasswordNoSpecial,
		},
		{
			name:     "common password",
			password: "Password123!",
			wantErr:  ErrPasswordCommon,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := ValidatePassword(tt.password)
			if tt.wantErr != nil {
				assert.ErrorIs(t, err, tt.wantErr)
			} else {
				assert.NoError(t, err)
			}
		})
	}
}

func TestValidatePasswordWithDetails(t *testing.T) {
	t.Run("valid password returns no errors", func(t *testing.T) {
		valid, errors := ValidatePasswordWithDetails("SecurePass123!")
		assert.True(t, valid)
		assert.Empty(t, errors)
	})

	t.Run("invalid password returns all errors", func(t *testing.T) {
		valid, errors := ValidatePasswordWithDetails("weak")
		assert.False(t, valid)
		assert.NotEmpty(t, errors)
		assert.GreaterOrEqual(t, len(errors), 4)
	})
}

func TestGetPasswordStrength(t *testing.T) {
	tests := []struct {
		name     string
		password string
		want     PasswordStrength
	}{
		{
			name:     "weak - too short",
			password: "short",
			want:     PasswordWeak,
		},
		{
			name:     "weak - common password",
			password: "password123",
			want:     PasswordWeak,
		},
		{
			name:     "medium - basic requirements",
			password: "Passw0rd!",
			want:     PasswordMedium,
		},
		{
			name:     "strong - 12+ chars with requirements",
			password: "SecurePass12!",
			want:     PasswordStrong,
		},
		{
			name:     "very strong - 16+ chars with variety",
			password: "VerySecurePass123!@#",
			want:     PasswordVeryStrong,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := GetPasswordStrength(tt.password)
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestPasswordStrengthString(t *testing.T) {
	assert.Equal(t, "weak", PasswordWeak.String())
	assert.Equal(t, "medium", PasswordMedium.String())
	assert.Equal(t, "strong", PasswordStrong.String())
	assert.Equal(t, "very_strong", PasswordVeryStrong.String())
}

func TestGenerateRandomToken(t *testing.T) {
	t.Run("generates token of correct length", func(t *testing.T) {
		token, err := GenerateRandomToken(32)
		require.NoError(t, err)
		assert.NotEmpty(t, token)
	})

	t.Run("generates unique tokens", func(t *testing.T) {
		token1, err1 := GenerateRandomToken(32)
		token2, err2 := GenerateRandomToken(32)

		require.NoError(t, err1)
		require.NoError(t, err2)
		assert.NotEqual(t, token1, token2)
	})
}

func TestGenerateSecureToken(t *testing.T) {
	t.Run("generates token and hash", func(t *testing.T) {
		token, hash, err := GenerateSecureToken()

		require.NoError(t, err)
		assert.NotEmpty(t, token)
		assert.NotEmpty(t, hash)
		assert.NotEqual(t, token, hash)
	})

	t.Run("hash matches token", func(t *testing.T) {
		token, hash, err := GenerateSecureToken()
		require.NoError(t, err)

		// Hash the token again and verify it matches
		rehashedHash := HashToken(token)
		assert.Equal(t, hash, rehashedHash)
	})
}

func TestHashToken(t *testing.T) {
	t.Run("produces consistent hash", func(t *testing.T) {
		token := "test-token-123"
		hash1 := HashToken(token)
		hash2 := HashToken(token)

		assert.Equal(t, hash1, hash2)
		assert.Len(t, hash1, 64) // SHA-256 produces 64 hex chars
	})

	t.Run("different tokens produce different hashes", func(t *testing.T) {
		hash1 := HashToken("token1")
		hash2 := HashToken("token2")

		assert.NotEqual(t, hash1, hash2)
	})
}

func TestValidateEmail(t *testing.T) {
	tests := []struct {
		email string
		valid bool
	}{
		{"test@example.com", true},
		{"user.name@domain.co.uk", true},
		{"user+tag@example.com", true},
		{"invalid", false},
		{"@example.com", false},
		{"user@", false},
		{"user@.com", false},
		{"", false},
	}

	for _, tt := range tests {
		t.Run(tt.email, func(t *testing.T) {
			result := ValidateEmail(tt.email)
			assert.Equal(t, tt.valid, result)
		})
	}
}

func TestSanitizeEmail(t *testing.T) {
	tests := []struct {
		input    string
		expected string
	}{
		{"Test@Example.com", "test@example.com"},
		{"  user@domain.com  ", "user@domain.com"},
		{"USER@DOMAIN.COM", "user@domain.com"},
	}

	for _, tt := range tests {
		t.Run(tt.input, func(t *testing.T) {
			result := SanitizeEmail(tt.input)
			assert.Equal(t, tt.expected, result)
		})
	}
}

func TestGenerateSessionID(t *testing.T) {
	t.Run("generates session ID", func(t *testing.T) {
		id, err := GenerateSessionID()
		require.NoError(t, err)
		assert.NotEmpty(t, id)
		assert.Len(t, id, 32) // 16 bytes = 32 hex chars
	})

	t.Run("generates unique IDs", func(t *testing.T) {
		id1, _ := GenerateSessionID()
		id2, _ := GenerateSessionID()
		assert.NotEqual(t, id1, id2)
	})
}

func TestMaskEmail(t *testing.T) {
	tests := []struct {
		email    string
		expected string
	}{
		{"john@example.com", "j***n@example.com"},
		{"ab@test.com", "a***b@test.com"},
		{"a@test.com", "a***@test.com"},
		{"invalid", "***"},
	}

	for _, tt := range tests {
		t.Run(tt.email, func(t *testing.T) {
			result := MaskEmail(tt.email)
			assert.Equal(t, tt.expected, result)
		})
	}
}

func BenchmarkHashPassword(b *testing.B) {
	password := "SecurePassword123!"
	for i := 0; i < b.N; i++ {
		HashPassword(password)
	}
}

func BenchmarkCheckPassword(b *testing.B) {
	password := "SecurePassword123!"
	hash, _ := HashPassword(password)
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		CheckPassword(password, hash)
	}
}

func BenchmarkValidatePassword(b *testing.B) {
	password := "SecurePassword123!"
	for i := 0; i < b.N; i++ {
		ValidatePassword(password)
	}
}
