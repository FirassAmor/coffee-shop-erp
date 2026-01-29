// Package usecase contains the business logic implementations.
// Use cases orchestrate domain entities and repositories to fulfill business requirements.
package usecase

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"fmt"

	"github.com/coffee-shop-erp/backend/internal/delivery/websocket"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/service/qrcode"
	"github.com/coffee-shop-erp/backend/pkg/errors"
	"github.com/google/uuid"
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

// GetKitchenOrders retrieves active orders for kitchen display.
func (uc *OrderUseCase) GetKitchenOrders(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Order, error) {
	orders, err := uc.orderRepo.GetActiveOrders(restaurantID)
	if err != nil {
		uc.log.Error("failed to get kitchen orders", zap.Error(err))
		return nil, err
	}
	return orders, nil
}

// GetActiveOrders retrieves all active orders for a restaurant.
func (uc *OrderUseCase) GetActiveOrders(ctx context.Context, restaurantID uuid.UUID) ([]*domain.Order, error) {
	return uc.orderRepo.GetActiveOrders(restaurantID)
}

// GetByID retrieves an order by ID.
func (uc *OrderUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Order, error) {
	return uc.orderRepo.GetByID(id)
}

// List retrieves orders with filters.
func (uc *OrderUseCase) List(ctx context.Context, filter domain.OrderFilter) ([]*domain.Order, int, error) {
	return uc.orderRepo.List(filter)
}

// UpdateStatus updates an order's status.
func (uc *OrderUseCase) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.OrderStatus) error {
	return uc.orderRepo.UpdateStatus(id, status)
}

// UpdateItemStatus updates an order item's status.
func (uc *OrderUseCase) UpdateItemStatus(ctx context.Context, itemID uuid.UUID, status domain.OrderItemStatus) error {
	return uc.orderRepo.UpdateItemStatus(itemID, status)
}

// UpdatePaymentStatus updates an order's payment status.
func (uc *OrderUseCase) UpdatePaymentStatus(ctx context.Context, id uuid.UUID, status domain.PaymentStatus, method *domain.PaymentMethod) error {
	return uc.orderRepo.UpdatePaymentStatus(id, status, method)
}

// Cancel cancels an order.
func (uc *OrderUseCase) Cancel(ctx context.Context, id uuid.UUID) error {
	order, err := uc.orderRepo.GetByID(id)
	if err != nil {
		return err
	}

	if !order.CanBeCancelled() {
		return errors.New("ORDER_CANNOT_CANCEL", "order cannot be cancelled in current status")
	}

	return uc.orderRepo.UpdateStatus(id, domain.OrderStatusCancelled)
}

// TableUseCase handles table business logic.
type TableUseCase struct {
	tableRepo      domain.TableRepository
	restaurantRepo domain.RestaurantRepository
	qrGenerator    *qrcode.Generator
	log            *zap.Logger
}

// NewTableUseCase creates a new TableUseCase.
func NewTableUseCase(
	tableRepo domain.TableRepository,
	restaurantRepo domain.RestaurantRepository,
	qrGenerator *qrcode.Generator,
	log *zap.Logger,
) *TableUseCase {
	return &TableUseCase{
		tableRepo:      tableRepo,
		restaurantRepo: restaurantRepo,
		qrGenerator:    qrGenerator,
		log:            log,
	}
}

// CreateTableInput represents the input for creating a table.
type CreateTableInput struct {
	RestaurantID uuid.UUID
	TableNumber  int
	Name         string
	Capacity     int
	Section      string
	Notes        string
}

// UpdateTableInput represents input for updating a table.
type UpdateTableInput struct {
	TableNumber *int
	Name        *string
	Capacity    *int
	Section     *string
	Notes       *string
}

// Create creates a new table.
func (uc *TableUseCase) Create(ctx context.Context, input *CreateTableInput) (*domain.Table, error) {
	// Check if table number already exists in this restaurant
	exists, err := uc.tableRepo.TableNumberExists(input.RestaurantID, input.TableNumber, nil)
	if err != nil {
		return nil, errors.Wrap(err, "failed to check table number")
	}
	if exists {
		return nil, errors.Conflict("table", "tableNumber", fmt.Sprintf("%d", input.TableNumber))
	}

	// Generate QR code
	qrCode := uuid.New().String()

	table := &domain.Table{
		ID:           uuid.New(),
		RestaurantID: input.RestaurantID,
		TableNumber:  input.TableNumber,
		QRCode:       qrCode,
		Capacity:     input.Capacity,
		Status:       domain.TableStatusAvailable,
	}

	if input.Name != "" {
		table.Name = &input.Name
	}
	if input.Section != "" {
		table.Section = &input.Section
	}
	if input.Notes != "" {
		table.Notes = &input.Notes
	}

	if err := uc.tableRepo.Create(table); err != nil {
		return nil, errors.Wrap(err, "failed to create table")
	}

	uc.log.Info("table created", zap.String("tableId", table.ID.String()), zap.Int("tableNumber", table.TableNumber))

	return table, nil
}

// GetByID retrieves a table by ID.
func (uc *TableUseCase) GetByID(ctx context.Context, id uuid.UUID) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "failed to get table")
	}
	return table, nil
}

// List retrieves tables based on filter.
func (uc *TableUseCase) List(ctx context.Context, filter domain.TableFilter) ([]*domain.Table, error) {
	tables, err := uc.tableRepo.List(filter)
	if err != nil {
		return nil, errors.Wrap(err, "failed to list tables")
	}
	return tables, nil
}

// Update updates a table.
func (uc *TableUseCase) Update(ctx context.Context, id uuid.UUID, input *UpdateTableInput) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByID(id)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}

	if input.TableNumber != nil && *input.TableNumber != table.TableNumber {
		exists, err := uc.tableRepo.TableNumberExists(table.RestaurantID, *input.TableNumber, &id)
		if err != nil {
			return nil, errors.Wrap(err, "failed to check table number")
		}
		if exists {
			return nil, errors.Conflict("table", "tableNumber", fmt.Sprintf("%d", *input.TableNumber))
		}
		table.TableNumber = *input.TableNumber
	}

	if input.Name != nil {
		table.Name = input.Name
	}
	if input.Capacity != nil {
		table.Capacity = *input.Capacity
	}
	if input.Section != nil {
		table.Section = input.Section
	}
	if input.Notes != nil {
		table.Notes = input.Notes
	}

	if err := uc.tableRepo.Update(table); err != nil {
		return nil, errors.Wrap(err, "failed to update table")
	}

	return table, nil
}

// UpdateStatus updates the status of a table.
func (uc *TableUseCase) UpdateStatus(ctx context.Context, id uuid.UUID, status domain.TableStatus) (*domain.Table, error) {
	if err := uc.tableRepo.UpdateStatus(id, status); err != nil {
		return nil, errors.Wrap(err, "failed to update table status")
	}
	return uc.tableRepo.GetByID(id)
}

// Delete deletes a table.
func (uc *TableUseCase) Delete(ctx context.Context, id uuid.UUID) error {
	if err := uc.tableRepo.Delete(id); err != nil {
		return errors.Wrap(err, "failed to delete table")
	}
	return nil
}

// GetByQRCode retrieves a table by QR code.
func (uc *TableUseCase) GetByQRCode(ctx context.Context, qrCode string) (*domain.Table, error) {
	table, err := uc.tableRepo.GetByQRCode(qrCode)
	if err != nil {
		return nil, errors.Wrap(err, "table not found")
	}
	return table, nil
}

// GenerateQRCode generates a QR code PNG for a single table.
// Returns the PNG bytes, filename, and any error.
func (uc *TableUseCase) GenerateQRCode(ctx context.Context, tableID uuid.UUID, size int) ([]byte, string, error) {
	// Get the table
	table, err := uc.tableRepo.GetByID(tableID)
	if err != nil {
		return nil, "", errors.Wrap(err, "table not found")
	}

	// Get the restaurant to get the slug
	restaurant, err := uc.restaurantRepo.GetByID(ctx, table.RestaurantID)
	if err != nil {
		return nil, "", errors.Wrap(err, "restaurant not found")
	}

	// Generate the QR code
	png, err := uc.qrGenerator.GenerateTableQRCode(tableID.String(), restaurant.Slug, table.TableNumber, size)
	if err != nil {
		return nil, "", errors.Wrap(err, "failed to generate QR code")
	}

	filename := qrcode.GenerateFilename(table.TableNumber)
	return png, filename, nil
}

// GenerateBulkQRCodes generates QR codes for all tables in a restaurant as a ZIP file.
// Returns the ZIP bytes, filename, and any error.
func (uc *TableUseCase) GenerateBulkQRCodes(ctx context.Context, restaurantID uuid.UUID, size int) ([]byte, string, error) {
	// Get the restaurant
	restaurant, err := uc.restaurantRepo.GetByID(ctx, restaurantID)
	if err != nil {
		return nil, "", errors.Wrap(err, "restaurant not found")
	}

	// Get all tables for this restaurant
	tables, err := uc.tableRepo.List(domain.TableFilter{RestaurantID: &restaurantID})
	if err != nil {
		return nil, "", errors.Wrap(err, "failed to list tables")
	}

	if len(tables) == 0 {
		return nil, "", errors.New("NO_TABLES", "no tables found for this restaurant")
	}

	// Create a ZIP buffer
	var buf bytes.Buffer
	zipWriter := zip.NewWriter(&buf)

	// Generate QR code for each table and add to ZIP
	for _, table := range tables {
		png, err := uc.qrGenerator.GenerateTableQRCode(table.ID.String(), restaurant.Slug, table.TableNumber, size)
		if err != nil {
			uc.log.Warn("failed to generate QR code for table",
				zap.String("tableId", table.ID.String()),
				zap.Int("tableNumber", table.TableNumber),
				zap.Error(err),
			)
			continue
		}

		filename := qrcode.GenerateFilename(table.TableNumber)
		writer, err := zipWriter.Create(filename)
		if err != nil {
			uc.log.Warn("failed to create zip entry",
				zap.String("filename", filename),
				zap.Error(err),
			)
			continue
		}

		if _, err := writer.Write(png); err != nil {
			uc.log.Warn("failed to write QR code to zip",
				zap.String("filename", filename),
				zap.Error(err),
			)
			continue
		}
	}

	if err := zipWriter.Close(); err != nil {
		return nil, "", errors.Wrap(err, "failed to close ZIP archive")
	}

	zipFilename := fmt.Sprintf("%s-qr-codes.zip", restaurant.Slug)
	return buf.Bytes(), zipFilename, nil
}
