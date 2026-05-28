# Coffee Shop ERP - Makefile
# Common commands for development, testing, and deployment

.PHONY: help setup dev dev-backend dev-frontend stop clean test test-backend test-frontend lint lint-backend lint-frontend migrate-up migrate-down migrate-create seed build docker-build docker-up docker-down logs check-local-deps dev-local dev-local-stop test-e2e test-e2e-headed test-e2e-demo-fr

# Default target
.DEFAULT_GOAL := help

# Colors for terminal output
CYAN := \033[0;36m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Variables
DOCKER_COMPOSE := docker compose
BACKEND_DIR := ./backend
FRONTEND_DIR := ./frontend
MIGRATION_DIR := $(BACKEND_DIR)/migrations

# Database configuration (reads from .env or uses defaults matching docker-compose.yml)
DB_USER ?= coffee_admin
DB_PASSWORD ?= coffee_secret_2024
DB_NAME ?= coffee_shop_erp
REDIS_PASSWORD ?= redis_secret_2024

#==============================================================================
# HELP
#==============================================================================

help: ## Show this help message
	@echo ''
	@echo '${CYAN}Coffee Shop ERP - Development Commands${NC}'
	@echo ''
	@echo 'Usage:'
	@echo '  make ${GREEN}<target>${NC}'
	@echo ''
	@echo 'Targets:'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  ${GREEN}%-20s${NC} %s\n", $$1, $$2}' $(MAKEFILE_LIST)

#==============================================================================
# SETUP
#==============================================================================

setup: ## Initial project setup (install dependencies, setup env files)
	@echo "${CYAN}Setting up Coffee Shop ERP...${NC}"
	@echo ""
	@echo "${YELLOW}1. Copying environment files...${NC}"
	@if [ ! -f .env ]; then cp .env.example .env && echo "  Created .env from .env.example"; else echo "  .env already exists, skipping"; fi
	@if [ ! -f $(BACKEND_DIR)/.env ]; then cp $(BACKEND_DIR)/.env.example $(BACKEND_DIR)/.env && echo "  Created backend/.env"; else echo "  backend/.env already exists, skipping"; fi
	@if [ ! -f $(FRONTEND_DIR)/.env ]; then cp $(FRONTEND_DIR)/.env.example $(FRONTEND_DIR)/.env && echo "  Created frontend/.env"; else echo "  frontend/.env already exists, skipping"; fi
	@echo ""
	@echo "${YELLOW}2. Installing backend dependencies...${NC}"
	@cd $(BACKEND_DIR) && go mod download
	@echo ""
	@echo "${YELLOW}3. Installing frontend dependencies...${NC}"
	@cd $(FRONTEND_DIR) && npm install
	@echo ""
	@echo "${YELLOW}4. Setting up pre-commit hooks...${NC}"
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "  pre-commit not installed, skipping hooks setup"; fi
	@echo ""
	@echo "${GREEN}Setup complete! Run 'make dev' to start development.${NC}"

setup-hooks: ## Install pre-commit hooks
	@echo "${CYAN}Installing pre-commit hooks...${NC}"
	@pip install pre-commit
	@pre-commit install
	@echo "${GREEN}Pre-commit hooks installed!${NC}"

#==============================================================================
# DEVELOPMENT
#==============================================================================

dev: ## Start all services for development (docker-compose)
	@echo "${CYAN}Starting development environment...${NC}"
	$(DOCKER_COMPOSE) up --build

dev-detached: ## Start all services in detached mode
	@echo "${CYAN}Starting development environment (detached)...${NC}"
	$(DOCKER_COMPOSE) up --build -d
	@echo ""
	@echo "${GREEN}Services started!${NC}"
	@echo "  Frontend: http://localhost:3003"
	@echo "  Backend:  http://localhost:8083"
	@echo "  Health:   http://localhost:8083/health"

dev-backend: ## Start only backend with hot reload (requires local Go)
	@echo "${CYAN}Starting backend with hot reload...${NC}"
	@cd $(BACKEND_DIR) && air -c .air.toml

dev-frontend: ## Start only frontend with hot reload (requires local Node)
	@echo "${CYAN}Starting frontend with hot reload...${NC}"
	@cd $(FRONTEND_DIR) && npm run dev

stop: ## Stop all running containers
	@echo "${CYAN}Stopping all services...${NC}"
	$(DOCKER_COMPOSE) down
	@echo "${GREEN}All services stopped.${NC}"

clean: ## Stop containers and remove volumes
	@echo "${RED}Stopping services and removing volumes...${NC}"
	$(DOCKER_COMPOSE) down -v --remove-orphans
	@echo "${GREEN}Cleanup complete.${NC}"

restart: ## Restart all services
	@echo "${CYAN}Restarting services...${NC}"
	$(DOCKER_COMPOSE) restart

logs: ## Show logs from all containers
	$(DOCKER_COMPOSE) logs -f

logs-backend: ## Show backend logs
	$(DOCKER_COMPOSE) logs -f backend

logs-frontend: ## Show frontend logs
	$(DOCKER_COMPOSE) logs -f frontend

#==============================================================================
# TESTING
#==============================================================================

test: test-backend test-frontend ## Run all tests

test-backend: ## Run backend tests
	@echo "${CYAN}Running backend tests...${NC}"
	@cd $(BACKEND_DIR) && go test -v -race -cover ./...

test-backend-coverage: ## Run backend tests with coverage report
	@echo "${CYAN}Running backend tests with coverage...${NC}"
	@cd $(BACKEND_DIR) && go test -v -race -coverprofile=coverage.out ./...
	@cd $(BACKEND_DIR) && go tool cover -html=coverage.out -o coverage.html
	@echo "${GREEN}Coverage report generated at backend/coverage.html${NC}"

test-frontend: ## Run frontend tests
	@echo "${CYAN}Running frontend tests...${NC}"
	@cd $(FRONTEND_DIR) && npm run test

test-frontend-coverage: ## Run frontend tests with coverage
	@echo "${CYAN}Running frontend tests with coverage...${NC}"
	@cd $(FRONTEND_DIR) && npm run test:coverage

test-e2e: ## Run end-to-end tests
	@echo "${CYAN}Running E2E tests...${NC}"
	@cd $(FRONTEND_DIR) && npm run test:e2e

test-e2e-headed: ## Run end-to-end tests in headed mode (visible browser)
	@echo "${CYAN}Running E2E tests in headed mode...${NC}"
	@cd $(FRONTEND_DIR) && npm run test:e2e:headed

test-e2e-demo-fr: ## Run French menu creation demo test in headed mode
	@echo "${CYAN}Running French demo E2E test in headed mode...${NC}"
	@cd $(FRONTEND_DIR) && npm run test:e2e:demo:fr

test-integration: ## Run integration tests
	@echo "${CYAN}Running integration tests...${NC}"
	@cd $(BACKEND_DIR) && go test -v -tags=integration ./tests/integration/...

#==============================================================================
# LINTING & FORMATTING
#==============================================================================

lint: lint-backend lint-frontend ## Run all linters

lint-backend: ## Run backend linter (golangci-lint via Docker)
	@echo "${CYAN}Linting backend...${NC}"
	@docker run --rm -v "$(CURDIR)/backend:/app" -w /app golangci/golangci-lint:v1.55.2 golangci-lint run ./...

lint-frontend: ## Run frontend linter (ESLint)
	@echo "${CYAN}Linting frontend...${NC}"
	@cd $(FRONTEND_DIR) && npm run lint

fmt: fmt-backend fmt-frontend ## Format all code

fmt-backend: ## Format backend code
	@echo "${CYAN}Formatting backend code...${NC}"
	@cd $(BACKEND_DIR) && go fmt ./...
	@cd $(BACKEND_DIR) && goimports -w .

fmt-frontend: ## Format frontend code
	@echo "${CYAN}Formatting frontend code...${NC}"
	@cd $(FRONTEND_DIR) && npm run format

#==============================================================================
# DATABASE MIGRATIONS
#==============================================================================

migrate-up: ## Run all pending migrations
	@echo "${CYAN}Running database migrations...${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/migrate/main.go up

migrate-down: ## Rollback the last migration
	@echo "${CYAN}Rolling back last migration...${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/migrate/main.go down

migrate-down-all: ## Rollback all migrations
	@echo "${RED}Rolling back ALL migrations...${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/migrate/main.go down-all

migrate-create: ## Create a new migration file (usage: make migrate-create name=create_users)
	@if [ -z "$(name)" ]; then echo "${RED}Error: name is required. Usage: make migrate-create name=create_users${NC}"; exit 1; fi
	@echo "${CYAN}Creating migration: $(name)${NC}"
	@migrate create -ext sql -dir $(MIGRATION_DIR) -seq $(name)
	@echo "${GREEN}Migration files created in $(MIGRATION_DIR)${NC}"

migrate-status: ## Show migration status
	@echo "${CYAN}Migration status:${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/migrate/main.go status

migrate-force: ## Force set migration version (usage: make migrate-force version=1)
	@if [ -z "$(version)" ]; then echo "${RED}Error: version is required. Usage: make migrate-force version=1${NC}"; exit 1; fi
	@echo "${YELLOW}Force setting migration version to: $(version)${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/migrate/main.go force $(version)

#==============================================================================
# DATABASE OPERATIONS
#==============================================================================

seed: ## Seed the database with sample data
	@echo "${CYAN}Seeding database...${NC}"
	$(DOCKER_COMPOSE) exec backend go run cmd/seed/main.go
	@echo "${GREEN}Database seeded!${NC}"

seed-full: ## Seed full data (ingredients, supplies, recipes, orders, sessions)
	@echo "${CYAN}Seeding full data (ingredients, supplies, recipes, orders, sessions)...${NC}"
	$(DOCKER_COMPOSE) exec -T postgres psql -U $(DB_USER) -d $(DB_NAME) < $(BACKEND_DIR)/migrations/seed_full_data.sql
	@echo "${GREEN}Full data seeded!${NC}"

seed-all: seed seed-full ## Run basic seed + full seed (complete data)

seed-orders: ## Seed sample orders data
	@echo "${CYAN}Seeding sample orders...${NC}"
	$(DOCKER_COMPOSE) exec -T postgres psql -U $(DB_USER) -d $(DB_NAME) -f /scripts/seed-data.sql
	@echo "${GREEN}Sample orders seeded!${NC}"

db-reset: ## Reset database (drop, recreate, migrate, seed all data)
	@echo "${RED}Resetting database...${NC}"
	$(DOCKER_COMPOSE) exec postgres psql -U $(DB_USER) -c "DROP DATABASE IF EXISTS $(DB_NAME);"
	$(DOCKER_COMPOSE) exec postgres psql -U $(DB_USER) -c "CREATE DATABASE $(DB_NAME);"
	@make migrate-up
	@make seed-all
	@echo "${GREEN}Database reset complete!${NC}"

db-shell: ## Open PostgreSQL shell
	$(DOCKER_COMPOSE) exec postgres psql -U $(DB_USER) -d $(DB_NAME)

redis-shell: ## Open Redis CLI
	$(DOCKER_COMPOSE) exec redis redis-cli -a $(REDIS_PASSWORD)

#==============================================================================
# BUILD & DEPLOYMENT
#==============================================================================

build: build-backend build-frontend ## Build all for production

build-backend: ## Build backend binary
	@echo "${CYAN}Building backend...${NC}"
	@cd $(BACKEND_DIR) && CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o bin/api ./cmd/api
	@echo "${GREEN}Backend binary built at backend/bin/api${NC}"

build-frontend: ## Build frontend for production
	@echo "${CYAN}Building frontend...${NC}"
	@cd $(FRONTEND_DIR) && npm run build
	@echo "${GREEN}Frontend built at frontend/dist${NC}"

docker-build: ## Build Docker images for production
	@echo "${CYAN}Building Docker images...${NC}"
	$(DOCKER_COMPOSE) -f docker-compose.yml -f docker-compose.prod.yml build

docker-push: ## Push Docker images to registry
	@echo "${CYAN}Pushing Docker images...${NC}"
	$(DOCKER_COMPOSE) -f docker-compose.yml -f docker-compose.prod.yml push

#==============================================================================
# UTILITIES
#==============================================================================

generate: ## Run go generate
	@echo "${CYAN}Running go generate...${NC}"
	@cd $(BACKEND_DIR) && go generate ./...

swagger: ## Generate Swagger documentation
	@echo "${CYAN}Generating Swagger docs...${NC}"
	@cd $(BACKEND_DIR) && swag init -g cmd/api/main.go -o docs
	@echo "${GREEN}Swagger docs generated at backend/docs${NC}"

deps-update: ## Update all dependencies
	@echo "${CYAN}Updating dependencies...${NC}"
	@cd $(BACKEND_DIR) && go get -u ./... && go mod tidy
	@cd $(FRONTEND_DIR) && npm update
	@echo "${GREEN}Dependencies updated!${NC}"

check: ## Run pre-commit checks on all files
	@echo "${CYAN}Running pre-commit checks...${NC}"
	@pre-commit run --all-files

health: ## Check health of running services
	@echo "${CYAN}Checking service health...${NC}"
	@echo ""
	@echo "Backend API:"
	@curl -s http://localhost:8083/health | jq . || echo "  ${RED}Backend not responding${NC}"
	@echo ""
	@echo "Frontend:"
	@curl -s -o /dev/null -w "  Status: %{http_code}\n" http://localhost:3003 || echo "  ${RED}Frontend not responding${NC}"

#==============================================================================
# LOCAL DEVELOPMENT (DB in Docker, backend+frontend local)
#==============================================================================

check-local-deps: ## Check all dependencies needed for local development
	@echo "${CYAN}Checking local development dependencies...${NC}"
	@echo ""
	@MISSING=0; \
	\
	echo "${YELLOW}[1/7] Docker...${NC}"; \
	if ! command -v docker >/dev/null 2>&1; then \
		echo "  ${RED}MISSING: docker${NC}"; \
		echo "  Install: https://docs.docker.com/get-docker/"; \
		MISSING=1; \
	else \
		echo "  ${GREEN}OK${NC} - $$(docker --version)"; \
	fi; \
	\
	echo "${YELLOW}[2/7] Docker Compose...${NC}"; \
	if ! docker compose version >/dev/null 2>&1; then \
		echo "  ${RED}MISSING: docker compose${NC}"; \
		echo "  Install: https://docs.docker.com/compose/install/"; \
		MISSING=1; \
	else \
		echo "  ${GREEN}OK${NC} - $$(docker compose version)"; \
	fi; \
	\
	echo "${YELLOW}[3/7] Go (>= 1.21)...${NC}"; \
	if ! command -v go >/dev/null 2>&1; then \
		echo "  ${RED}MISSING: go${NC}"; \
		echo "  Install: brew install go"; \
		MISSING=1; \
	else \
		GO_VER=$$(go version | grep -oE 'go[0-9]+\.[0-9]+' | head -1 | sed 's/go//'); \
		GO_MAJOR=$$(echo $$GO_VER | cut -d. -f1); \
		GO_MINOR=$$(echo $$GO_VER | cut -d. -f2); \
		if [ "$$GO_MAJOR" -lt 1 ] || ([ "$$GO_MAJOR" -eq 1 ] && [ "$$GO_MINOR" -lt 21 ]); then \
			echo "  ${RED}OUTDATED: go $$GO_VER (need >= 1.21)${NC}"; \
			echo "  Upgrade: brew upgrade go"; \
			MISSING=1; \
		else \
			echo "  ${GREEN}OK${NC} - go$$GO_VER"; \
		fi; \
	fi; \
	\
	echo "${YELLOW}[4/7] Air (Go hot reload)...${NC}"; \
	if ! command -v air >/dev/null 2>&1; then \
		echo "  ${RED}MISSING: air${NC}"; \
		echo "  Install: go install github.com/air-verse/air@latest"; \
		MISSING=1; \
	else \
		echo "  ${GREEN}OK${NC} - air found"; \
	fi; \
	\
	echo "${YELLOW}[5/7] Node.js (>= 18)...${NC}"; \
	if ! command -v node >/dev/null 2>&1; then \
		echo "  ${RED}MISSING: node${NC}"; \
		echo "  Install: brew install node"; \
		MISSING=1; \
	else \
		NODE_MAJOR=$$(node -v | sed 's/v//' | cut -d. -f1); \
		if [ "$$NODE_MAJOR" -lt 18 ]; then \
			echo "  ${RED}OUTDATED: node $$(node -v) (need >= 18)${NC}"; \
			echo "  Upgrade: brew upgrade node"; \
			MISSING=1; \
		else \
			echo "  ${GREEN}OK${NC} - node $$(node -v)"; \
		fi; \
	fi; \
	\
	echo "${YELLOW}[6/7] Backend Go modules...${NC}"; \
	if [ ! -d "$(BACKEND_DIR)/vendor" ] && [ ! -f "$$(go env GOMODCACHE)/cache/download/sumdb/sum.golang.org/lookup/github.com/gin-gonic/gin@v1.9.1" ] 2>/dev/null; then \
		echo "  ${YELLOW}Go modules may need downloading${NC}"; \
		echo "  Run: cd backend && go mod download"; \
	else \
		echo "  ${GREEN}OK${NC} - modules available"; \
	fi; \
	\
	echo "${YELLOW}[7/7] Frontend node_modules...${NC}"; \
	if [ ! -d "$(FRONTEND_DIR)/node_modules" ]; then \
		echo "  ${RED}MISSING: frontend/node_modules${NC}"; \
		echo "  Install: cd frontend && npm install"; \
		MISSING=1; \
	else \
		echo "  ${GREEN}OK${NC} - node_modules present"; \
	fi; \
	\
	echo ""; \
	if [ ! -f "$(BACKEND_DIR)/.env" ]; then \
		echo "  ${RED}MISSING: backend/.env${NC}"; \
		echo "  Run: cp backend/.env.example backend/.env"; \
		MISSING=1; \
	fi; \
	if [ ! -f "$(FRONTEND_DIR)/.env" ]; then \
		echo "  ${RED}MISSING: frontend/.env${NC}"; \
		echo "  Run: cp frontend/.env.example frontend/.env"; \
		MISSING=1; \
	fi; \
	\
	if [ "$$MISSING" -eq 1 ]; then \
		echo ""; \
		echo "${RED}Some dependencies are missing. Please install them and try again.${NC}"; \
		exit 1; \
	fi; \
	echo "${GREEN}All dependencies are present!${NC}"

dev-local: check-local-deps ## Start DB/Redis in Docker, seed full data, run backend & frontend locally
	@echo ""
	@echo "${CYAN}========================================${NC}"
	@echo "${CYAN}  Starting Local Development Environment${NC}"
	@echo "${CYAN}========================================${NC}"
	@echo ""
	@echo "${YELLOW}[1/5] Starting PostgreSQL and Redis in Docker...${NC}"
	@$(DOCKER_COMPOSE) up -d postgres redis
	@echo ""
	@echo "${YELLOW}[2/5] Waiting for services to be healthy...${NC}"
	@until docker inspect --format='{{.State.Health.Status}}' coffee_shop_postgres 2>/dev/null | grep -q "healthy"; do \
		printf "."; sleep 1; \
	done; echo " ${GREEN}PostgreSQL ready${NC}"
	@until docker inspect --format='{{.State.Health.Status}}' coffee_shop_redis 2>/dev/null | grep -q "healthy"; do \
		printf "."; sleep 1; \
	done; echo " ${GREEN}Redis ready${NC}"
	@echo ""
	@echo "${YELLOW}[3/5] Running database migrations...${NC}"
	@cd $(BACKEND_DIR) && go run cmd/migrate/main.go up
	@echo ""
	@echo "${YELLOW}[4/5] Seeding database...${NC}"
	@cd $(BACKEND_DIR) && go run cmd/seed/main.go
	@$(DOCKER_COMPOSE) exec -T postgres psql -U $(DB_USER) -d $(DB_NAME) < $(BACKEND_DIR)/migrations/seed_full_data.sql
	@echo "${GREEN}Database seeded with full data!${NC}"
	@echo ""
	@echo "${YELLOW}[5/5] Starting backend and frontend...${NC}"
	@echo ""
	@mkdir -p .pids
	@echo "${CYAN}Starting backend (air)...${NC}"
	@cd $(BACKEND_DIR) && air -c .air.toml & echo $$! > .pids/backend.pid
	@echo "${CYAN}Starting frontend (vite)...${NC}"
	@cd $(FRONTEND_DIR) && npm run dev & echo $$! > .pids/frontend.pid
	@sleep 3
	@echo ""
	@echo "${GREEN}========================================${NC}"
	@echo "${GREEN}  Local dev environment is running!${NC}"
	@echo "${GREEN}========================================${NC}"
	@echo ""
	@echo "  Frontend: ${CYAN}http://localhost:3003${NC}"
	@echo "  Backend:  ${CYAN}http://localhost:8083${NC}"
	@echo "  Postgres: ${CYAN}localhost:5436${NC}"
	@echo "  Redis:    ${CYAN}localhost:6382${NC}"
	@echo ""
	@echo "  Stop with: ${YELLOW}make dev-local-stop${NC}"
	@echo ""
	@wait

dev-local-stop: ## Stop local dev environment (backend, frontend, Docker DB/Redis)
	@echo "${CYAN}Stopping local development environment...${NC}"
	@if [ -f .pids/backend.pid ]; then \
		kill $$(cat .pids/backend.pid) 2>/dev/null || true; \
		rm -f .pids/backend.pid; \
		echo "  ${GREEN}Backend stopped${NC}"; \
	fi
	@if [ -f .pids/frontend.pid ]; then \
		kill $$(cat .pids/frontend.pid) 2>/dev/null || true; \
		rm -f .pids/frontend.pid; \
		echo "  ${GREEN}Frontend stopped${NC}"; \
	fi
	@$(DOCKER_COMPOSE) stop postgres redis
	@rm -rf .pids
	@echo "${GREEN}Local dev environment stopped.${NC}"

#==============================================================================
# QUICK COMMANDS
#==============================================================================

up: dev-detached ## Alias for dev-detached
down: stop ## Alias for stop
t: test ## Alias for test
l: lint ## Alias for lint
