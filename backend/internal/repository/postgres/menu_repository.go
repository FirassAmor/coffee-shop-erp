package postgres

import (
	"context"
	"database/sql"
	stderrors "errors"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

// MenuRepository implements domain.MenuRepository using PostgreSQL.
type MenuRepository struct {
	db *DB
}

// NewMenuRepository creates a new MenuRepository.
func NewMenuRepository(db *DB) *MenuRepository {
	return &MenuRepository{db: db}
}

// CreateCategory inserts a new category.
func (r *MenuRepository) CreateCategory(category *domain.MenuCategory) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		INSERT INTO menu_categories (id, restaurant_id, name, description, image, sort_order, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`

	now := time.Now()
	category.ID = uuid.New()
	category.CreatedAt = now
	category.UpdatedAt = now

	_, err := r.db.ExecContext(ctx, query,
		category.ID,
		category.RestaurantID,
		category.Name,
		category.Description,
		category.Image,
		category.SortOrder,
		category.IsActive,
		category.CreatedAt,
		category.UpdatedAt,
	)

	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create category")
	}

	return nil
}

// GetCategoryByID retrieves a category by ID.
func (r *MenuRepository) GetCategoryByID(id uuid.UUID) (*domain.MenuCategory, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, restaurant_id, name, description, image, sort_order, is_active, created_at, updated_at, deleted_at
		FROM menu_categories
		WHERE id = $1 AND deleted_at IS NULL
	`

	var category domain.MenuCategory
	err := r.db.GetContext(ctx, &category, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeCategoryNotFound, "category not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get category")
	}

	return &category, nil
}

// UpdateCategory updates a category.
func (r *MenuRepository) UpdateCategory(category *domain.MenuCategory) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE menu_categories SET
			name = $2, description = $3, image = $4, sort_order = $5, is_active = $6, updated_at = $7
		WHERE id = $1 AND deleted_at IS NULL
	`

	category.UpdatedAt = time.Now()

	result, err := r.db.ExecContext(ctx, query,
		category.ID,
		category.Name,
		category.Description,
		category.Image,
		category.SortOrder,
		category.IsActive,
		category.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update category")
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeCategoryNotFound, "category not found")
	}

	return nil
}

// DeleteCategory soft-deletes a category.
func (r *MenuRepository) DeleteCategory(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	now := time.Now()

	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		// Soft delete category
		result, err := tx.ExecContext(ctx,
			"UPDATE menu_categories SET deleted_at = $2, updated_at = $2 WHERE id = $1 AND deleted_at IS NULL",
			id, now,
		)
		if err != nil {
			return err
		}

		rows, rowsErr := result.RowsAffected()
		if rowsErr != nil {
			return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
		}
		if rows == 0 {
			return errors.New(errors.CodeCategoryNotFound, "category not found")
		}

		// Soft delete all items in this category
		_, err = tx.ExecContext(ctx,
			"UPDATE menu_items SET deleted_at = $2, updated_at = $2 WHERE category_id = $1 AND deleted_at IS NULL",
			id, now,
		)

		return err
	})
}

// ListCategories retrieves categories based on filters.
func (r *MenuRepository) ListCategories(filter domain.CategoryFilter) ([]*domain.MenuCategory, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

	conditions = append(conditions, "deleted_at IS NULL")

	if filter.RestaurantID != nil {
		conditions = append(conditions, fmt.Sprintf("restaurant_id = $%d", argNum))
		args = append(args, *filter.RestaurantID)
		argNum++
	}

	if filter.IsActive != nil {
		conditions = append(conditions, fmt.Sprintf("is_active = $%d", argNum))
		args = append(args, *filter.IsActive)
	}

	whereClause := strings.Join(conditions, " AND ")

	query := fmt.Sprintf(`
		SELECT id, restaurant_id, name, description, image, sort_order, is_active, created_at, updated_at, deleted_at
		FROM menu_categories
		WHERE %s
		ORDER BY sort_order, name
	`, whereClause)

	var categories []*domain.MenuCategory
	if err := r.db.SelectContext(ctx, &categories, query, args...); err != nil {
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to list categories")
	}

	return categories, nil
}

// ReorderCategories updates the sort order of categories.
func (r *MenuRepository) ReorderCategories(restaurantID uuid.UUID, orderedIDs []uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		for i, id := range orderedIDs {
			_, err := tx.ExecContext(ctx,
				"UPDATE menu_categories SET sort_order = $2, updated_at = $3 WHERE id = $1 AND restaurant_id = $4",
				id, i+1, time.Now(), restaurantID,
			)
			if err != nil {
				return err
			}
		}
		return nil
	})
}

// CreateItem inserts a new menu item.
func (r *MenuRepository) CreateItem(item *domain.MenuItem) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		INSERT INTO menu_items (
			id, category_id, name, description, price, image, sort_order,
			is_available, is_featured, prep_time, calories, allergens, tags,
			created_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
	`

	now := time.Now()
	item.ID = uuid.New()
	item.CreatedAt = now
	item.UpdatedAt = now

	_, err := r.db.ExecContext(ctx, query,
		item.ID,
		item.CategoryID,
		item.Name,
		item.Description,
		item.Price,
		item.Image,
		item.SortOrder,
		item.IsAvailable,
		item.IsFeatured,
		item.PrepTime,
		item.Calories,
		pq.Array(item.Allergens),
		pq.Array(item.Tags),
		item.CreatedAt,
		item.UpdatedAt,
	)

	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to create menu item")
	}

	return nil
}

// GetItemByID retrieves a menu item by ID with options and variants.
func (r *MenuRepository) GetItemByID(id uuid.UUID) (*domain.MenuItem, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		SELECT id, category_id, name, description, price, image, sort_order,
			   is_available, is_featured, prep_time, calories, allergens, tags,
			   created_at, updated_at, deleted_at
		FROM menu_items
		WHERE id = $1 AND deleted_at IS NULL
	`

	var item domain.MenuItem
	err := r.db.GetContext(ctx, &item, query, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeItemNotFound, "menu item not found")
		}
		return nil, errors.Wrap(err, errors.CodeDBQuery, "failed to get menu item")
	}

	// Load variants and options
	variants, varErr := r.GetVariantsByItemID(id)
	if varErr != nil {
		return nil, fmt.Errorf("failed to get variants: %w", varErr)
	}
	options, optErr := r.GetOptionsByItemID(id)
	if optErr != nil {
		return nil, fmt.Errorf("failed to get options: %w", optErr)
	}
	item.Variants = variants
	item.Options = options

	return &item, nil
}

// UpdateItem updates a menu item.
func (r *MenuRepository) UpdateItem(item *domain.MenuItem) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `
		UPDATE menu_items SET
			name = $2, description = $3, price = $4, image = $5, sort_order = $6,
			is_available = $7, is_featured = $8, prep_time = $9, calories = $10,
			allergens = $11, tags = $12, updated_at = $13
		WHERE id = $1 AND deleted_at IS NULL
	`

	item.UpdatedAt = time.Now()

	result, err := r.db.ExecContext(ctx, query,
		item.ID,
		item.Name,
		item.Description,
		item.Price,
		item.Image,
		item.SortOrder,
		item.IsAvailable,
		item.IsFeatured,
		item.PrepTime,
		item.Calories,
		pq.Array(item.Allergens),
		pq.Array(item.Tags),
		item.UpdatedAt,
	)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to update menu item")
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeItemNotFound, "menu item not found")
	}

	return nil
}

// DeleteItem soft-deletes a menu item.
func (r *MenuRepository) DeleteItem(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE menu_items SET deleted_at = $2, updated_at = $2 WHERE id = $1 AND deleted_at IS NULL`

	now := time.Now()
	result, err := r.db.ExecContext(ctx, query, id, now)
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to delete menu item")
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return errors.Wrap(rowsErr, errors.CodeDBQuery, "failed to get rows affected")
	}
	if rows == 0 {
		return errors.New(errors.CodeItemNotFound, "menu item not found")
	}

	return nil
}

// ListItems retrieves menu items based on filters.
func (r *MenuRepository) ListItems(filter domain.MenuFilter) ([]*domain.MenuItem, int, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var conditions []string
	var args []interface{}
	argNum := 1

	conditions = append(conditions, "mi.deleted_at IS NULL")

	if filter.CategoryID != nil {
		conditions = append(conditions, fmt.Sprintf("mi.category_id = $%d", argNum))
		args = append(args, *filter.CategoryID)
		argNum++
	}

	if filter.RestaurantID != nil {
		conditions = append(conditions, fmt.Sprintf("mc.restaurant_id = $%d", argNum))
		args = append(args, *filter.RestaurantID)
		argNum++
	}

	if filter.IsAvailable != nil {
		conditions = append(conditions, fmt.Sprintf("mi.is_available = $%d", argNum))
		args = append(args, *filter.IsAvailable)
		argNum++
	}

	if filter.IsFeatured != nil {
		conditions = append(conditions, fmt.Sprintf("mi.is_featured = $%d", argNum))
		args = append(args, *filter.IsFeatured)
		argNum++
	}

	if filter.Search != nil && *filter.Search != "" {
		conditions = append(conditions, fmt.Sprintf("(mi.name ILIKE $%d OR mi.description ILIKE $%d)", argNum, argNum))
		args = append(args, "%"+*filter.Search+"%")
		argNum++
	}

	whereClause := strings.Join(conditions, " AND ")

	// Count total
	countQuery := fmt.Sprintf(`
		SELECT COUNT(*)
		FROM menu_items mi
		JOIN menu_categories mc ON mi.category_id = mc.id
		WHERE %s
	`, whereClause)

	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to count menu items")
	}

	// Get items (use COALESCE for array fields to avoid NULL scan issues)
	query := fmt.Sprintf(`
		SELECT mi.id, mi.category_id, mi.name, mi.description, mi.price, mi.image, mi.sort_order,
			   mi.is_available, mi.is_featured, mi.prep_time, mi.calories,
			   COALESCE(mi.allergens, '{}') as allergens,
			   COALESCE(mi.tags, '{}') as tags,
			   mi.created_at, mi.updated_at, mi.deleted_at
		FROM menu_items mi
		JOIN menu_categories mc ON mi.category_id = mc.id
		WHERE %s
		ORDER BY mi.sort_order, mi.name
		LIMIT $%d OFFSET $%d
	`, whereClause, argNum, argNum+1)

	limit := filter.Limit
	if limit <= 0 {
		limit = 50
	}
	args = append(args, limit, filter.Offset)

	var items []*domain.MenuItem
	if err := r.db.SelectContext(ctx, &items, query, args...); err != nil {
		return nil, 0, errors.Wrap(err, errors.CodeDBQuery, "failed to list menu items")
	}

	return items, total, nil
}

// SetItemAvailability updates item availability.
func (r *MenuRepository) SetItemAvailability(id uuid.UUID, available bool) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	query := `UPDATE menu_items SET is_available = $2, updated_at = $3 WHERE id = $1 AND deleted_at IS NULL`

	_, err := r.db.ExecContext(ctx, query, id, available, time.Now())
	if err != nil {
		return errors.Wrap(err, errors.CodeDBQuery, "failed to set item availability")
	}

	return nil
}

// ReorderItems updates the sort order of items.
func (r *MenuRepository) ReorderItems(categoryID uuid.UUID, orderedIDs []uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	return r.db.InTransaction(ctx, func(tx *sqlx.Tx) error {
		for i, id := range orderedIDs {
			_, err := tx.ExecContext(ctx,
				"UPDATE menu_items SET sort_order = $2, updated_at = $3 WHERE id = $1 AND category_id = $4",
				id, i+1, time.Now(), categoryID,
			)
			if err != nil {
				return err
			}
		}
		return nil
	})
}

// Variant and Option methods (simplified implementations)

func (r *MenuRepository) CreateVariant(variant *domain.MenuItemVariant) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	variant.ID = uuid.New()
	variant.CreatedAt = time.Now()
	variant.UpdatedAt = variant.CreatedAt

	query := `
		INSERT INTO menu_item_variants (id, item_id, name, price_diff, is_default, sort_order, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	_, err := r.db.ExecContext(ctx, query,
		variant.ID, variant.ItemID, variant.Name, variant.PriceDiff,
		variant.IsDefault, variant.SortOrder, variant.CreatedAt, variant.UpdatedAt,
	)
	return err
}

func (r *MenuRepository) UpdateVariant(variant *domain.MenuItemVariant) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	variant.UpdatedAt = time.Now()
	query := `UPDATE menu_item_variants SET name = $2, price_diff = $3, is_default = $4, sort_order = $5, updated_at = $6 WHERE id = $1`
	_, err := r.db.ExecContext(ctx, query, variant.ID, variant.Name, variant.PriceDiff, variant.IsDefault, variant.SortOrder, variant.UpdatedAt)
	return err
}

func (r *MenuRepository) DeleteVariant(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	_, err := r.db.ExecContext(ctx, "DELETE FROM menu_item_variants WHERE id = $1", id)
	return err
}

func (r *MenuRepository) GetVariantsByItemID(itemID uuid.UUID) ([]domain.MenuItemVariant, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var variants []domain.MenuItemVariant
	err := r.db.SelectContext(ctx, &variants, `
		SELECT id, item_id, name, price_diff, is_default, sort_order, created_at, updated_at
		FROM menu_item_variants WHERE item_id = $1 ORDER BY sort_order
	`, itemID)
	return variants, err
}

func (r *MenuRepository) GetVariantByID(id uuid.UUID) (*domain.MenuItemVariant, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var variant domain.MenuItemVariant
	err := r.db.GetContext(ctx, &variant, `
		SELECT id, item_id, name, price_diff, is_default, sort_order, created_at, updated_at
		FROM menu_item_variants WHERE id = $1
	`, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeNotFound, "variant not found")
		}
		return nil, err
	}
	return &variant, nil
}

func (r *MenuRepository) CreateOption(option *domain.MenuItemOption) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	option.ID = uuid.New()
	option.CreatedAt = time.Now()
	option.UpdatedAt = option.CreatedAt

	query := `
		INSERT INTO menu_item_options (id, item_id, name, price, is_multiple, max_quantity, is_available, sort_order, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
	`

	_, err := r.db.ExecContext(ctx, query,
		option.ID, option.ItemID, option.Name, option.Price, option.IsMultiple,
		option.MaxQuantity, option.IsAvailable, option.SortOrder, option.CreatedAt, option.UpdatedAt,
	)
	return err
}

func (r *MenuRepository) UpdateOption(option *domain.MenuItemOption) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	option.UpdatedAt = time.Now()
	query := `UPDATE menu_item_options SET name = $2, price = $3, is_multiple = $4, max_quantity = $5, is_available = $6, sort_order = $7, updated_at = $8 WHERE id = $1`
	_, err := r.db.ExecContext(ctx, query, option.ID, option.Name, option.Price, option.IsMultiple, option.MaxQuantity, option.IsAvailable, option.SortOrder, option.UpdatedAt)
	return err
}

func (r *MenuRepository) DeleteOption(id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	_, err := r.db.ExecContext(ctx, "DELETE FROM menu_item_options WHERE id = $1", id)
	return err
}

func (r *MenuRepository) GetOptionsByItemID(itemID uuid.UUID) ([]domain.MenuItemOption, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var options []domain.MenuItemOption
	err := r.db.SelectContext(ctx, &options, `
		SELECT id, item_id, name, price, is_multiple, max_quantity, is_available, sort_order, created_at, updated_at
		FROM menu_item_options WHERE item_id = $1 ORDER BY sort_order
	`, itemID)
	return options, err
}

func (r *MenuRepository) GetOptionByID(id uuid.UUID) (*domain.MenuItemOption, error) {
	ctx, cancel := r.db.QueryContext(context.Background())
	defer cancel()

	var option domain.MenuItemOption
	err := r.db.GetContext(ctx, &option, `
		SELECT id, item_id, name, price, is_multiple, max_quantity, is_available, sort_order, created_at, updated_at
		FROM menu_item_options WHERE id = $1
	`, id)
	if err != nil {
		if stderrors.Is(err, sql.ErrNoRows) {
			return nil, errors.New(errors.CodeNotFound, "option not found")
		}
		return nil, err
	}
	return &option, nil
}

// GetFullMenu retrieves the complete menu for a restaurant.
func (r *MenuRepository) GetFullMenu(restaurantID uuid.UUID) ([]*domain.MenuCategory, error) {
	// Get categories
	categories, err := r.ListCategories(domain.CategoryFilter{
		RestaurantID: &restaurantID,
		IsActive:     boolPtr(true),
	})
	if err != nil {
		return nil, err
	}

	// Get items for each category
	for _, cat := range categories {
		items, _, err := r.ListItems(domain.MenuFilter{
			CategoryID:  &cat.ID,
			IsAvailable: boolPtr(true),
		})
		if err != nil {
			return nil, err
		}
		cat.Items = make([]domain.MenuItem, len(items))
		for i, item := range items {
			cat.Items[i] = *item
		}
	}

	return categories, nil
}

func boolPtr(b bool) *bool {
	return &b
}
