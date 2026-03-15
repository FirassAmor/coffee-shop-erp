package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/pkg/errors"
)

// AuditRepository implements domain.AuditRepository.
type AuditRepository struct {
	db *DB
}

// NewAuditRepository creates a new AuditRepository.
func NewAuditRepository(db *DB) domain.AuditRepository {
	return &AuditRepository{db: db}
}

// Create stores a new audit log entry.
func (r *AuditRepository) Create(ctx context.Context, log *domain.AuditLog) error {
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	beforeJSON, beforeErr := json.Marshal(log.BeforeState)
	if beforeErr != nil {
		return errors.Wrap(beforeErr, "failed to marshal before state")
	}
	afterJSON, afterErr := json.Marshal(log.AfterState)
	if afterErr != nil {
		return errors.Wrap(afterErr, "failed to marshal after state")
	}

	var ipStr *string
	if log.IPAddress != "" {
		ipStr = &log.IPAddress
	}

	query := `INSERT INTO audit_logs (id, admin_id, action, target_type, target_id, before_state, after_state, ip_address, user_agent, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8::inet, $9, $10)`

	_, err := r.db.ExecContext(ctx, query,
		log.ID,
		log.AdminID,
		log.Action,
		log.TargetType,
		log.TargetID,
		beforeJSON,
		afterJSON,
		ipStr,
		log.UserAgent,
		log.CreatedAt,
	)
	if err != nil {
		return errors.Wrap(err, "failed to create audit log", errors.CodeDBQuery)
	}

	return nil
}

// List retrieves audit logs with filters and pagination.
func (r *AuditRepository) List(ctx context.Context, filter *domain.AuditFilter) ([]*domain.AuditLog, int, error) { //nolint:gocognit,gocyclo
	ctx, cancel := r.db.QueryContext(ctx)
	defer cancel()

	var conditions []string
	var args []interface{}
	argIdx := 1

	if filter.AdminID != nil {
		conditions = append(conditions, fmt.Sprintf("admin_id = $%d", argIdx))
		args = append(args, *filter.AdminID)
		argIdx++
	}
	if filter.Action != "" {
		conditions = append(conditions, fmt.Sprintf("action = $%d", argIdx))
		args = append(args, filter.Action)
		argIdx++
	}
	if filter.TargetType != "" {
		conditions = append(conditions, fmt.Sprintf("target_type = $%d", argIdx))
		args = append(args, filter.TargetType)
		argIdx++
	}
	if filter.TargetID != nil {
		conditions = append(conditions, fmt.Sprintf("target_id = $%d", argIdx))
		args = append(args, *filter.TargetID)
		argIdx++
	}

	where := ""
	if len(conditions) > 0 {
		where = "WHERE " + strings.Join(conditions, " AND ")
	}

	// Count total
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM audit_logs %s", where)
	var total int
	if err := r.db.GetContext(ctx, &total, countQuery, args...); err != nil {
		return nil, 0, errors.Wrap(err, "failed to count audit logs", errors.CodeDBQuery)
	}

	// Paginate
	page := filter.Page
	if page < 1 {
		page = 1
	}
	pageSize := filter.PageSize
	if pageSize < 1 {
		pageSize = 20
	}
	offset := (page - 1) * pageSize

	query := fmt.Sprintf(`SELECT id, admin_id, action, target_type, target_id, before_state, after_state, host(ip_address)::text, user_agent, created_at
		FROM audit_logs %s ORDER BY created_at DESC LIMIT $%d OFFSET $%d`, where, argIdx, argIdx+1)
	args = append(args, pageSize, offset)

	rows, err := r.db.QueryxContext(ctx, query, args...)
	if err != nil {
		return nil, 0, errors.Wrap(err, "failed to list audit logs", errors.CodeDBQuery)
	}
	defer rows.Close()

	var logs []*domain.AuditLog
	for rows.Next() {
		var log domain.AuditLog
		var beforeJSON, afterJSON []byte
		if err := rows.Scan(
			&log.ID, &log.AdminID, &log.Action, &log.TargetType, &log.TargetID,
			&beforeJSON, &afterJSON, &log.IPAddress, &log.UserAgent, &log.CreatedAt,
		); err != nil {
			return nil, 0, errors.Wrap(err, "failed to scan audit log", errors.CodeDBQuery)
		}
		if len(beforeJSON) > 0 {
			if umErr := json.Unmarshal(beforeJSON, &log.BeforeState); umErr != nil {
				return nil, 0, errors.Wrap(umErr, "failed to unmarshal before state")
			}
		}
		if len(afterJSON) > 0 {
			if umErr := json.Unmarshal(afterJSON, &log.AfterState); umErr != nil {
				return nil, 0, errors.Wrap(umErr, "failed to unmarshal after state")
			}
		}
		logs = append(logs, &log)
	}

	return logs, total, nil
}
