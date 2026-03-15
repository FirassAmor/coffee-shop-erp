// Package main provides the database seeding tool.
// It populates the database with sample data for development and testing.
package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"github.com/coffee-shop-erp/backend/internal/config"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/repository/postgres"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	fmt.Println("Starting database seeding...")
	if err := run(); err != nil {
		fmt.Fprintf(os.Stderr, "Error: %v\n", err)
		os.Exit(1)
	}
}

func run() error {
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("loading config: %w", err)
	}

	// Connect to database
	db, err := postgres.NewConnection(&cfg.Database)
	if err != nil {
		return fmt.Errorf("connecting to database: %w", err)
	}
	defer db.Close()

	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()

	// Seed data - order matters due to foreign key constraints
	// 1. First create users without restaurant_id (for owner reference)
	if err := seedUsersWithoutRestaurant(ctx, db); err != nil {
		return fmt.Errorf("seeding users: %w", err)
	}

	// 2. Then create restaurants (references owner user)
	if err := seedRestaurants(ctx, db); err != nil {
		return fmt.Errorf("seeding restaurants: %w", err)
	}

	// 3. Then update users with restaurant_id
	if err := seedUpdateUsersWithRestaurant(ctx, db); err != nil {
		return fmt.Errorf("updating users with restaurant: %w", err)
	}

	if err := seedMenuCategories(ctx, db); err != nil {
		return fmt.Errorf("seeding menu categories: %w", err)
	}

	if err := seedMenuItems(ctx, db); err != nil {
		return fmt.Errorf("seeding menu items: %w", err)
	}

	if err := seedTables(ctx, db); err != nil {
		return fmt.Errorf("seeding tables: %w", err)
	}

	if err := seedSuperAdmin(ctx, db); err != nil {
		return fmt.Errorf("seeding super admin: %w", err)
	}

	fmt.Println("Database seeding completed successfully!")
	return nil
}

func seedUsersWithoutRestaurant(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding users...")

	// Hash password for all users
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("password123"), bcrypt.DefaultCost)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	users := []domain.User{
		{
			ID:           uuid.New(),
			Email:        "owner@coffeeshop.com",
			PasswordHash: string(hashedPassword),
			FirstName:    "John",
			LastName:     "Owner",
			Role:         domain.RoleOwner,
			Status:       domain.UserStatusActive,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           uuid.New(),
			Email:        "manager@coffeeshop.com",
			PasswordHash: string(hashedPassword),
			FirstName:    "Jane",
			LastName:     "Manager",
			Role:         domain.RoleManager,
			Status:       domain.UserStatusActive,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           uuid.New(),
			Email:        "staff@coffeeshop.com",
			PasswordHash: string(hashedPassword),
			FirstName:    "Bob",
			LastName:     "Staff",
			Role:         domain.RoleStaff,
			Status:       domain.UserStatusActive,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
		{
			ID:           uuid.New(),
			Email:        "kitchen@coffeeshop.com",
			PasswordHash: string(hashedPassword),
			FirstName:    "Chef",
			LastName:     "Kitchen",
			Role:         domain.RoleKitchen,
			Status:       domain.UserStatusActive,
			CreatedAt:    time.Now(),
			UpdatedAt:    time.Now(),
		},
	}

	for i := range users {
		user := &users[i]
		query := `
			INSERT INTO users (id, email, password_hash, first_name, last_name, role, status, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
			ON CONFLICT (email) DO NOTHING
		`
		_, err := db.ExecContext(ctx, query,
			user.ID, user.Email, user.PasswordHash, user.FirstName, user.LastName,
			user.Role, user.Status, user.CreatedAt, user.UpdatedAt,
		)
		if err != nil {
			return fmt.Errorf("failed to insert user %s: %w", user.Email, err)
		}
	}

	fmt.Printf("  Seeded %d users\n", len(users))
	return nil
}

func seedUpdateUsersWithRestaurant(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Updating users with restaurant ID...")

	restaurantID := uuid.MustParse("550e8400-e29b-41d4-a716-446655440001")

	query := `
		UPDATE users 
		SET restaurant_id = $1 
		WHERE email IN ('owner@coffeeshop.com', 'manager@coffeeshop.com', 'staff@coffeeshop.com', 'kitchen@coffeeshop.com')
	`
	result, err := db.ExecContext(ctx, query, restaurantID)
	if err != nil {
		return fmt.Errorf("failed to update users with restaurant: %w", err)
	}

	rows, _ := result.RowsAffected() //nolint:errcheck
	fmt.Printf("  Updated %d users with restaurant ID\n", rows)
	return nil
}

func seedRestaurants(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding restaurants...")

	// Get owner user ID
	var ownerID uuid.UUID
	err := db.GetContext(ctx, &ownerID, "SELECT id FROM users WHERE email = $1", "owner@coffeeshop.com")
	if err != nil {
		return fmt.Errorf("failed to get owner user: %w", err)
	}

	restaurants := []struct {
		ID          uuid.UUID
		Name        string
		Slug        string
		Description string
		Address     string
		Phone       string
	}{
		{
			ID:          uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"),
			Name:        "Downtown Coffee House",
			Slug:        "downtown-coffee-house",
			Description: "A cozy coffee shop in the heart of downtown",
			Address:     "123 Main Street, Downtown",
			Phone:       "+1-555-0101",
		},
		{
			ID:          uuid.MustParse("550e8400-e29b-41d4-a716-446655440002"),
			Name:        "Seaside Café",
			Slug:        "seaside-cafe",
			Description: "Ocean view café with fresh pastries",
			Address:     "456 Beach Boulevard",
			Phone:       "+1-555-0102",
		},
	}

	for _, r := range restaurants {
		query := `
			INSERT INTO restaurants (id, owner_id, name, slug, description, address, phone, status, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', NOW(), NOW())
			ON CONFLICT (slug) DO NOTHING
		`
		_, err := db.ExecContext(ctx, query, r.ID, ownerID, r.Name, r.Slug, r.Description, r.Address, r.Phone)
		if err != nil {
			return fmt.Errorf("failed to insert restaurant %s: %w", r.Name, err)
		}
	}

	fmt.Printf("  Seeded %d restaurants\n", len(restaurants))
	return nil
}

func seedMenuCategories(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding menu categories...")

	categories := []struct {
		ID           uuid.UUID
		RestaurantID uuid.UUID
		Name         string
		Description  string
		SortOrder    int
	}{
		{
			ID:           uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"),
			RestaurantID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"),
			Name:         "Hot Drinks",
			Description:  "Freshly brewed coffee and hot beverages",
			SortOrder:    1,
		},
		{
			ID:           uuid.MustParse("660e8400-e29b-41d4-a716-446655440002"),
			RestaurantID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"),
			Name:         "Cold Drinks",
			Description:  "Refreshing cold beverages and iced coffee",
			SortOrder:    2,
		},
		{
			ID:           uuid.MustParse("660e8400-e29b-41d4-a716-446655440003"),
			RestaurantID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"),
			Name:         "Pastries",
			Description:  "Fresh baked goods and pastries",
			SortOrder:    3,
		},
		{
			ID:           uuid.MustParse("660e8400-e29b-41d4-a716-446655440004"),
			RestaurantID: uuid.MustParse("550e8400-e29b-41d4-a716-446655440001"),
			Name:         "Sandwiches",
			Description:  "Light meals and sandwiches",
			SortOrder:    4,
		},
	}

	for i := range categories {
		c := &categories[i]
		query := `
			INSERT INTO menu_categories (id, restaurant_id, name, description, sort_order, is_active, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, true, NOW(), NOW())
			ON CONFLICT DO NOTHING
		`
		_, err := db.ExecContext(ctx, query, c.ID, c.RestaurantID, c.Name, c.Description, c.SortOrder)
		if err != nil {
			return fmt.Errorf("failed to insert category %s: %w", c.Name, err)
		}
	}

	fmt.Printf("  Seeded %d menu categories\n", len(categories))
	return nil
}

func seedMenuItems(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding menu items...")

	items := []struct {
		ID          uuid.UUID
		CategoryID  uuid.UUID
		Name        string
		Description string
		Price       int64 // Price in cents
		SortOrder   int
	}{
		// Hot Drinks
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"), "Espresso", "Rich and bold single shot", 295, 1},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"), "Americano", "Espresso with hot water", 345, 2},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"), "Cappuccino", "Espresso with steamed milk foam", 445, 3},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"), "Latte", "Espresso with steamed milk", 495, 4},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440001"), "Mocha", "Espresso with chocolate and milk", 545, 5},

		// Cold Drinks
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440002"), "Iced Americano", "Chilled espresso with cold water", 395, 1},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440002"), "Iced Latte", "Espresso with cold milk over ice", 545, 2},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440002"), "Cold Brew", "Slow-steeped for 20 hours", 495, 3},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440002"), "Frappe", "Blended iced coffee drink", 595, 4},

		// Pastries
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440003"), "Croissant", "Buttery French pastry", 395, 1},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440003"), "Chocolate Muffin", "Rich chocolate muffin", 345, 2},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440003"), "Blueberry Scone", "Fresh baked scone with blueberries", 395, 3},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440003"), "Cinnamon Roll", "Warm cinnamon roll with icing", 445, 4},

		// Sandwiches
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440004"), "Turkey Club", "Turkey, bacon, lettuce, tomato", 895, 1},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440004"), "Caprese Panini", "Mozzarella, tomato, basil, pesto", 845, 2},
		{uuid.New(), uuid.MustParse("660e8400-e29b-41d4-a716-446655440004"), "Veggie Wrap", "Hummus, vegetables, mixed greens", 795, 3},
	}

	for _, item := range items {
		query := `
			INSERT INTO menu_items (id, category_id, name, description, price, sort_order, is_available, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, true, NOW(), NOW())
			ON CONFLICT DO NOTHING
		`
		_, err := db.ExecContext(ctx, query, item.ID, item.CategoryID, item.Name, item.Description, item.Price, item.SortOrder)
		if err != nil {
			return fmt.Errorf("failed to insert item %s: %w", item.Name, err)
		}
	}

	fmt.Printf("  Seeded %d menu items\n", len(items))
	return nil
}

func seedTables(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding tables...")

	restaurantID := uuid.MustParse("550e8400-e29b-41d4-a716-446655440001")

	for i := 1; i <= 10; i++ {
		tableID := uuid.New()
		qrCode := fmt.Sprintf("QR-%s-%d", restaurantID.String()[:8], i)

		query := `
			INSERT INTO tables (id, restaurant_id, table_number, qr_code, capacity, status, created_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, 'available', NOW(), NOW())
			ON CONFLICT DO NOTHING
		`
		capacity := 2
		if i > 5 {
			capacity = 4
		}

		_, err := db.ExecContext(ctx, query, tableID, restaurantID, i, qrCode, capacity)
		if err != nil {
			return fmt.Errorf("failed to insert table %d: %w", i, err)
		}
	}

	fmt.Println("  Seeded 10 tables")
	return nil
}

func seedSuperAdmin(ctx context.Context, db *postgres.DB) error {
	fmt.Println("Seeding super admin...")

	// Check if admin_users table exists (migration 000011 must be applied)
	var exists bool
	err := db.GetContext(ctx, &exists, `
		SELECT EXISTS (
			SELECT 1 FROM information_schema.tables
			WHERE table_name = 'admin_users'
		)
	`)
	if err != nil {
		return fmt.Errorf("failed to check admin_users table: %w", err)
	}
	if !exists {
		fmt.Println("  Skipping super admin seed: admin_users table does not exist (run migration 000011 first)")
		return nil
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("ChangeMe123!"), 12)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	query := `
		INSERT INTO admin_users (email, password_hash, full_name)
		VALUES ($1, $2, $3)
		ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
	`
	_, err = db.ExecContext(ctx, query, "admin@yourplatform.com", string(hashedPassword), "Platform Admin")
	if err != nil {
		return fmt.Errorf("failed to insert super admin: %w", err)
	}

	fmt.Println("  Seeded super admin (admin@yourplatform.com)")
	return nil
}
