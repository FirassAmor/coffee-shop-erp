// Package main provides the database migration CLI tool.
// Usage:
//
//	go run cmd/migrate/main.go up        - Run all pending migrations
//	go run cmd/migrate/main.go down      - Rollback last migration
//	go run cmd/migrate/main.go down-all  - Rollback all migrations
//	go run cmd/migrate/main.go status    - Show migration status
//	go run cmd/migrate/main.go force N   - Force migration version to N
package main

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
)

const migrationsPath = "file://migrations"

func main() {
	if len(os.Args) < 2 {
		printUsage()
		os.Exit(1)
	}

	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error loading config: %v\n", err)
		os.Exit(1)
	}

	// Build database URL
	var dbURL string
	if strings.HasPrefix(cfg.Database.Host, "/") {
		// Unix socket connection (Cloud SQL)
		dbURL = fmt.Sprintf(
			"postgres://%s:%s@/%s?host=%s&sslmode=%s",
			cfg.Database.User,
			cfg.Database.Password,
			cfg.Database.Name,
			cfg.Database.Host,
			cfg.Database.SSLMode,
		)
	} else {
		// TCP connection (local / Docker)
		dbURL = fmt.Sprintf(
			"postgres://%s:%s@%s:%d/%s?sslmode=%s",
			cfg.Database.User,
			cfg.Database.Password,
			cfg.Database.Host,
			cfg.Database.Port,
			cfg.Database.Name,
			cfg.Database.SSLMode,
		)
	}

	// Create migrate instance
	m, err := migrate.New(migrationsPath, dbURL)
	if err != nil {
		fmt.Fprintf(os.Stderr, "Error creating migrate instance: %v\n", err)
		os.Exit(1)
	}
	defer m.Close()

	// Execute command
	command := os.Args[1]
	switch command {
	case "up":
		err = runUp(m)
	case "down":
		err = runDown(m)
	case "down-all":
		err = runDownAll(m)
	case "status":
		err = runStatus(m)
	case "force":
		if len(os.Args) < 3 {
			fmt.Fprintln(os.Stderr, "Error: force requires a version number")
			os.Exit(1)
		}
		version, parseErr := strconv.Atoi(os.Args[2])
		if parseErr != nil {
			fmt.Fprintf(os.Stderr, "Error: invalid version number: %s\n", os.Args[2])
			os.Exit(1)
		}
		err = runForce(m, version)
	default:
		fmt.Fprintf(os.Stderr, "Unknown command: %s\n", command)
		printUsage()
		os.Exit(1)
	}

	if err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}

// runUp applies all pending migrations.
func runUp(m *migrate.Migrate) error {
	fmt.Println("Running migrations...")
	err := m.Up()
	if errors.Is(err, migrate.ErrNoChange) {
		fmt.Println("No pending migrations.")
		return nil
	}
	if err != nil {
		return fmt.Errorf("migration up failed: %w", err)
	}
	fmt.Println("Migrations applied successfully!")
	return nil
}

// runDown rolls back the last migration.
func runDown(m *migrate.Migrate) error {
	fmt.Println("Rolling back last migration...")
	err := m.Steps(-1)
	if errors.Is(err, migrate.ErrNoChange) {
		fmt.Println("No migrations to rollback.")
		return nil
	}
	if err != nil {
		return fmt.Errorf("migration down failed: %w", err)
	}
	fmt.Println("Rollback completed successfully!")
	return nil
}

// runDownAll rolls back all migrations.
func runDownAll(m *migrate.Migrate) error {
	fmt.Println("Rolling back ALL migrations...")
	err := m.Down()
	if errors.Is(err, migrate.ErrNoChange) {
		fmt.Println("No migrations to rollback.")
		return nil
	}
	if err != nil {
		return fmt.Errorf("migration down-all failed: %w", err)
	}
	fmt.Println("All migrations rolled back successfully!")
	return nil
}

// runStatus displays the current migration status.
func runStatus(m *migrate.Migrate) error {
	version, dirty, err := m.Version()
	if errors.Is(err, migrate.ErrNilVersion) {
		fmt.Println("No migrations have been applied yet.")
		return nil
	}
	if err != nil {
		return fmt.Errorf("failed to get migration status: %w", err)
	}

	fmt.Printf("Current migration version: %d\n", version)
	if dirty {
		fmt.Println("WARNING: Database is in a dirty state!")
		fmt.Println("Run 'force <version>' to fix, then retry the migration.")
	}
	return nil
}

// runForce forces the migration version to a specific number.
func runForce(m *migrate.Migrate, version int) error {
	fmt.Printf("Forcing migration version to %d...\n", version)
	err := m.Force(version)
	if err != nil {
		return fmt.Errorf("force failed: %w", err)
	}
	fmt.Printf("Migration version forced to %d\n", version)
	return nil
}

func printUsage() {
	fmt.Println("Usage: go run cmd/migrate/main.go <command>")
	fmt.Println("")
	fmt.Println("Commands:")
	fmt.Println("  up        Run all pending migrations")
	fmt.Println("  down      Rollback last migration")
	fmt.Println("  down-all  Rollback all migrations")
	fmt.Println("  status    Show current migration version")
	fmt.Println("  force N   Force migration version to N")
}
