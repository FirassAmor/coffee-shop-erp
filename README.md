# Coffee Shop ERP System

A modern, full-stack Enterprise Resource Planning (ERP) system designed for coffee shops and restaurants. Built with Go, React, PostgreSQL, and Redis.

## Features

- **QR Code Ordering**: Customers scan QR codes at tables to view menus and place orders
- **Real-time Updates**: Orders appear instantly on kitchen displays and owner dashboards via WebSocket
- **Multi-tenant**: Support for multiple restaurants under one platform
- **Table Management**: Full table lifecycle (available → occupied → cleaning → available), session tracking, occupancy stats
- **Order-Table Integration**: Dine-in orders automatically manage table status and sessions
- **Inventory Management**: Track ingredients, supplies, stock levels with recipe-based auto-deduction
- **Recipe System**: Link menu items to ingredients, calculate available servings, option-based adjustments
- **Staff Management**: Role-based access control for owners, managers, staff, and kitchen
- **Analytics & Reporting**: Sales reports, popular items, peak hours, table occupancy analytics
- **Payment Integration**: Ready for payment gateway integration (Stripe, etc.)

## Tech Stack

### Backend
- **Go 1.21+** with Gin web framework
- **Clean Architecture** (Domain, UseCase, Repository, Delivery layers)
- **PostgreSQL 15+** with SQLX
- **Redis** for caching and sessions
- **WebSocket** for real-time features (gorilla/websocket)
- **JWT** for authentication
- **Zap** for structured logging

### Frontend
- **React 18+** with TypeScript (strict mode)
- **Vite** for fast development and building
- **TailwindCSS** for styling
- **Zustand** for state management
- **TanStack Query** for data fetching
- **React Router v6** for navigation
- **Socket.io-client** for real-time updates

### Infrastructure
- **Docker & Docker Compose** for containerization
- **Nginx** as reverse proxy
- **GitHub Actions** for CI/CD

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              CLIENTS                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                   │
│  │   Customer   │  │   Kitchen    │  │    Owner     │                   │
│  │   (Mobile)   │  │   Display    │  │  Dashboard   │                   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘                   │
└─────────┼─────────────────┼─────────────────┼───────────────────────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React + TS)                            │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  Features: Auth | Menu | Orders | Tables | Kitchen | Dashboard   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  Core: Components | Hooks | Services | Store | Types             │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
          │ HTTP/REST                        │ WebSocket
          ▼                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          NGINX (Reverse Proxy)                           │
└─────────────────────────────────────────────────────────────────────────┘
          │                                  │
          ▼                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           BACKEND (Go + Gin)                             │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     DELIVERY LAYER                                │   │
│  │  HTTP Handlers | WebSocket Hub | DTOs | Middleware               │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     USE CASE LAYER                                │   │
│  │  Business Logic | Validation | Orchestration                     │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     DOMAIN LAYER                                  │   │
│  │  Entities | Interfaces | Business Rules (Zero Dependencies)      │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                   REPOSITORY LAYER                                │   │
│  │  PostgreSQL Repos | Redis Repos | External APIs                  │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
          │                                  │
          ▼                                  ▼
┌──────────────────────────┐    ┌──────────────────────────┐
│      PostgreSQL 15       │    │         Redis 7          │
│   (Primary Database)     │    │   (Cache & Sessions)     │
└──────────────────────────┘    └──────────────────────────┘
```

## Project Structure

```
coffee-shop-erp/
├── backend/
│   ├── cmd/
│   │   ├── api/              # Main application entry point
│   │   ├── migrate/          # Database migration tool
│   │   └── seed/             # Database seeding tool
│   ├── internal/
│   │   ├── config/           # Configuration loading
│   │   ├── delivery/         # HTTP handlers & WebSocket
│   │   ├── domain/           # Entities & interfaces
│   │   ├── middleware/       # HTTP middleware
│   │   ├── repository/       # Data access layer
│   │   └── usecase/          # Business logic
│   ├── pkg/
│   │   ├── errors/           # Custom error types
│   │   ├── logger/           # Structured logging
│   │   └── utils/            # Utility functions
│   ├── migrations/           # SQL migration files + seed_full_data.sql
│   ├── scripts/              # Helper scripts
│   └── tests/                # Integration & E2E tests
│
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── features/         # Feature modules
│   │   ├── hooks/            # Custom React hooks
│   │   ├── lib/              # Third-party configs
│   │   ├── services/         # API services
│   │   ├── store/            # Zustand stores
│   │   ├── types/            # TypeScript types
│   │   └── utils/            # Helper functions
│   └── public/               # Static assets
│
├── nginx/                    # Nginx configuration
├── .github/workflows/        # CI/CD pipelines
├── docker-compose.yml        # Development environment
└── Makefile                  # Common commands
```

## Quick Start

### Prerequisites

- **Docker** and **Docker Compose** (v2.0+)
- **Go 1.21+** (for local development without Docker)
- **Node.js 18+** and npm (for local frontend development)
- **Make** (optional, but recommended)

### Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-org/coffee-shop-erp.git
   cd coffee-shop-erp
   ```

2. **Set up environment files**
   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. **Start the development environment**
   ```bash
   make dev
   # Or without Make:
   docker compose up --build
   ```

4. **Seed full demo data** (optional but recommended)
   ```bash
   docker compose exec -T postgres psql -U coffee_admin -d coffee_shop_erp < backend/migrations/seed_full_data.sql
   ```

5. **Access the application**
   - Frontend: http://localhost:3003
   - Backend API: http://localhost:8083
   - Health Check: http://localhost:8083/health

### One-Command Setup

```bash
make setup && make dev
```

## Development

### Available Make Commands

```bash
make help           # Show all available commands
make setup          # Initial project setup
make dev            # Start all services with hot reload
make stop           # Stop all services
make test           # Run all tests
make lint           # Run all linters
make migrate-up     # Run database migrations
make migrate-down   # Rollback last migration
make seed           # Seed database with sample data
make logs           # View all service logs
make clean          # Stop and remove all volumes
```

### Local Development (without Docker)

**Backend:**
```bash
cd backend
go mod download
# Ensure PostgreSQL and Redis are running locally
air -c .air.toml  # Hot reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Database Migrations

```bash
# Create a new migration
make migrate-create name=create_orders

# Run pending migrations
make migrate-up

# Rollback last migration
make migrate-down

# Check migration status
make migrate-status
```

### Running Tests

```bash
# All tests
make test

# Backend only
make test-backend

# Frontend only
make test-frontend

# With coverage
make test-backend-coverage
make test-frontend-coverage

# Integration tests
make test-integration
```

### Linting & Formatting

```bash
# Run all linters
make lint

# Format code
make fmt
```

## API Documentation

API documentation is available via Swagger UI when running in development mode:
- Swagger UI: http://localhost:8083/swagger/index.html
- OpenAPI JSON: http://localhost:8083/swagger/doc.json

### Key Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | User login |
| GET | `/api/v1/restaurants` | List restaurants |
| GET | `/api/v1/menu/:id` | Get menu items |
| POST | `/api/v1/orders` | Create order |
| GET | `/api/v1/tables` | List tables |
| PATCH | `/api/v1/tables/:id/status` | Update table status |
| POST | `/api/v1/tables/:id/occupy` | Occupy table |
| POST | `/api/v1/tables/:id/release` | Release table |
| GET | `/api/v1/tables/stats` | Occupancy statistics |
| GET | `/api/v1/tables/:id/qrcode` | Download QR code |
| POST | `/api/v1/menu/items/:id/recipe` | Assign recipe to menu item |
| GET | `/api/v1/menu/items/:id/can-make` | Available servings |
| WS | `/ws` | WebSocket connection |

## Environment Variables

See [`.env.example`](.env.example) for a complete list of configuration options.

### Required Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DB_HOST` | PostgreSQL host | `postgres` |
| `DB_PORT` | PostgreSQL port | `5436` |
| `DB_USER` | Database user | `coffee_admin` |
| `DB_PASSWORD` | Database password | - |
| `DB_NAME` | Database name | `coffee_shop_erp` |
| `REDIS_HOST` | Redis host | `redis` |
| `REDIS_PASSWORD` | Redis password | - |
| `JWT_SECRET` | JWT signing secret | - |

## Deployment

### Production Build

```bash
# Build backend binary
make build-backend

# Build frontend static files
make build-frontend

# Build Docker images
make docker-build
```

### Docker Production

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## Troubleshooting

### Common Issues

**Port already in use:**
```bash
# Check what's using the port
lsof -i :8083
# Stop the process or change the port in .env
```

**Database connection failed:**
```bash
# Check if PostgreSQL is running
docker compose ps
# View PostgreSQL logs
docker compose logs postgres
```

**Redis connection failed:**
```bash
# Check Redis status
docker compose exec redis redis-cli ping
```

**Frontend not connecting to API:**
- Check `VITE_API_URL` in frontend/.env
- Ensure CORS is configured correctly
- Check browser console for errors

**Hot reload not working:**
- Ensure volumes are mounted correctly in docker-compose.yml
- Check air logs: `docker compose logs backend`
- For frontend, check Vite logs: `docker compose logs frontend`

### Reset Everything

```bash
# Nuclear option - removes all data
make clean
make setup
make dev
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes following our coding standards
4. Write/update tests as needed
5. Run linters and tests (`make lint && make test`)
6. Commit using conventional commits (`feat: add amazing feature`)
7. Push to your fork and create a Pull Request

### Coding Standards

- **Go**: Follow [Effective Go](https://golang.org/doc/effective_go) and run `golangci-lint`
- **TypeScript**: Use strict mode, no `any` types
- **Commits**: Use [Conventional Commits](https://www.conventionalcommits.org/)
- **Tests**: Minimum 80% coverage for critical paths

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

- **Documentation**: [Wiki](https://github.com/your-org/coffee-shop-erp/wiki)
- **Issues**: [GitHub Issues](https://github.com/your-org/coffee-shop-erp/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/coffee-shop-erp/discussions)
