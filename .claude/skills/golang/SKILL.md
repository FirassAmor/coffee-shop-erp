---
name: golang-backend
description: >
  Use this skill for ALL Go backend tasks: creating domain entities,
  repositories, use cases, HTTP handlers, migrations, and tests.
  Enforces project architecture, naming conventions, and patterns.
---

# Golang Backend Skill

## Project Architecture (Clean Architecture)
/internal
/domain          ← Entities + interfaces (no external deps)
/repository      ← PostgreSQL implementations
/usecase         ← Business logic, orchestration
/delivery
/http
/handler     ← Gin HTTP handlers
/dto         ← Request/Response structs
/middleware  ← Auth, RBAC, tenant isolation
/infrastructure  ← External services (QR codes, email, etc.)

## Non-Negotiable Rules

1. **Domain entities NEVER import from repository or usecase**
2. **Repository ONLY talks to the database - no business logic**
3. **Use cases orchestrate - they call repos, not other use cases**
4. **Handlers ONLY parse HTTP - delegate ALL logic to use cases**
5. **All database operations use SQLX, never raw database/sql**
6. **Every public function has a corresponding interface**
7. **Errors are always wrapped with fmt.Errorf("context: %w", err)**

## Entity Pattern
```go
// /internal/domain/example.go
package domain

import (
    "fmt"
    "time"
    "github.com/google/uuid"
)

type Example struct {
    ID           uuid.UUID
    RestaurantID uuid.UUID  // ALWAYS present for tenant isolation
    Name         string
    IsActive     bool
    CreatedAt    time.Time
    UpdatedAt    time.Time
}

// Validate checks business rules - call before saving
func (e *Example) Validate() error {
    if e.RestaurantID == uuid.Nil {
        return fmt.Errorf("restaurant ID required")
    }
    if e.Name == "" {
        return fmt.Errorf("name is required")
    }
    return nil
}

// Business methods live on the entity
func (e *Example) Deactivate() {
    e.IsActive = false
    e.UpdatedAt = time.Now()
}
```

## Repository Pattern
```go
// Interface in domain:
// /internal/domain/example_repository.go
type ExampleRepository interface {
    Create(ctx context.Context, e *Example) error
    GetByID(ctx context.Context, id uuid.UUID) (*Example, error)
    List(ctx context.Context, restaurantID uuid.UUID) ([]*Example, error)
    Update(ctx context.Context, e *Example) error
    Delete(ctx context.Context, id uuid.UUID) error

    // Tx variants for use inside transactions
    CreateWithTx(ctx context.Context, tx *sqlx.Tx, e *Example) error
    UpdateWithTx(ctx context.Context, tx *sqlx.Tx, e *Example) error
}

// Implementation in repository:
// /internal/repository/example_repository.go
type exampleRepository struct {
    db *sqlx.DB
}

func NewExampleRepository(db *sqlx.DB) domain.ExampleRepository {
    return &exampleRepository{db: db}
}

func (r *exampleRepository) GetByID(
    ctx context.Context,
    id uuid.UUID,
) (*domain.Example, error) {
    var e domain.Example
    err := r.db.GetContext(ctx, &e,
        `SELECT id, restaurant_id, name, is_active, created_at, updated_at
         FROM examples
         WHERE id = $1 AND deleted_at IS NULL`,
        id,
    )
    if err == sql.ErrNoRows {
        return nil, fmt.Errorf("example not found")
    }
    if err != nil {
        return nil, fmt.Errorf("failed to get example: %w", err)
    }
    return &e, nil
}
```

## Use Case Pattern
```go
// /internal/usecase/example_usecase.go
type ExampleUseCase interface {
    Create(ctx context.Context, input *CreateExampleInput) (*domain.Example, error)
    Update(ctx context.Context, id uuid.UUID, input *UpdateExampleInput) (*domain.Example, error)
    Delete(ctx context.Context, id uuid.UUID) error
}

type exampleUseCase struct {
    db          *sqlx.DB
    exampleRepo domain.ExampleRepository
}

func NewExampleUseCase(
    db *sqlx.DB,
    exampleRepo domain.ExampleRepository,
) ExampleUseCase {
    return &exampleUseCase{
        db:          db,
        exampleRepo: exampleRepo,
    }
}

type CreateExampleInput struct {
    RestaurantID uuid.UUID
    Name         string
}

func (uc *exampleUseCase) Create(
    ctx context.Context,
    input *CreateExampleInput,
) (*domain.Example, error) {
    // 1. Validate input BEFORE creating entity
    if input.Name == "" {
        return nil, fmt.Errorf("name is required")
    }

    // 2. Build entity
    e := &domain.Example{
        ID:           uuid.New(),
        RestaurantID: input.RestaurantID,
        Name:         input.Name,
        IsActive:     true,
        CreatedAt:    time.Now(),
        UpdatedAt:    time.Now(),
    }

    // 3. Validate entity business rules
    if err := e.Validate(); err != nil {
        return nil, fmt.Errorf("invalid entity: %w", err)
    }

    // 4. Persist
    if err := uc.exampleRepo.Create(ctx, e); err != nil {
        return nil, fmt.Errorf("failed to create: %w", err)
    }

    return e, nil
}
```

## Transaction Pattern
```go
// Always use this pattern for multi-step operations
func (uc *exampleUseCase) ComplexOperation(ctx context.Context) error {
    tx, err := uc.db.BeginTxx(ctx, nil)
    if err != nil {
        return fmt.Errorf("failed to begin transaction: %w", err)
    }
    defer tx.Rollback() // Safe to call even after Commit

    // Step 1
    if err := uc.repoA.CreateWithTx(ctx, tx, entityA); err != nil {
        return fmt.Errorf("step 1 failed: %w", err)
    }

    // Step 2
    if err := uc.repoB.UpdateWithTx(ctx, tx, entityB); err != nil {
        return fmt.Errorf("step 2 failed: %w", err)
    }

    // Only commit if all steps succeed
    return tx.Commit()
}
```

## Handler Pattern
```go
// /internal/delivery/http/handler/example_handler.go
type ExampleHandler struct {
    exampleUC usecase.ExampleUseCase
}

func NewExampleHandler(uc usecase.ExampleUseCase) *ExampleHandler {
    return &ExampleHandler{exampleUC: uc}
}

func (h *ExampleHandler) Create(c *gin.Context) {
    // 1. Parse only - no business logic here
    var req dto.CreateExampleRequest
    if err := c.ShouldBindJSON(&req); err != nil {
        c.JSON(http.StatusBadRequest, dto.ErrorResponse{
            Error: &dto.Error{
                Code:    "VALIDATION_ERROR",
                Message: err.Error(),
            },
        })
        return
    }

    // 2. Get context values (set by middleware)
    restaurantID := c.GetString("restaurant_id")

    // 3. Delegate to use case
    result, err := h.exampleUC.Create(c.Request.Context(),
        &usecase.CreateExampleInput{
            RestaurantID: uuid.MustParse(restaurantID),
            Name:         req.Name,
        })
    if err != nil {
        c.JSON(http.StatusBadRequest, dto.ErrorResponse{
            Error: &dto.Error{
                Code:    "CREATE_FAILED",
                Message: err.Error(),
            },
        })
        return
    }

    // 4. Return DTO - never return domain entity directly
    c.JSON(http.StatusCreated, dto.SuccessResponse{
        Data: toExampleResponse(result),
    })
}
```

## Error Response Format
```go
// ALWAYS use these structs - never ad-hoc error responses
type ErrorResponse struct {
    Error *Error `json:"error"`
}

type Error struct {
    Code    string `json:"code"`    // SCREAMING_SNAKE_CASE
    Message string `json:"message"` // Human-readable
}

type SuccessResponse struct {
    Data    interface{} `json:"data,omitempty"`
    Message string      `json:"message,omitempty"`
}
```

## Naming Conventions

| What | Convention | Example |
|------|-----------|---------|
| Files | snake_case | `table_repository.go` |
| Types | PascalCase | `TableRepository` |
| Functions | PascalCase (public) / camelCase (private) | `GetByID` / `mapToDTO` |
| Constants | PascalCase | `TableStatusAvailable` |
| DB columns | snake_case | `restaurant_id` |
| JSON fields | camelCase | `restaurantId` |
| Error codes | SCREAMING_SNAKE | `TABLE_NOT_FOUND` |

## Testing Rules

- Unit tests: mock ALL repositories using testify/mock
- Table-driven tests for all validation logic
- Integration tests use real DB with test transactions (rollback after each)
- Test file: same package + `_test.go` suffix
- Mock file: `/internal/mocks/example_repository_mock.go`

## Migration Rules

- Always create both up AND down migrations
- Filename: `YYYYMMDDHHMMSS_description.sql`
- Never rename/delete existing columns - add new ones
- Every table MUST have: id (UUID), restaurant_id, created_at, updated_at
- Soft deletes: add deleted_at TIMESTAMP (nullable)
- Every FK gets an index
- Check constraints for all enum-like fields
