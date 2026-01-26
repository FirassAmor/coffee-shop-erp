// Package usecase contains the business logic implementations.
// Use cases orchestrate domain entities and repositories to fulfill business requirements.
package usecase

import (
	"crypto/rand"
	"encoding/base64"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"go.uber.org/zap"
)

// generateRandomToken generates a random token of the specified length.
func generateRandomToken(length int) (string, error) {
	bytes := make([]byte, length)
	if _, err := rand.Read(bytes); err != nil {
		return "", err
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

// Stub use cases for other entities

// UserUseCase handles user business logic.
type UserUseCase struct {
	userRepo domain.UserRepository
	log      *zap.Logger
}

// NewUserUseCase creates a new UserUseCase.
func NewUserUseCase(userRepo domain.UserRepository, log *zap.Logger) *UserUseCase {
	return &UserUseCase{userRepo: userRepo, log: log}
}

// MenuUseCase handles menu business logic.
type MenuUseCase struct {
	menuRepo  domain.MenuRepository
	cacheRepo domain.CacheRepository
	log       *zap.Logger
}

// NewMenuUseCase creates a new MenuUseCase.
func NewMenuUseCase(menuRepo domain.MenuRepository, cacheRepo domain.CacheRepository, log *zap.Logger) *MenuUseCase {
	return &MenuUseCase{menuRepo: menuRepo, cacheRepo: cacheRepo, log: log}
}

// OrderUseCase handles order business logic.
type OrderUseCase struct {
	orderRepo domain.OrderRepository
	menuRepo  domain.MenuRepository
	tableRepo domain.TableRepository
	wsHub     *websocket.Hub
	log       *zap.Logger
}

// NewOrderUseCase creates a new OrderUseCase.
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

// TableUseCase handles table business logic.
type TableUseCase struct {
	tableRepo domain.TableRepository
	log       *zap.Logger
}

// NewTableUseCase creates a new TableUseCase.
func NewTableUseCase(tableRepo domain.TableRepository, log *zap.Logger) *TableUseCase {
	return &TableUseCase{tableRepo: tableRepo, log: log}
}
