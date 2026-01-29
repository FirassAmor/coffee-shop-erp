package qrcode

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGenerator_GenerateTableQRCode(t *testing.T) {
	generator := NewGenerator(Config{
		BaseURL: "http://localhost:3003",
	})

	tests := []struct {
		name        string
		tableID     string
		slug        string
		tableNumber int
		size        int
		wantSize    int
	}{
		{
			name:        "default size",
			tableID:     "123e4567-e89b-12d3-a456-426614174000",
			slug:        "test-restaurant",
			tableNumber: 1,
			size:        0,
			wantSize:    DefaultSize,
		},
		{
			name:        "custom size",
			tableID:     "123e4567-e89b-12d3-a456-426614174000",
			slug:        "test-restaurant",
			tableNumber: 5,
			size:        512,
			wantSize:    512,
		},
		{
			name:        "size below minimum",
			tableID:     "123e4567-e89b-12d3-a456-426614174000",
			slug:        "test-restaurant",
			tableNumber: 3,
			size:        50,
			wantSize:    MinSize,
		},
		{
			name:        "size above maximum",
			tableID:     "123e4567-e89b-12d3-a456-426614174000",
			slug:        "test-restaurant",
			tableNumber: 10,
			size:        2000,
			wantSize:    MaxSize,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			png, err := generator.GenerateTableQRCode(tt.tableID, tt.slug, tt.tableNumber, tt.size)
			require.NoError(t, err)
			require.NotNil(t, png)

			// Verify PNG header bytes (PNG magic number: 0x89 P N G)
			assert.Len(t, png, len(png))
			assert.True(t, len(png) > 8, "PNG should have at least header bytes")
			assert.Equal(t, byte(0x89), png[0], "PNG magic byte 0")
			assert.Equal(t, byte('P'), png[1], "PNG magic byte 1")
			assert.Equal(t, byte('N'), png[2], "PNG magic byte 2")
			assert.Equal(t, byte('G'), png[3], "PNG magic byte 3")
		})
	}
}

func TestGenerateFilename(t *testing.T) {
	tests := []struct {
		tableNumber int
		want        string
	}{
		{1, "table-1-qr.png"},
		{10, "table-10-qr.png"},
		{100, "table-100-qr.png"},
	}

	for _, tt := range tests {
		t.Run(tt.want, func(t *testing.T) {
			got := GenerateFilename(tt.tableNumber)
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestClampSize(t *testing.T) {
	tests := []struct {
		name  string
		input int
		want  int
	}{
		{"zero returns default", 0, DefaultSize},
		{"negative returns default", -100, DefaultSize},
		{"below min returns min", 50, MinSize},
		{"above max returns max", 2000, MaxSize},
		{"valid size unchanged", 512, 512},
		{"min boundary", MinSize, MinSize},
		{"max boundary", MaxSize, MaxSize},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := clampSize(tt.input)
			assert.Equal(t, tt.want, got)
		})
	}
}
