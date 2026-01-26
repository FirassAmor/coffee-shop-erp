// Package logger provides structured logging using zap.
// It configures logging based on environment (development vs production)
// and provides utility functions for common logging patterns.
package logger

import (
	"os"
	"strings"

	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
)

// Logger is an alias for zap.Logger to allow for future flexibility.
type Logger = zap.Logger

// New creates a new logger instance configured for the given level and format.
// level: debug, info, warn, error (defaults to info)
// format: json, console (defaults to json for production, console for development)
func New(level, format string) (*Logger, error) {
	// Parse log level
	zapLevel := parseLevel(level)

	// Determine if we're in development mode
	isDev := strings.ToLower(os.Getenv("APP_ENV")) == "development"

	// Build encoder config
	encoderConfig := zapcore.EncoderConfig{
		TimeKey:        "timestamp",
		LevelKey:       "level",
		NameKey:        "logger",
		CallerKey:      "caller",
		FunctionKey:    zapcore.OmitKey,
		MessageKey:     "message",
		StacktraceKey:  "stacktrace",
		LineEnding:     zapcore.DefaultLineEnding,
		EncodeLevel:    zapcore.LowercaseLevelEncoder,
		EncodeTime:     zapcore.ISO8601TimeEncoder,
		EncodeDuration: zapcore.SecondsDurationEncoder,
		EncodeCaller:   zapcore.ShortCallerEncoder,
	}

	// Use console encoding in development for readability
	var encoder zapcore.Encoder
	if format == "console" || (format == "" && isDev) {
		encoderConfig.EncodeLevel = zapcore.CapitalColorLevelEncoder
		encoder = zapcore.NewConsoleEncoder(encoderConfig)
	} else {
		encoder = zapcore.NewJSONEncoder(encoderConfig)
	}

	// Create core
	core := zapcore.NewCore(
		encoder,
		zapcore.AddSync(os.Stdout),
		zapLevel,
	)

	// Build logger with options
	opts := []zap.Option{
		zap.AddCaller(),
		zap.AddCallerSkip(0),
	}

	// Add stacktrace for errors in production
	if !isDev {
		opts = append(opts, zap.AddStacktrace(zapcore.ErrorLevel))
	}

	return zap.New(core, opts...), nil
}

// parseLevel converts a string level to zapcore.Level.
func parseLevel(level string) zapcore.Level {
	switch strings.ToLower(level) {
	case "debug":
		return zapcore.DebugLevel
	case "info":
		return zapcore.InfoLevel
	case "warn", "warning":
		return zapcore.WarnLevel
	case "error":
		return zapcore.ErrorLevel
	case "dpanic":
		return zapcore.DPanicLevel
	case "panic":
		return zapcore.PanicLevel
	case "fatal":
		return zapcore.FatalLevel
	default:
		return zapcore.InfoLevel
	}
}

// WithRequestID creates a logger with a request ID field.
func WithRequestID(logger *Logger, requestID string) *Logger {
	return logger.With(zap.String("request_id", requestID))
}

// WithUserID creates a logger with a user ID field.
func WithUserID(logger *Logger, userID string) *Logger {
	return logger.With(zap.String("user_id", userID))
}

// WithRestaurantID creates a logger with a restaurant ID field.
func WithRestaurantID(logger *Logger, restaurantID string) *Logger {
	return logger.With(zap.String("restaurant_id", restaurantID))
}

// WithOrderID creates a logger with an order ID field.
func WithOrderID(logger *Logger, orderID string) *Logger {
	return logger.With(zap.String("order_id", orderID))
}

// WithError creates a logger with an error field.
func WithError(logger *Logger, err error) *Logger {
	return logger.With(zap.Error(err))
}

// WithComponent creates a logger with a component field.
func WithComponent(logger *Logger, component string) *Logger {
	return logger.With(zap.String("component", component))
}

// Fields is a convenience type for structured logging fields.
type Fields map[string]interface{}

// ToZapFields converts Fields to zap.Field slice.
func (f Fields) ToZapFields() []zap.Field {
	fields := make([]zap.Field, 0, len(f))
	for key, value := range f {
		fields = append(fields, zap.Any(key, value))
	}
	return fields
}
