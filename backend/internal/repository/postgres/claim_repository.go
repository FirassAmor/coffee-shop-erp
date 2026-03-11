package postgres

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/google/uuid"
)

// ClaimRepository implements domain.ClaimRepository.
type ClaimRepository struct {
	db *DB
}

// NewClaimRepository creates a new ClaimRepository.
func NewClaimRepository(db *DB) *ClaimRepository {
	return &ClaimRepository{db: db}
}

// Create inserts a new claim.
func (r *ClaimRepository) Create(ctx context.Context, claim *domain.Claim) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	imagesJSON := []byte("[]")
	if len(claim.Images) > 0 {
		var err error
		imagesJSON, err = json.Marshal(claim.Images)
		if err != nil {
			return fmt.Errorf("marshal images: %w", err)
		}
	}

	query := `
		INSERT INTO claims (
			restaurant_id, order_id, menu_item_id, menu_item_name,
			claim_type, category, priority, status,
			customer_name, customer_email, customer_phone,
			title, description, images
		) VALUES (
			$1, $2, $3, $4,
			$5, $6, $7, $8,
			$9, $10, $11,
			$12, $13, $14
		) RETURNING id, created_at, updated_at
	`

	err := r.db.QueryRowxContext(ctx, query,
		claim.RestaurantID, claim.OrderID, claim.MenuItemID, claim.MenuItemName,
		claim.ClaimType, claim.Category, claim.Priority, claim.Status,
		claim.CustomerName, claim.CustomerEmail, claim.CustomerPhone,
		claim.Title, claim.Description, imagesJSON,
	).Scan(&claim.ID, &claim.CreatedAt, &claim.UpdatedAt)

	if err != nil {
		return fmt.Errorf("create claim: %w", err)
	}
	return nil
}

// GetByID retrieves a claim by ID with joined data.
func (r *ClaimRepository) GetByID(ctx context.Context, id uuid.UUID) (*domain.Claim, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		SELECT
			c.id, c.restaurant_id, c.order_id,
			c.menu_item_id, COALESCE(c.menu_item_name, '') AS menu_item_name,
			c.claim_type, c.category, c.priority, c.status,
			c.customer_name, c.customer_email, c.customer_phone,
			c.title, c.description, c.images,
			c.assigned_to_id, c.resolved_at, c.resolution_notes,
			c.created_at, c.updated_at, c.deleted_at,
			COALESCE(o.order_number, '') AS order_number,
			COALESCE(u.first_name || ' ' || u.last_name, '') AS assigned_to_name
		FROM claims c
		LEFT JOIN orders o ON o.id = c.order_id
		LEFT JOIN users u ON u.id = c.assigned_to_id
		WHERE c.id = $1 AND c.deleted_at IS NULL
	`

	var claim domain.Claim
	var imagesJSON sql.NullString
	var resolutionNotes sql.NullString

	err := r.db.QueryRowxContext(ctx, query, id).Scan(
		&claim.ID, &claim.RestaurantID, &claim.OrderID,
		&claim.MenuItemID, &claim.MenuItemName,
		&claim.ClaimType, &claim.Category, &claim.Priority, &claim.Status,
		&claim.CustomerName, &claim.CustomerEmail, &claim.CustomerPhone,
		&claim.Title, &claim.Description, &imagesJSON,
		&claim.AssignedToID, &claim.ResolvedAt, &resolutionNotes,
		&claim.CreatedAt, &claim.UpdatedAt, &claim.DeletedAt,
		&claim.OrderNumber, &claim.AssignedToName,
	)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, domain.ErrClaimNotFound
		}
		return nil, fmt.Errorf("get claim: %w", err)
	}

	if imagesJSON.Valid {
		if jsonErr := json.Unmarshal([]byte(imagesJSON.String), &claim.Images); jsonErr != nil {
			return nil, fmt.Errorf("unmarshal claim images: %w", jsonErr)
		}
	}
	if resolutionNotes.Valid {
		claim.ResolutionNotes = resolutionNotes.String
	}

	return &claim, nil
}

// Update updates a claim.
func (r *ClaimRepository) Update(ctx context.Context, claim *domain.Claim) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	imagesJSON := []byte("[]")
	if len(claim.Images) > 0 {
		var err error
		imagesJSON, err = json.Marshal(claim.Images)
		if err != nil {
			return fmt.Errorf("marshal images: %w", err)
		}
	}

	query := `
		UPDATE claims SET
			claim_type = $1, category = $2, priority = $3, status = $4,
			title = $5, description = $6, images = $7,
			assigned_to_id = $8, resolution_notes = $9
		WHERE id = $10 AND deleted_at IS NULL
	`

	result, err := r.db.ExecContext(ctx, query,
		claim.ClaimType, claim.Category, claim.Priority, claim.Status,
		claim.Title, claim.Description, imagesJSON,
		claim.AssignedToID, NullStringVal(claim.ResolutionNotes),
		claim.ID,
	)
	if err != nil {
		return fmt.Errorf("update claim: %w", err)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rows == 0 {
		return domain.ErrClaimNotFound
	}
	return nil
}

// Delete soft-deletes a claim.
func (r *ClaimRepository) Delete(ctx context.Context, id uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE claims SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`
	result, err := r.db.ExecContext(ctx, query, id)
	if err != nil {
		return fmt.Errorf("delete claim: %w", err)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rows == 0 {
		return domain.ErrClaimNotFound
	}
	return nil
}

// List retrieves claims with filtering and pagination.
func (r *ClaimRepository) List(ctx context.Context, filter domain.ClaimFilter) ([]*domain.Claim, int, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var conditions []string
	var args []interface{}
	argIdx := 1

	conditions = append(conditions, "c.deleted_at IS NULL")

	if filter.RestaurantID != nil {
		conditions = append(conditions, fmt.Sprintf("c.restaurant_id = $%d", argIdx))
		args = append(args, *filter.RestaurantID)
		argIdx++
	}
	if filter.Status != nil {
		conditions = append(conditions, fmt.Sprintf("c.status = $%d", argIdx))
		args = append(args, string(*filter.Status))
		argIdx++
	}
	if filter.Priority != nil {
		conditions = append(conditions, fmt.Sprintf("c.priority = $%d", argIdx))
		args = append(args, string(*filter.Priority))
		argIdx++
	}
	if filter.ClaimType != nil {
		conditions = append(conditions, fmt.Sprintf("c.claim_type = $%d", argIdx))
		args = append(args, string(*filter.ClaimType))
		argIdx++
	}
	if filter.Category != nil {
		conditions = append(conditions, fmt.Sprintf("c.category = $%d", argIdx))
		args = append(args, string(*filter.Category))
		argIdx++
	}
	if filter.OrderID != nil {
		conditions = append(conditions, fmt.Sprintf("c.order_id = $%d", argIdx))
		args = append(args, *filter.OrderID)
		argIdx++
	}
	if filter.MenuItemID != nil {
		conditions = append(conditions, fmt.Sprintf("c.menu_item_id = $%d", argIdx))
		args = append(args, *filter.MenuItemID)
		argIdx++
	}
	if filter.Search != "" {
		conditions = append(conditions, fmt.Sprintf("(c.title ILIKE $%d OR c.customer_name ILIKE $%d)", argIdx, argIdx))
		args = append(args, "%"+filter.Search+"%")
		argIdx++
	}

	whereClause := strings.Join(conditions, " AND ")

	// Count query
	countQuery := fmt.Sprintf(`SELECT COUNT(*) FROM claims c WHERE %s`, whereClause)
	var total int
	err := r.db.GetContext(ctx, &total, countQuery, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("count claims: %w", err)
	}

	// Data query
	limit := filter.Limit
	if limit <= 0 {
		limit = 20
	}
	offset := filter.Offset

	dataQuery := fmt.Sprintf(`
		SELECT
			c.id, c.restaurant_id, c.order_id,
			c.menu_item_id, COALESCE(c.menu_item_name, '') AS menu_item_name,
			c.claim_type, c.category, c.priority, c.status,
			c.customer_name, c.customer_email, c.customer_phone,
			c.title, c.description,
			c.assigned_to_id, c.resolved_at,
			c.created_at, c.updated_at,
			COALESCE(o.order_number, '') AS order_number,
			COALESCE(u.first_name || ' ' || u.last_name, '') AS assigned_to_name
		FROM claims c
		LEFT JOIN orders o ON o.id = c.order_id
		LEFT JOIN users u ON u.id = c.assigned_to_id
		WHERE %s
		ORDER BY
			CASE c.priority
				WHEN 'URGENT' THEN 1
				WHEN 'HIGH' THEN 2
				WHEN 'MEDIUM' THEN 3
				WHEN 'LOW' THEN 4
			END,
			c.created_at DESC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIdx, argIdx+1)

	args = append(args, limit, offset)

	rows, err := r.db.QueryxContext(ctx, dataQuery, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("list claims: %w", err)
	}
	defer rows.Close()

	var claims []*domain.Claim
	for rows.Next() {
		var claim domain.Claim
		err := rows.Scan(
			&claim.ID, &claim.RestaurantID, &claim.OrderID,
			&claim.MenuItemID, &claim.MenuItemName,
			&claim.ClaimType, &claim.Category, &claim.Priority, &claim.Status,
			&claim.CustomerName, &claim.CustomerEmail, &claim.CustomerPhone,
			&claim.Title, &claim.Description,
			&claim.AssignedToID, &claim.ResolvedAt,
			&claim.CreatedAt, &claim.UpdatedAt,
			&claim.OrderNumber, &claim.AssignedToName,
		)
		if err != nil {
			return nil, 0, fmt.Errorf("scan claim: %w", err)
		}
		claims = append(claims, &claim)
	}

	return claims, total, nil
}

// UpdateStatus updates a claim's status.
func (r *ClaimRepository) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.ClaimStatus) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `UPDATE claims SET status = $1 WHERE id = $2 AND deleted_at IS NULL`
	result, err := r.db.ExecContext(ctx, query, string(status), id)
	if err != nil {
		return fmt.Errorf("update claim status: %w", err)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rows == 0 {
		return domain.ErrClaimNotFound
	}
	return nil
}

// Assign assigns a claim to a staff member.
func (r *ClaimRepository) Assign(ctx context.Context, id, userID uuid.UUID) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE claims SET assigned_to_id = $1, status = 'UNDER_REVIEW'
		WHERE id = $2 AND deleted_at IS NULL
	`
	result, err := r.db.ExecContext(ctx, query, userID, id)
	if err != nil {
		return fmt.Errorf("assign claim: %w", err)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rows == 0 {
		return domain.ErrClaimNotFound
	}
	return nil
}

// Resolve marks a claim as resolved.
func (r *ClaimRepository) Resolve(ctx context.Context, id uuid.UUID, notes string) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		UPDATE claims SET status = 'RESOLVED', resolved_at = $1, resolution_notes = $2
		WHERE id = $3 AND deleted_at IS NULL
	`
	result, err := r.db.ExecContext(ctx, query, time.Now(), NullStringVal(notes), id)
	if err != nil {
		return fmt.Errorf("resolve claim: %w", err)
	}

	rows, rowsErr := result.RowsAffected()
	if rowsErr != nil {
		return fmt.Errorf("rows affected: %w", rowsErr)
	}
	if rows == 0 {
		return domain.ErrClaimNotFound
	}
	return nil
}

// AddResponse adds a response to a claim.
func (r *ClaimRepository) AddResponse(ctx context.Context, resp *domain.ClaimResponse) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	query := `
		INSERT INTO claim_responses (claim_id, user_id, message, is_internal)
		VALUES ($1, $2, $3, $4)
		RETURNING id, created_at, updated_at
	`
	err := r.db.QueryRowxContext(ctx, query,
		resp.ClaimID, resp.UserID, resp.Message, resp.IsInternal,
	).Scan(&resp.ID, &resp.CreatedAt, &resp.UpdatedAt)

	if err != nil {
		return fmt.Errorf("add claim response: %w", err)
	}
	return nil
}

// GetResponses retrieves responses for a claim.
func (r *ClaimRepository) GetResponses(ctx context.Context, claimID uuid.UUID, includeInternal bool) ([]domain.ClaimResponse, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	internalFilter := ""
	if !includeInternal {
		internalFilter = "AND cr.is_internal = false"
	}

	query := fmt.Sprintf(`
		SELECT
			cr.id, cr.claim_id, cr.user_id,
			COALESCE(u.first_name || ' ' || u.last_name, '') AS user_name,
			cr.message, cr.is_internal,
			cr.created_at, cr.updated_at
		FROM claim_responses cr
		LEFT JOIN users u ON u.id = cr.user_id
		WHERE cr.claim_id = $1 %s
		ORDER BY cr.created_at ASC
	`, internalFilter)

	var responses []domain.ClaimResponse
	err := r.db.SelectContext(ctx, &responses, query, claimID)
	if err != nil {
		return nil, fmt.Errorf("get claim responses: %w", err)
	}
	return responses, nil
}

// GetStats retrieves claim analytics for a restaurant.
func (r *ClaimRepository) GetStats(ctx context.Context, restaurantID uuid.UUID) (*domain.ClaimStats, error) {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	stats := &domain.ClaimStats{
		ByCategory: make(map[string]int),
		ByPriority: make(map[string]int),
		ByMenuItem: make(map[string]int),
	}

	// Totals by status
	statusQuery := `
		SELECT
			COUNT(*) AS total,
			COUNT(*) FILTER (WHERE status = 'PENDING') AS pending,
			COUNT(*) FILTER (WHERE status = 'UNDER_REVIEW') AS under_review,
			COUNT(*) FILTER (WHERE status = 'RESOLVED') AS resolved,
			COALESCE(AVG(
				EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600
			) FILTER (WHERE resolved_at IS NOT NULL), 0) AS avg_resolution_hours
		FROM claims
		WHERE restaurant_id = $1 AND deleted_at IS NULL
	`
	var statusRow struct {
		Total              int     `db:"total"`
		Pending            int     `db:"pending"`
		UnderReview        int     `db:"under_review"`
		Resolved           int     `db:"resolved"`
		AvgResolutionHours float64 `db:"avg_resolution_hours"`
	}
	err := r.db.GetContext(ctx, &statusRow, statusQuery, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("claim stats: %w", err)
	}
	stats.TotalClaims = statusRow.Total
	stats.PendingClaims = statusRow.Pending
	stats.UnderReviewClaims = statusRow.UnderReview
	stats.ResolvedClaims = statusRow.Resolved
	stats.AvgResolutionHours = statusRow.AvgResolutionHours

	// By category
	catQuery := `
		SELECT category, COUNT(*) AS cnt
		FROM claims
		WHERE restaurant_id = $1 AND deleted_at IS NULL
		GROUP BY category
	`
	type catRow struct {
		Category string `db:"category"`
		Count    int    `db:"cnt"`
	}
	var catRows []catRow
	err = r.db.SelectContext(ctx, &catRows, catQuery, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("claim stats by category: %w", err)
	}
	for _, row := range catRows {
		stats.ByCategory[row.Category] = row.Count
	}

	// By priority
	prioQuery := `
		SELECT priority, COUNT(*) AS cnt
		FROM claims
		WHERE restaurant_id = $1 AND deleted_at IS NULL
		GROUP BY priority
	`
	type prioRow struct {
		Priority string `db:"priority"`
		Count    int    `db:"cnt"`
	}
	var prioRows []prioRow
	err = r.db.SelectContext(ctx, &prioRows, prioQuery, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("claim stats by priority: %w", err)
	}
	for _, row := range prioRows {
		stats.ByPriority[row.Priority] = row.Count
	}

	// By menu item (only for product quality claims)
	menuItemQuery := `
		SELECT COALESCE(menu_item_name, 'Unknown') AS item_name, COUNT(*) AS cnt
		FROM claims
		WHERE restaurant_id = $1 AND deleted_at IS NULL
			AND menu_item_id IS NOT NULL AND menu_item_name != ''
		GROUP BY menu_item_name
		ORDER BY cnt DESC
		LIMIT 20
	`
	type menuItemRow struct {
		ItemName string `db:"item_name"`
		Count    int    `db:"cnt"`
	}
	var menuItemRows []menuItemRow
	err = r.db.SelectContext(ctx, &menuItemRows, menuItemQuery, restaurantID)
	if err != nil {
		return nil, fmt.Errorf("claim stats by menu item: %w", err)
	}
	for _, row := range menuItemRows {
		stats.ByMenuItem[row.ItemName] = row.Count
	}

	return stats, nil
}
