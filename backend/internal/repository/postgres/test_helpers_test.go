package postgres

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/stretchr/testify/require"
)

// setupTestDB creates a database connection for testing.
// Uses TEST_DATABASE_DSN environment variable or defaults to local dev database.
func setupTestDB(t *testing.T) *DB {
	t.Helper()

	dsn := os.Getenv("TEST_DATABASE_DSN")
	if dsn == "" {
		dsn = "postgres://postgres:postgres@localhost:5432/coffee_shop_erp_test?sslmode=disable"
	}

	cfg := config.DatabaseConfig{
		Host:            "localhost",
		Port:            5432,
		User:            "postgres",
		Password:        "postgres",
		Name:            "coffee_shop_erp_test",
		SSLMode:         "disable",
		MaxOpenConns:    10,
		MaxIdleConns:    5,
		ConnMaxLifetime: time.Hour,
		QueryTimeout:    5 * time.Second,
	}

	// Override with DSN if provided
	if dsn != "" {
		cfg.Host = ""
		cfg.Port = 0
	}

	db, err := sqlx.Connect("postgres", dsn)
	if err != nil {
		t.Skipf("skipping test: database not available: %v", err)
	}

	// Configure connection pool
	db.SetMaxOpenConns(cfg.MaxOpenConns)
	db.SetMaxIdleConns(cfg.MaxIdleConns)
	db.SetConnMaxLifetime(cfg.ConnMaxLifetime)

	// Verify connection
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := db.PingContext(ctx); err != nil {
		t.Skipf("skipping test: cannot ping database: %v", err)
	}

	t.Cleanup(func() {
		db.Close()
	})

	return &DB{
		DB:           db,
		queryTimeout: cfg.QueryTimeout,
	}
}

// createTestRestaurant creates a test restaurant and returns its ID.
func createTestRestaurant(t *testing.T, db *DB) uuid.UUID {
	t.Helper()

	restaurantID := uuid.New()
	query := `
		INSERT INTO restaurants (id, name, slug, timezone, created_at, updated_at)
		VALUES ($1, $2, $3, 'America/New_York', NOW(), NOW())
	`
	_, err := db.DB.ExecContext(context.Background(), query,
		restaurantID,
		"Test Restaurant "+uuid.New().String()[:8],
		"test-restaurant-"+uuid.New().String()[:8],
	)
	require.NoError(t, err)

	t.Cleanup(func() {
		// Clean up test restaurant and related data
		ctx := context.Background()
		_, _ = db.DB.ExecContext(ctx, "DELETE FROM stock_movements WHERE restaurant_id = $1", restaurantID)
		_, _ = db.DB.ExecContext(ctx, "DELETE FROM supplies WHERE restaurant_id = $1", restaurantID)
		_, _ = db.DB.ExecContext(ctx, "DELETE FROM ingredients WHERE restaurant_id = $1", restaurantID)
		_, _ = db.DB.ExecContext(ctx, "DELETE FROM restaurants WHERE id = $1", restaurantID)
	})

	return restaurantID
}

// createTestUser creates a test user and returns its ID.
func createTestUser(t *testing.T, db *DB, restaurantID uuid.UUID) uuid.UUID {
	t.Helper()

	userID := uuid.New()
	query := `
		INSERT INTO users (id, restaurant_id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, 'hash', 'Test', 'User', 'staff', true, NOW(), NOW())
	`
	_, err := db.DB.ExecContext(context.Background(), query,
		userID,
		restaurantID,
		"testuser-"+uuid.New().String()[:8]+"@example.com",
	)
	require.NoError(t, err)

	t.Cleanup(func() {
		ctx := context.Background()
		_, _ = db.DB.ExecContext(ctx, "DELETE FROM users WHERE id = $1", userID)
	})

	return userID
}
