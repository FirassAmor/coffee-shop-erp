package domain

import (
	"time"

	"github.com/google/uuid"
	"github.com/lib/pq"
)

// MenuCategory represents a category of menu items (e.g., "Hot Drinks", "Pastries").
type MenuCategory struct {
	ID           uuid.UUID  `db:"id" json:"id"`
	RestaurantID uuid.UUID  `db:"restaurant_id" json:"restaurant_id"`
	Name         string     `db:"name" json:"name"`
	Description  *string    `db:"description" json:"description,omitempty"`
	Image        *string    `db:"image" json:"image,omitempty"`
	SortOrder    int        `db:"sort_order" json:"sort_order"`
	IsActive     bool       `db:"is_active" json:"is_active"`
	CreatedAt    time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt    time.Time  `db:"updated_at" json:"updated_at"`
	DeletedAt    *time.Time `db:"deleted_at" json:"deleted_at,omitempty"`

	// Loaded via joins
	Items []MenuItem `db:"-" json:"items,omitempty"`
}

// MenuItem represents a single menu item.
type MenuItem struct {
	ID          uuid.UUID      `db:"id" json:"id"`
	CategoryID  uuid.UUID      `db:"category_id" json:"category_id"`
	Name        string         `db:"name" json:"name"`
	Description *string        `db:"description" json:"description,omitempty"`
	Price       int64          `db:"price" json:"price"` // Price in cents
	Image       *string        `db:"image" json:"image,omitempty"`
	SortOrder   int            `db:"sort_order" json:"sort_order"`
	IsAvailable bool           `db:"is_available" json:"is_available"`
	IsFeatured  bool           `db:"is_featured" json:"is_featured"`
	PrepTime    *int           `db:"prep_time" json:"prep_time,omitempty"` // Preparation time in minutes
	Calories    *int           `db:"calories" json:"calories,omitempty"`
	Allergens   pq.StringArray `db:"allergens" json:"allergens,omitempty"`
	Tags        pq.StringArray `db:"tags" json:"tags,omitempty"`
	CreatedAt   time.Time      `db:"created_at" json:"created_at"`
	UpdatedAt   time.Time      `db:"updated_at" json:"updated_at"`
	DeletedAt   *time.Time     `db:"deleted_at" json:"deleted_at,omitempty"`

	// Loaded via joins
	Options  []MenuItemOption  `db:"-" json:"options,omitempty"`
	Variants []MenuItemVariant `db:"-" json:"variants,omitempty"`
}

// PriceFloat returns the price as a float64 (dollars).
func (m *MenuItem) PriceFloat() float64 {
	return float64(m.Price) / 100.0
}

// MenuItemVariant represents a variant of a menu item (e.g., size: Small, Medium, Large).
type MenuItemVariant struct {
	ID        uuid.UUID `db:"id" json:"id"`
	ItemID    uuid.UUID `db:"item_id" json:"item_id"`
	Name      string    `db:"name" json:"name"`             // e.g., "Small", "Large"
	PriceDiff int64     `db:"price_diff" json:"price_diff"` // Price difference in cents (can be negative)
	IsDefault bool      `db:"is_default" json:"is_default"`
	SortOrder int       `db:"sort_order" json:"sort_order"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
	UpdatedAt time.Time `db:"updated_at" json:"updated_at"`
}

// MenuItemOption represents an optional add-on (e.g., "Extra Shot", "Oat Milk").
type MenuItemOption struct {
	ID          uuid.UUID `db:"id" json:"id"`
	ItemID      uuid.UUID `db:"item_id" json:"item_id"`
	Name        string    `db:"name" json:"name"`
	Price       int64     `db:"price" json:"price"`             // Additional price in cents
	IsMultiple  bool      `db:"is_multiple" json:"is_multiple"` // Can select multiple
	MaxQuantity int       `db:"max_quantity" json:"max_quantity"`
	IsAvailable bool      `db:"is_available" json:"is_available"`
	SortOrder   int       `db:"sort_order" json:"sort_order"`
	CreatedAt   time.Time `db:"created_at" json:"created_at"`
	UpdatedAt   time.Time `db:"updated_at" json:"updated_at"`
}

// MenuFilter contains filters for querying menu items.
type MenuFilter struct {
	RestaurantID *uuid.UUID
	CategoryID   *uuid.UUID
	IsAvailable  *bool
	IsFeatured   *bool
	Search       *string
	Tags         []string
	Limit        int
	Offset       int
}

// CategoryFilter contains filters for querying categories.
type CategoryFilter struct {
	RestaurantID *uuid.UUID
	IsActive     *bool
	Limit        int
	Offset       int
}

// MenuRepository defines the interface for menu data access.
type MenuRepository interface {
	// Category operations
	CreateCategory(category *MenuCategory) error
	GetCategoryByID(id uuid.UUID) (*MenuCategory, error)
	UpdateCategory(category *MenuCategory) error
	DeleteCategory(id uuid.UUID) error
	ListCategories(filter CategoryFilter) ([]*MenuCategory, error)
	ReorderCategories(restaurantID uuid.UUID, orderedIDs []uuid.UUID) error

	// Item operations
	CreateItem(item *MenuItem) error
	GetItemByID(id uuid.UUID) (*MenuItem, error)
	UpdateItem(item *MenuItem) error
	DeleteItem(id uuid.UUID) error
	ListItems(filter MenuFilter) ([]*MenuItem, int, error)
	SetItemAvailability(id uuid.UUID, available bool) error
	ReorderItems(categoryID uuid.UUID, orderedIDs []uuid.UUID) error

	// Variant operations
	CreateVariant(variant *MenuItemVariant) error
	UpdateVariant(variant *MenuItemVariant) error
	DeleteVariant(id uuid.UUID) error
	GetVariantsByItemID(itemID uuid.UUID) ([]MenuItemVariant, error)
	GetVariantByID(id uuid.UUID) (*MenuItemVariant, error)

	// Option operations
	CreateOption(option *MenuItemOption) error
	UpdateOption(option *MenuItemOption) error
	DeleteOption(id uuid.UUID) error
	GetOptionsByItemID(itemID uuid.UUID) ([]MenuItemOption, error)
	GetOptionByID(id uuid.UUID) (*MenuItemOption, error)

	// Full menu retrieval
	GetFullMenu(restaurantID uuid.UUID) ([]*MenuCategory, error)
}
