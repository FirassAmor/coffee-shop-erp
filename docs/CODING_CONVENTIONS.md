# Coding Conventions

This document outlines the coding conventions and patterns used in the Coffee Shop ERP project.

## Table of Contents

- [Backend (Go)](#backend-go)
  - [Package Structure](#package-structure)
  - [Naming Conventions](#naming-conventions)
  - [Error Handling](#error-handling)
  - [Interface Design](#interface-design)
  - [Struct Tags](#struct-tags)
  - [Constructor Patterns](#constructor-patterns)
  - [Logging](#logging)
  - [Testing](#testing)
  - [Import Organization](#import-organization)
- [Frontend (TypeScript/React)](#frontend-typescriptreact)
  - [File Organization](#file-organization)
  - [Naming Conventions](#frontend-naming-conventions)
  - [Component Patterns](#component-patterns)
  - [State Management](#state-management)
  - [Form Handling](#form-handling)
  - [Service/API Patterns](#serviceapi-patterns)
  - [Type Definitions](#type-definitions)
  - [Testing](#frontend-testing)
  - [Import Organization](#frontend-import-organization)
- [General Patterns](#general-patterns)

---

## Backend (Go)

### Package Structure

The backend follows Clean Architecture with four distinct layers:

```
backend/
├── cmd/                    # Entry points
│   ├── api/               # Main API server
│   ├── migrate/           # Database migrations
│   └── seed/              # Database seeding
├── internal/
│   ├── domain/            # Entities, interfaces, business rules (zero dependencies)
│   ├── usecase/           # Business logic orchestration
│   ├── repository/        # Data access layer
│   │   └── postgres/      # PostgreSQL implementations
│   └── delivery/          # Transport layer
│       ├── http/          # HTTP handlers, routes, DTOs
│       │   ├── handler/
│       │   ├── router/
│       │   └── dto/
│       └── websocket/     # WebSocket hub
├── pkg/                   # Reusable packages
│   ├── errors/            # Custom error types
│   ├── logger/            # Logging utilities
│   ├── security/          # Auth, JWT, encryption
│   └── utils/             # General utilities
└── tests/
    └── integration/       # Integration tests
```

**Layer Dependencies:**
- `domain` has ZERO external dependencies (only standard library)
- `usecase` depends on `domain`
- `repository` depends on `domain`
- `delivery` depends on `usecase` and `domain`

### Naming Conventions

#### Types (PascalCase)

```go
type Order struct { }
type OrderStatus string
type OrderRepository interface { }
type OrderUseCase struct { }
```

#### Interfaces

Interfaces end with `-er`, `-or`, or describe a role:

```go
type OrderRepository interface { }
type UserRepository interface { }
type CacheRepository interface { }
```

#### Constants

```go
// Exported constants use PascalCase
const (
    OrderStatusPending   OrderStatus = "pending"
    OrderStatusConfirmed OrderStatus = "confirmed"
)

// Error codes use UPPER_SNAKE_CASE values
const (
    CodeInternal   = "INTERNAL_ERROR"
    CodeValidation = "VALIDATION_ERROR"
    CodeNotFound   = "NOT_FOUND"
)
```

#### Functions and Methods

```go
// Methods use CamelCase
func (o *Order) CalculateTotal() { }
func (o *Order) IsActive() bool { }

// Constructors use NewTypeName pattern
func NewOrderRepository(db *DB) *OrderRepository { }
func NewOrderUseCase(repo OrderRepository) *OrderUseCase { }
```

#### Receivers

Use pointer receivers for most methods. Single-letter abbreviations are preferred:

```go
func (o *Order) CalculateTotal() { }
func (uc *OrderUseCase) Create(ctx context.Context, input *CreateOrderInput) { }
func (h *OrderHandler) GetByID(c *gin.Context) { }
```

### Error Handling

#### Custom Error Package

All errors use the custom `pkg/errors` package with error codes:

```go
// Creating errors
errors.New("ORDER_NOT_FOUND", "order not found")
errors.Internal("database connection failed")
errors.Validation("email", "invalid email format")
errors.NotFound("user")
errors.Conflict("email already exists")

// Wrapping errors
errors.Wrap(err, "failed to create order")
errors.Wrap(err, "failed to create order", "ORDER_CREATE_FAILED")
```

#### Error Handling Pattern

```go
func (uc *OrderUseCase) Create(ctx context.Context, input *CreateOrderInput) (*Order, error) {
    // Validate input
    if input.TableID == uuid.Nil {
        return nil, errors.Validation("tableId", "table ID is required")
    }

    // Check existence
    exists, err := uc.tableRepo.Exists(ctx, input.TableID)
    if err != nil {
        return nil, errors.Wrap(err, "failed to check table existence")
    }
    if !exists {
        return nil, errors.NotFound("table")
    }

    // Create order
    order, err := uc.orderRepo.Create(ctx, input)
    if err != nil {
        return nil, errors.Wrap(err, "failed to create order")
    }

    return order, nil
}
```

### Interface Design

#### Repository Interfaces

Define in `domain/` package with context as first parameter:

```go
type OrderRepository interface {
    Create(ctx context.Context, order *Order) error
    GetByID(ctx context.Context, id uuid.UUID) (*Order, error)
    Update(ctx context.Context, order *Order) error
    Delete(ctx context.Context, id uuid.UUID) error
    List(ctx context.Context, filter OrderFilter) ([]*Order, int, error)
}
```

#### UseCase Interfaces

```go
type OrderUseCase interface {
    Create(ctx context.Context, input *CreateOrderInput) (*Order, error)
    GetByID(ctx context.Context, id uuid.UUID) (*Order, error)
    UpdateStatus(ctx context.Context, id uuid.UUID, status OrderStatus) error
}
```

### Struct Tags

Use multi-line formatting with `db:` for database mapping and `json:` for API responses:

```go
type Order struct {
    ID           uuid.UUID   `db:"id" json:"id"`
    RestaurantID uuid.UUID   `db:"restaurant_id" json:"restaurantId"`
    TableID      *uuid.UUID  `db:"table_id" json:"tableId,omitempty"`
    OrderNumber  string      `db:"order_number" json:"orderNumber"`
    Status       OrderStatus `db:"status" json:"status"`
    CreatedAt    time.Time   `db:"created_at" json:"createdAt"`
    UpdatedAt    time.Time   `db:"updated_at" json:"updatedAt"`
    DeletedAt    *time.Time  `db:"deleted_at" json:"deletedAt,omitempty"`

    // Related entities (loaded via joins)
    Items []OrderItem `db:"-" json:"items,omitempty"`
}
```

**Conventions:**
- `db:` uses snake_case (matches PostgreSQL columns)
- `json:` uses camelCase (matches JavaScript conventions)
- Use `omitempty` for nullable/optional fields
- Use `db:"-"` for fields not in the database table

### Constructor Patterns

```go
func NewOrderUseCase(
    orderRepo domain.OrderRepository,
    menuRepo domain.MenuRepository,
    tableRepo domain.TableRepository,
    wsHub *websocket.Hub,
    log *zap.Logger,
) *OrderUseCase {
    return &OrderUseCase{
        orderRepo: orderRepo,
        menuRepo:  menuRepo,
        tableRepo: tableRepo,
        wsHub:     wsHub,
        log:       log,
    }
}
```

### Logging

Use `zap` for structured logging. Logger is injected as a dependency:

```go
type OrderUseCase struct {
    orderRepo domain.OrderRepository
    log       *zap.Logger
}

func (uc *OrderUseCase) Create(ctx context.Context, input *CreateOrderInput) (*Order, error) {
    // Info level for successful operations
    uc.log.Info("order created",
        zap.String("orderId", order.ID.String()),
        zap.String("orderNumber", order.OrderNumber),
    )

    // Error level for failures
    uc.log.Error("failed to create order",
        zap.Error(err),
        zap.String("tableId", input.TableID.String()),
    )
}
```

### Testing

#### File Naming

Test files are named `*_test.go` in the same package:

```
internal/
├── usecase/
│   ├── order_usecase.go
│   └── order_usecase_test.go
tests/
└── integration/
    └── order_test.go
```

#### Test Structure

```go
package usecase_test

import (
    "testing"

    "github.com/stretchr/testify/assert"
    "github.com/stretchr/testify/require"
)

func TestOrderUseCase_Create(t *testing.T) {
    t.Run("success", func(t *testing.T) {
        // Setup
        repo := &mockOrderRepo{}
        uc := NewOrderUseCase(repo, nil)

        // Execute
        order, err := uc.Create(ctx, input)

        // Assert
        require.NoError(t, err)
        assert.NotNil(t, order)
        assert.Equal(t, expectedID, order.ID)
    })

    t.Run("validation error", func(t *testing.T) {
        // ...
    })
}
```

### Import Organization

Imports are organized in three groups separated by blank lines:

```go
import (
    // Standard library
    "context"
    "fmt"
    "time"

    // Third-party packages
    "github.com/gin-gonic/gin"
    "github.com/google/uuid"
    "go.uber.org/zap"

    // Local packages
    "github.com/coffee-shop-erp/backend/internal/domain"
    "github.com/coffee-shop-erp/backend/pkg/errors"
)
```

---

## Frontend (TypeScript/React)

### File Organization

Feature-based structure with shared components:

```
src/
├── features/              # Domain modules
│   ├── auth/
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   └── LoginPage.test.tsx
│   │   └── components/
│   ├── orders/
│   ├── kitchen/
│   ├── tables/
│   └── dashboard/
├── components/            # Shared components
│   ├── ui/               # Base UI components (Button, Input, etc.)
│   ├── layout/           # Layout components (Sidebar, Header, etc.)
│   └── auth/             # Auth-related components
├── services/             # API clients
│   ├── api.ts            # Base axios instance
│   ├── authService.ts
│   ├── orderService.ts
│   ├── tableService.ts
│   └── recipeService.ts
├── store/                # Zustand stores
│   ├── authStore.ts
│   ├── cartStore.ts
│   ├── restaurantStore.ts
│   ├── tableStore.ts      # With devtools + optimistic updates
│   └── inventoryStore.ts
├── types/                # TypeScript definitions
│   └── index.ts
├── utils/                # Utility functions
│   └── format.ts
└── App.tsx
```

### Frontend Naming Conventions

#### Components (PascalCase)

File name matches component name:

```typescript
// File: LoginPage.tsx
export function LoginPage() { }

// File: Button.tsx
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(...);
```

#### Variables and Functions (camelCase)

```typescript
const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
const handleSubmit = async (data: LoginFormData) => { };
const formatPrice = (cents: number): string => { };
```

#### Types and Interfaces (PascalCase)

```typescript
type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER' | 'STAFF' | 'CUSTOMER';

interface User {
    id: string;
    email: string;
    firstName: string;
    role: UserRole;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'outline';
    size?: 'sm' | 'md' | 'lg';
    isLoading?: boolean;
}
```

#### Constants (UPPER_SNAKE_CASE)

```typescript
const TOKEN_REFRESH_BUFFER = 60 * 1000;
const API_BASE_URL = getApiBaseUrl();
```

#### Custom Hooks (useX)

```typescript
export const useAuthStore = create<AuthState>()(...);
export const useUser = () => useAuthStore((state) => state.user);
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);
export const useHasRole = (roles: string | string[]) => { };
```

### Component Patterns

#### Functional Components

```typescript
interface ProtectedRouteProps {
    children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
    const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
    const location = useLocation();

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <>{children}</>;
}
```

#### ForwardRef Components (for UI primitives)

```typescript
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className,
            variant = 'primary',
            size = 'md',
            isLoading = false,
            children,
            ...props
        },
        ref
    ) => {
        return (
            <button
                ref={ref}
                className={clsx(baseClasses, variantClasses[variant], className)}
                disabled={props.disabled || isLoading}
                {...props}
            >
                {isLoading ? <LoadingSpinner size="sm" /> : children}
            </button>
        );
    }
);

Button.displayName = 'Button';
```

### State Management

#### Zustand Store Pattern

```typescript
interface AuthState {
    // State
    user: User | null;
    tokens: TokenData | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;

    // Actions
    login: (credentials: LoginCredentials) => Promise<void>;
    logout: () => Promise<void>;
    refreshToken: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            // Initial state
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,

            // Actions
            login: async (credentials) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await authService.login(credentials);
                    set({
                        user: response.user,
                        tokens: response.tokens,
                        isAuthenticated: true,
                    });
                } catch (error: unknown) {
                    const message = error instanceof Error ? error.message : 'Login failed';
                    set({ error: message });
                    throw error;
                } finally {
                    set({ isLoading: false });
                }
            },
        }),
        {
            name: 'auth-storage',
            partialize: (state) => ({ tokens: state.tokens, user: state.user }),
        }
    )
);
```

#### Zustand Store with Devtools and Optimistic Updates

For stores that modify server state, use `devtools` middleware and optimistic updates with rollback:

```typescript
export const useTableStore = create<TableState>()(
    devtools(
        (set, get) => ({
            tables: [],
            isLoading: false,
            error: null,

            // Optimistic update with rollback
            updateTableStatus: async (id: string, status: TableStatus) => {
                const previousTables = get().tables;
                // Optimistic update
                set((state) => ({
                    tables: state.tables.map((t) =>
                        t.id === id ? { ...t, status } : t
                    ),
                }));
                try {
                    const response = await tableService.updateStatus(id, status);
                    set((state) => ({
                        tables: state.tables.map((t) =>
                            t.id === id ? response.table : t
                        ),
                    }));
                } catch (error) {
                    set({ tables: previousTables }); // Rollback
                    const message = error instanceof Error ? error.message : 'Failed';
                    set({ error: message });
                    throw error;
                }
            },
        }),
        { name: 'table-store' }
    )
);
```

#### Selector Hooks

```typescript
// Provide convenient selectors for common use cases
export const useUser = () => useAuthStore((state) => state.user);
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);
export const useAuthLoading = () => useAuthStore((state) => state.isLoading);

// For external access (outside React components)
export const getAccessToken = () => useAuthStore.getState().tokens?.accessToken || null;
```

### Form Handling

Use React Hook Form with Zod for validation:

```typescript
const loginSchema = z.object({
    email: z.string().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
    rememberMe: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginPage() {
    const navigate = useNavigate();
    const { login, isLoading, error } = useAuthStore();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
        defaultValues: { rememberMe: false },
    });

    const onSubmit = async (data: LoginFormData) => {
        try {
            await login({ email: data.email, password: data.password });
            navigate('/dashboard', { replace: true });
        } catch {
            // Error handled by store
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)}>
            <Input
                {...register('email')}
                error={errors.email?.message}
            />
            {/* ... */}
        </form>
    );
}
```

### Service/API Patterns

#### Custom API Error

```typescript
export class ApiError extends Error {
    code?: string;
    details?: Record<string, unknown>;
    status?: number;

    constructor(
        message: string,
        code?: string,
        details?: Record<string, unknown>,
        status?: number
    ) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.details = details;
        this.status = status;
    }
}
```

#### Service Object Pattern

```typescript
export const authService = {
    async login(credentials: LoginCredentials): Promise<AuthResponse> {
        const response = await api.post<AuthResponse>('/auth/login', credentials);
        return response.data;
    },

    async register(data: RegisterData): Promise<AuthResponse> {
        const response = await api.post<AuthResponse>('/auth/register', data);
        return response.data;
    },

    async logout(refreshToken: string): Promise<void> {
        await api.post('/auth/logout', { refreshToken });
    },
};
```

### Type Definitions

Organize types with section comments:

```typescript
// ============================================================================
// User Types
// ============================================================================
export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER' | 'STAFF' | 'CUSTOMER';

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    restaurantId?: string;
}

// ============================================================================
// Order Types
// ============================================================================
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed';

export interface Order {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    items: OrderItem[];
    totalAmount: number;
}
```

### Frontend Testing

#### Vitest + React Testing Library

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';

describe('Button', () => {
    it('renders children correctly', () => {
        render(<Button>Click me</Button>);
        expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument();
    });

    it('handles click events', async () => {
        const handleClick = vi.fn();
        const user = userEvent.setup();

        render(<Button onClick={handleClick}>Click me</Button>);
        await user.click(screen.getByRole('button'));

        expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('disables button when loading', () => {
        render(<Button isLoading>Click me</Button>);
        expect(screen.getByRole('button')).toBeDisabled();
    });
});
```

### Frontend Import Organization

```typescript
// React and framework imports
import { useState, useEffect, forwardRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// React Router
import { Link, useNavigate, useLocation } from 'react-router-dom';

// UI libraries
import clsx from 'clsx';

// Internal - Store
import { useAuthStore } from '@/store/authStore';

// Internal - Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

// Internal - Services
import { authService } from '@/services/authService';

// Internal - Types (use `import type`)
import type { User, LoginCredentials } from '@/types';
```

---

## General Patterns

### Multi-Tenancy

All tenant-scoped queries include `restaurant_id`:

```go
// Backend
func (r *OrderRepository) GetByID(ctx context.Context, restaurantID, orderID uuid.UUID) (*Order, error) {
    query := `SELECT * FROM orders WHERE restaurant_id = $1 AND id = $2`
    // ...
}
```

```typescript
// Frontend - API calls include restaurant context
const orders = await orderService.getOrders(restaurantId);
```

### Authentication Flow

1. JWT tokens (access + refresh)
2. Access token stored in memory/state
3. Refresh token in HTTP-only cookie or localStorage
4. Automatic token refresh before expiration
5. Role-based middleware/guards for authorization

### Real-Time Updates

- WebSocket connection at `/ws`
- Kitchen displays subscribe to order updates
- Order status changes broadcast to relevant clients

### Transaction Patterns

For operations requiring atomicity across multiple tables:

```go
// Using InTransaction helper
err := db.InTransaction(ctx, func(tx *sqlx.Tx) error {
    // Use transactional repositories
    ingredientRepoTx := ingredientRepo.WithTx(tx)
    movementRepoTx := stockMovementRepo.WithTx(tx)

    // All operations use the same transaction
    if err := ingredientRepoTx.UpdateStock(ctx, id, -portions); err != nil {
        return err // Transaction rolls back
    }

    if err := movementRepoTx.Create(ctx, movement); err != nil {
        return err // Transaction rolls back
    }

    return nil // Transaction commits
})
```

**WithTx Pattern:**

Repositories that need transaction support implement `WithTx`:

```go
type IngredientRepositoryTx interface {
    domain.IngredientRepository
    WithTx(tx *sqlx.Tx) domain.IngredientRepository
}

func (r *IngredientRepository) WithTx(tx *sqlx.Tx) domain.IngredientRepository {
    return &IngredientRepository{db: r.db, exec: tx}
}
```

**Optimistic Locking for Concurrency:**

```go
// Prevent negative stock with SQL constraint
UPDATE ingredients
SET current_portions = current_portions + $1
WHERE id = $2 AND current_portions + $1 >= 0
RETURNING current_portions
```

### Cross-Entity Integration (Graceful Secondary Effects)

When a primary operation triggers secondary effects on other entities (e.g., order creation occupies a table), follow this pattern:

```go
// The primary operation MUST succeed or fail cleanly
order, err := uc.orderRepo.Create(ctx, order)
if err != nil {
    return nil, errors.Wrap(err, "failed to create order")
}

// Secondary effects are best-effort — log failures but don't fail the primary operation
if order.TableID != nil && order.Type == domain.OrderTypeDineIn {
    if err := uc.handleOrderCreatedTableOccupation(ctx, order, input); err != nil {
        uc.log.Warn("table occupation failed after order creation",
            zap.Error(err),
            zap.String("orderId", order.ID.String()),
        )
        // Don't return error — the order was created successfully
    }
}
```

This ensures the critical path (order creation) is reliable while secondary integrations (table status changes) degrade gracefully.

### Error Handling Philosophy

1. **Backend:** Return structured errors with codes
2. **Frontend:** Catch and display user-friendly messages
3. **Logging:** Log errors at the service layer
4. **Propagation:** Errors bubble up through layers unchanged

### Code Documentation

#### Go Comments

```go
// Package domain contains the core business entities and interfaces.
package domain

// Order represents a customer order in the system.
type Order struct { }

// CalculateTotal computes the total amount for the order including tax.
func (o *Order) CalculateTotal() { }
```

#### TypeScript JSDoc

```typescript
/**
 * Format price from cents to display string
 * @param cents - Price in cents
 * @param currency - Currency code (default: USD)
 * @returns Formatted price string
 */
export function formatPrice(cents: number, currency = 'USD'): string { }
```

---

## Linting and Formatting

### Backend (golangci-lint)

Key enabled linters:
- `errcheck` - Check for unchecked errors
- `gosec` - Security issues
- `govet` - Go vet checks
- `staticcheck` - Static analysis
- `gofmt`, `goimports` - Formatting
- `gocyclo` - Cyclomatic complexity (max: 15)
- `revive` - Naming and style rules

### Frontend (ESLint + Prettier)

ESLint rules:
- No `any` types (`@typescript-eslint/no-explicit-any: error`)
- Consistent type imports
- No floating promises
- Strict equality (`===`)

Prettier config:
- Print width: 100
- Single quotes
- Semicolons: yes
- Tab width: 2
- Trailing comma: ES5
