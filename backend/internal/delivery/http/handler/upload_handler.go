package handler

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"go.uber.org/zap"
)

const maxImageSize = 5 * 1024 * 1024 // 5MB

var allowedMimeTypes = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

// UploadHandler handles file upload requests.
type UploadHandler struct {
	baseHandler
	cfg *config.UploadConfig
}

// NewUploadHandler creates a new UploadHandler.
func NewUploadHandler(cfg *config.UploadConfig, log *zap.Logger) *UploadHandler {
	return &UploadHandler{baseHandler: newBaseHandler(log), cfg: cfg}
}

// UploadImage handles image file uploads.
// POST /api/v1/uploads/images
func (h *UploadHandler) UploadImage(c *gin.Context) {
	file, header, err := c.Request.FormFile("image")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "image file is required"})
		return
	}
	defer file.Close()

	// Validate file size
	if header.Size > maxImageSize {
		c.JSON(http.StatusBadRequest, gin.H{"error": "image must be less than 5MB"})
		return
	}

	// Read first 512 bytes to detect content type
	buf := make([]byte, 512)
	n, err := file.Read(buf)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to read file"})
		return
	}

	contentType := http.DetectContentType(buf[:n])
	ext, ok := allowedMimeTypes[contentType]
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "only JPEG, PNG, and WebP images are allowed"})
		return
	}

	// Reset file reader position
	if seeker, ok := file.(interface {
		Seek(int64, int) (int64, error)
	}); ok {
		if _, err := seeker.Seek(0, 0); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to process file"})
			return
		}
	}

	// Generate unique filename
	filename := uuid.New().String() + ext
	uploadDir := filepath.Join(h.cfg.Dir, "images")

	// Ensure upload directory exists
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		h.log.Error("failed to create upload directory", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save file"})
		return
	}

	// Save file
	dst := filepath.Join(uploadDir, filename)
	if err := c.SaveUploadedFile(header, dst); err != nil {
		h.log.Error("failed to save uploaded file", zap.Error(err))
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save file"})
		return
	}

	url := fmt.Sprintf("/uploads/images/%s", filename)
	h.log.Info("image uploaded", zap.String("url", url))

	c.JSON(http.StatusOK, gin.H{"url": url})
}
