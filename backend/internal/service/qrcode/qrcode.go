// Package qrcode provides QR code generation functionality for table ordering.
package qrcode

import (
	"fmt"

	"github.com/skip2/go-qrcode"
)

const (
	// DefaultSize is the default QR code size in pixels.
	DefaultSize = 256
	// MinSize is the minimum allowed QR code size.
	MinSize = 128
	// MaxSize is the maximum allowed QR code size.
	MaxSize = 1024
)

// Config holds configuration for the QR code generator.
type Config struct {
	// BaseURL is the frontend URL used to construct QR code content.
	BaseURL string
}

// Generator generates QR codes for tables.
type Generator struct {
	config Config
}

// NewGenerator creates a new QR code generator with the given configuration.
func NewGenerator(config Config) *Generator {
	return &Generator{config: config}
}

// GenerateTableQRCode generates a PNG QR code for a table.
// It returns the PNG image bytes and an error if generation fails.
// The qrCode parameter is the table's unique QR code identifier used for lookup.
func (g *Generator) GenerateTableQRCode(qrCode, slug string, tableNumber, size int) ([]byte, error) {
	// Clamp size to valid range
	size = clampSize(size)

	// Construct the URL that the QR code will encode
	// Format: /menu/{slug}/{qrCode} to match frontend route
	url := fmt.Sprintf("%s/menu/%s/%s", g.config.BaseURL, slug, qrCode)

	// Generate the QR code PNG
	png, err := qrcode.Encode(url, qrcode.Medium, size)
	if err != nil {
		return nil, fmt.Errorf("failed to generate QR code: %w", err)
	}

	return png, nil
}

// GenerateFilename generates a filename for a table QR code.
func GenerateFilename(tableNumber int) string {
	return fmt.Sprintf("table-%d-qr.png", tableNumber)
}

// clampSize ensures the size is within valid bounds.
func clampSize(size int) int {
	if size <= 0 {
		return DefaultSize
	}
	if size < MinSize {
		return MinSize
	}
	if size > MaxSize {
		return MaxSize
	}
	return size
}
