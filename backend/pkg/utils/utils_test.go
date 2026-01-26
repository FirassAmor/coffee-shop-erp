package utils

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestValidateEmail(t *testing.T) {
	tests := []struct {
		name  string
		email string
		want  bool
	}{
		{"valid email", "test@example.com", true},
		{"valid email with subdomain", "user@mail.example.com", true},
		{"valid email with plus", "user+tag@example.com", true},
		{"invalid - no @", "testexample.com", false},
		{"invalid - no domain", "test@", false},
		{"invalid - no local", "@example.com", false},
		{"invalid - empty", "", false},
		{"invalid - spaces", "test @example.com", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := ValidateEmail(tt.email)
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestValidatePassword(t *testing.T) {
	tests := []struct {
		name     string
		password string
		wantOk   bool
	}{
		{"valid password", "Password123", true},
		{"valid with special chars", "MyP@ssw0rd!", true},
		{"too short", "Pass1", false},
		{"no uppercase", "password123", false},
		{"no lowercase", "PASSWORD123", false},
		{"no number", "PasswordABC", false},
		{"empty", "", false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gotOk, _ := ValidatePassword(tt.password)
			assert.Equal(t, tt.wantOk, gotOk)
		})
	}
}

func TestSlugify(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  string
	}{
		{"simple text", "Hello World", "hello-world"},
		{"with special chars", "Hello & World!", "hello-world"},
		{"multiple spaces", "Hello    World", "hello-world"},
		{"already slug", "hello-world", "hello-world"},
		{"with numbers", "Coffee Shop 123", "coffee-shop-123"},
		{"unicode chars", "Café Français", "caf-franais"},
		{"leading/trailing hyphens", "--hello-world--", "hello-world"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := Slugify(tt.input)
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestTruncateString(t *testing.T) {
	tests := []struct {
		name   string
		input  string
		maxLen int
		want   string
	}{
		{"no truncation needed", "Hello", 10, "Hello"},
		{"exact length", "Hello", 5, "Hello"},
		{"truncate with ellipsis", "Hello World", 8, "Hello..."},
		{"very short max", "Hello", 3, "Hel"},
		{"empty string", "", 10, ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := TruncateString(tt.input, tt.maxLen)
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestCentsToFloat(t *testing.T) {
	tests := []struct {
		cents int64
		want  float64
	}{
		{100, 1.00},
		{1234, 12.34},
		{0, 0.00},
		{99, 0.99},
		{10000, 100.00},
	}

	for _, tt := range tests {
		got := CentsToFloat(tt.cents)
		assert.Equal(t, tt.want, got)
	}
}

func TestFloatToCents(t *testing.T) {
	tests := []struct {
		amount float64
		want   int64
	}{
		{1.00, 100},
		{12.34, 1234},
		{0.00, 0},
		{0.99, 99},
		{100.00, 10000},
	}

	for _, tt := range tests {
		got := FloatToCents(tt.amount)
		assert.Equal(t, tt.want, got)
	}
}

func TestContains(t *testing.T) {
	slice := []string{"apple", "banana", "cherry"}

	assert.True(t, Contains(slice, "apple"))
	assert.True(t, Contains(slice, "banana"))
	assert.False(t, Contains(slice, "orange"))
	assert.False(t, Contains([]string{}, "apple"))
}

func TestUnique(t *testing.T) {
	input := []string{"apple", "banana", "apple", "cherry", "banana"}
	expected := []string{"apple", "banana", "cherry"}

	got := Unique(input)
	assert.ElementsMatch(t, expected, got)

	// Test empty slice
	assert.Empty(t, Unique([]string{}))
}

func TestPtr(t *testing.T) {
	// Test with string
	s := "hello"
	sp := Ptr(s)
	assert.NotNil(t, sp)
	assert.Equal(t, s, *sp)

	// Test with int
	i := 42
	ip := Ptr(i)
	assert.NotNil(t, ip)
	assert.Equal(t, i, *ip)

	// Test with bool
	b := true
	bp := Ptr(b)
	assert.NotNil(t, bp)
	assert.Equal(t, b, *bp)
}
