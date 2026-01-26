# =============================================================================
# Coffee Shop ERP - Backend Dockerfile
# Multi-stage build for development and production
# =============================================================================

# =============================================================================
# Stage 1: Base image with Go and dependencies
# =============================================================================
FROM golang:1.21-alpine AS base

# Install required system packages
RUN apk add --no-cache \
    git \
    ca-certificates \
    tzdata \
    make \
    gcc \
    musl-dev \
    binutils \
    curl

# Set working directory
WORKDIR /app

# Copy go mod files first for better layer caching
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download

# =============================================================================
# Stage 2: Development image with hot reload
# =============================================================================
FROM base AS development

# Install air for hot reloading
RUN go install github.com/cosmtrek/air@v1.49.0

# Install golang-migrate for database migrations (v4.17.0 is compatible with Go 1.21)
RUN go install -tags 'postgres' github.com/golang-migrate/migrate/v4/cmd/migrate@v4.17.0

# Install golangci-lint for linting (use pre-built binary for faster install)
RUN curl -sSfL https://raw.githubusercontent.com/golangci/golangci-lint/master/install.sh | sh -s -- -b /go/bin v1.55.2

# Install swag for Swagger documentation generation
RUN go install github.com/swaggo/swag/cmd/swag@latest

# Copy source code (will be overwritten by volume mount in docker-compose)
COPY . .

# Expose port
EXPOSE 8080

# Default command for development (hot reload with air)
CMD ["air", "-c", ".air.toml"]

# =============================================================================
# Stage 3: Builder for production binary
# =============================================================================
FROM base AS builder

# Copy source code
COPY . .

# Build arguments for versioning
ARG VERSION=dev
ARG BUILD_TIME
ARG GIT_COMMIT

# Build the binary with optimizations
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build \
    -ldflags="-w -s -X main.Version=${VERSION} -X main.BuildTime=${BUILD_TIME} -X main.GitCommit=${GIT_COMMIT}" \
    -a -installsuffix cgo \
    -o /go/bin/api \
    ./cmd/api

# =============================================================================
# Stage 4: Production image (minimal)
# =============================================================================
FROM alpine:3.19 AS production

# Install runtime dependencies
RUN apk add --no-cache \
    ca-certificates \
    tzdata

# Create non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Set working directory
WORKDIR /app

# Copy binary from builder
COPY --from=builder /go/bin/api .

# Copy migrations (needed for production migrations)
COPY --from=builder /app/migrations ./migrations

# Change ownership to non-root user
RUN chown -R appuser:appgroup /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

# Run the binary
CMD ["./api"]
