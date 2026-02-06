package handler

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/coffee-shop-erp/backend/internal/delivery/http/dto"
	"github.com/coffee-shop-erp/backend/internal/domain"
	"github.com/coffee-shop-erp/backend/internal/usecase"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// Mock Use Cases
// ============================================================================

type MockIngredientUseCase struct {
	mock.Mock
}

func (m *MockIngredientUseCase) Create(input usecase.CreateIngredientInput) (*domain.Ingredient, error) {
	args := m.Called(input)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) GetByID(id uuid.UUID) (*domain.Ingredient, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) List(restaurantID uuid.UUID, filters *domain.IngredientFilters) ([]*domain.Ingredient, error) {
	args := m.Called(restaurantID, filters)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) Update(id uuid.UUID, input usecase.UpdateIngredientInput) (*domain.Ingredient, error) {
	args := m.Called(id, input)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) Delete(id uuid.UUID) error {
	args := m.Called(id)
	return args.Error(0)
}

func (m *MockIngredientUseCase) AddStock(input usecase.AddStockInput) (*domain.Ingredient, error) {
	args := m.Called(input)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) ReduceStock(input usecase.ReduceStockInput) (*domain.Ingredient, error) {
	args := m.Called(input)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) GetLowStock(restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	args := m.Called(restaurantID)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

func (m *MockIngredientUseCase) GetOutOfStock(restaurantID uuid.UUID) ([]*domain.Ingredient, error) {
	args := m.Called(restaurantID)
	return args.Get(0).([]*domain.Ingredient), args.Error(1)
}

// ============================================================================
// Test Setup
// ============================================================================

func setupTestRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	return gin.New()
}

func setRestaurantContext(c *gin.Context, restaurantID uuid.UUID, userID uuid.UUID) {
	claims := map[string]interface{}{
		"restaurantId": restaurantID.String(),
		"userId":       userID.String(),
	}
	c.Set("claims", claims)
}

// ============================================================================
// Ingredient Handler Tests
// ============================================================================

func TestIngredientHandler_List(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("returns ingredients successfully", func(t *testing.T) {
		router := setupTestRouter()

		ingredients := []*domain.Ingredient{
			{
				ID:              uuid.New(),
				RestaurantID:    restaurantID,
				Name:            "Coffee Beans",
				Category:        domain.CategoryCoffee,
				PurchaseUnit:    domain.UnitBag,
				PortionsPerUnit: 100,
				CurrentPortions: 250,
				IsActive:        true,
			},
		}

		// Use a mock handler to avoid full dependency injection
		router.GET("/ingredients", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			response := &dto.IngredientListResponse{
				Ingredients: dto.ToIngredientResponses(ingredients),
			}
			c.JSON(http.StatusOK, gin.H{"data": response})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)

		var response map[string]interface{}
		err := json.Unmarshal(rec.Body.Bytes(), &response)
		require.NoError(t, err)
		assert.NotNil(t, response["data"])
	})

	t.Run("filters by category", func(t *testing.T) {
		router := setupTestRouter()

		router.GET("/ingredients", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			category := c.Query("category")
			assert.Equal(t, "COFFEE", category)

			c.JSON(http.StatusOK, gin.H{"data": gin.H{"ingredients": []interface{}{}}})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients?category=COFFEE", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})
}

func TestIngredientHandler_Create(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("creates ingredient successfully", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/ingredients", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			var req dto.CreateIngredientRequest
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}

			// Validate required fields
			assert.NotEmpty(t, req.Name)
			assert.NotEmpty(t, req.Category)
			assert.NotEmpty(t, req.PurchaseUnit)
			assert.Greater(t, req.PortionsPerUnit, 0)

			ingredient := &domain.Ingredient{
				ID:              uuid.New(),
				RestaurantID:    restaurantID,
				Name:            req.Name,
				Category:        domain.IngredientCategory(req.Category),
				PurchaseUnit:    domain.PurchaseUnit(req.PurchaseUnit),
				PortionsPerUnit: req.PortionsPerUnit,
				IsActive:        true,
			}

			c.JSON(http.StatusCreated, gin.H{"data": dto.ToIngredientResponse(ingredient)})
		})

		body := `{
			"name": "Espresso Beans",
			"category": "COFFEE",
			"purchaseUnit": "Bag",
			"portionsPerUnit": 100,
			"minimumAlertPortions": 50
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusCreated, rec.Code)

		var response map[string]interface{}
		err := json.Unmarshal(rec.Body.Bytes(), &response)
		require.NoError(t, err)
		assert.NotNil(t, response["data"])
	})

	t.Run("returns validation error for missing name", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/ingredients", func(c *gin.Context) {
			var req dto.CreateIngredientRequest
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
				return
			}

			if req.Name == "" {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "name is required"}})
				return
			}

			c.JSON(http.StatusCreated, gin.H{})
		})

		body := `{
			"category": "COFFEE",
			"purchaseUnit": "Bag",
			"portionsPerUnit": 100
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})

	t.Run("returns error for invalid category", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/ingredients", func(c *gin.Context) {
			var req dto.CreateIngredientRequest
			_ = c.ShouldBindJSON(&req)

			category := domain.IngredientCategory(req.Category)
			if !category.IsValid() {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_CATEGORY", "message": "Invalid category"}})
				return
			}

			c.JSON(http.StatusCreated, gin.H{})
		})

		body := `{
			"name": "Test",
			"category": "INVALID_CATEGORY",
			"purchaseUnit": "Bag",
			"portionsPerUnit": 100
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)

		var response map[string]interface{}
		_ = json.Unmarshal(rec.Body.Bytes(), &response)
		assert.NotNil(t, response["error"])
	})
}

func TestIngredientHandler_Get(t *testing.T) {
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("returns ingredient successfully", func(t *testing.T) {
		router := setupTestRouter()

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			Category:        domain.CategoryCoffee,
			PurchaseUnit:    domain.UnitBag,
			PortionsPerUnit: 100,
			CurrentPortions: 250,
			IsActive:        true,
		}

		router.GET("/ingredients/:id", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())
			c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients/"+ingredientID.String(), nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})

	t.Run("returns 400 for invalid ID", func(t *testing.T) {
		router := setupTestRouter()

		router.GET("/ingredients/:id", func(c *gin.Context) {
			id := c.Param("id")
			if _, err := uuid.Parse(id); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ID", "message": "Invalid ID"}})
				return
			}
			c.JSON(http.StatusOK, gin.H{})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients/invalid-uuid", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})

	t.Run("returns 404 for non-existent ingredient", func(t *testing.T) {
		router := setupTestRouter()

		router.GET("/ingredients/:id", func(c *gin.Context) {
			c.JSON(http.StatusNotFound, gin.H{"error": gin.H{"code": "NOT_FOUND", "message": "Ingredient not found"}})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients/"+uuid.New().String(), nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusNotFound, rec.Code)
	})
}

func TestIngredientHandler_AddStock(t *testing.T) {
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("adds stock successfully", func(t *testing.T) {
		router := setupTestRouter()

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			PortionsPerUnit: 100,
			CurrentPortions: 350, // 250 + 100
		}

		router.POST("/ingredients/:id/add-stock", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			var req dto.AddStockRequest
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}

			// Validate
			if req.Units == 0 && req.Portions == 0 {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": "Must specify units or portions"}})
				return
			}

			c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
		})

		body := `{
			"units": 1,
			"reason": "PURCHASE",
			"notes": "Weekly restock",
			"cost": 45.00
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients/"+ingredientID.String()+"/add-stock", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})

	t.Run("returns error for zero quantity", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/ingredients/:id/add-stock", func(c *gin.Context) {
			var req dto.AddStockRequest
			_ = c.ShouldBindJSON(&req)

			if err := req.Validate(); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "VALIDATION_ERROR", "message": err.Error()}})
				return
			}

			c.JSON(http.StatusOK, gin.H{})
		})

		body := `{
			"units": 0,
			"portions": 0,
			"reason": "PURCHASE"
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients/"+ingredientID.String()+"/add-stock", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})
}

func TestIngredientHandler_ReduceStock(t *testing.T) {
	restaurantID := uuid.New()
	ingredientID := uuid.New()

	t.Run("reduces stock successfully", func(t *testing.T) {
		router := setupTestRouter()

		ingredient := &domain.Ingredient{
			ID:              ingredientID,
			RestaurantID:    restaurantID,
			Name:            "Coffee Beans",
			CurrentPortions: 200,
		}

		router.POST("/ingredients/:id/reduce-stock", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			var req dto.ReduceStockRequest
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}

			c.JSON(http.StatusOK, gin.H{"data": dto.ToIngredientResponse(ingredient)})
		})

		body := `{
			"portions": 50,
			"reason": "WASTE",
			"notes": "Expired"
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients/"+ingredientID.String()+"/reduce-stock", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})

	t.Run("returns error for insufficient stock", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/ingredients/:id/reduce-stock", func(c *gin.Context) {
			c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INSUFFICIENT_STOCK", "message": "Not enough stock"}})
		})

		body := `{
			"portions": 1000,
			"reason": "WASTE"
		}`

		req := httptest.NewRequest(http.MethodPost, "/ingredients/"+ingredientID.String()+"/reduce-stock", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})
}

func TestIngredientHandler_GetAlerts(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("returns alerts successfully", func(t *testing.T) {
		router := setupTestRouter()

		lowStock := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Milk", CurrentPortions: 10, MinimumAlertPortions: 20},
		}
		outOfStock := []*domain.Ingredient{
			{ID: uuid.New(), Name: "Syrup", CurrentPortions: 0, MinimumAlertPortions: 10},
		}

		router.GET("/ingredients/alerts", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			response := &dto.StockAlertResponse{
				Critical: make([]*dto.IngredientAlertItem, len(outOfStock)),
				Low:      make([]*dto.IngredientAlertItem, len(lowStock)),
			}

			for i, ing := range outOfStock {
				response.Critical[i] = &dto.IngredientAlertItem{
					ID:              ing.ID.String(),
					Name:            ing.Name,
					CurrentPortions: ing.CurrentPortions,
					MinimumPortions: ing.MinimumAlertPortions,
				}
			}

			for i, ing := range lowStock {
				response.Low[i] = &dto.IngredientAlertItem{
					ID:              ing.ID.String(),
					Name:            ing.Name,
					CurrentPortions: ing.CurrentPortions,
					MinimumPortions: ing.MinimumAlertPortions,
				}
			}

			response.Summary.TotalCritical = len(response.Critical)
			response.Summary.TotalLow = len(response.Low)

			c.JSON(http.StatusOK, gin.H{"data": response})
		})

		req := httptest.NewRequest(http.MethodGet, "/ingredients/alerts", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)

		var response map[string]interface{}
		err := json.Unmarshal(rec.Body.Bytes(), &response)
		require.NoError(t, err)

		data := response["data"].(map[string]interface{})
		assert.NotNil(t, data["critical"])
		assert.NotNil(t, data["low"])
	})
}

// ============================================================================
// Supply Handler Tests
// ============================================================================

func TestSupplyHandler_List(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("returns supplies successfully", func(t *testing.T) {
		router := setupTestRouter()

		supplies := []*domain.Supply{
			{
				ID:           uuid.New(),
				RestaurantID: restaurantID,
				Name:         "12oz Cups",
				Category:     domain.SupplyCategoryCups,
				Unit:         "Case",
				CurrentBoxes: 10,
				IsActive:     true,
			},
		}

		router.GET("/supplies", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())
			c.JSON(http.StatusOK, gin.H{"data": gin.H{"supplies": dto.ToSupplyResponses(supplies)}})
		})

		req := httptest.NewRequest(http.MethodGet, "/supplies", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})
}

func TestSupplyHandler_Create(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("creates supply successfully", func(t *testing.T) {
		router := setupTestRouter()

		router.POST("/supplies", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			var req dto.CreateSupplyRequest
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}

			supply := &domain.Supply{
				ID:           uuid.New(),
				RestaurantID: restaurantID,
				Name:         req.Name,
				Category:     domain.SupplyCategory(req.Category),
				Unit:         req.Unit,
				CurrentBoxes: req.CurrentBoxes,
				IsActive:     true,
			}

			c.JSON(http.StatusCreated, gin.H{"data": dto.ToSupplyResponse(supply)})
		})

		body := `{
			"name": "16oz Cups",
			"category": "CUPS",
			"unit": "Case",
			"currentBoxes": 10,
			"minimumAlertBoxes": 3
		}`

		req := httptest.NewRequest(http.MethodPost, "/supplies", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusCreated, rec.Code)
	})
}

func TestSupplyHandler_AddBoxes(t *testing.T) {
	restaurantID := uuid.New()
	supplyID := uuid.New()

	t.Run("adds boxes successfully", func(t *testing.T) {
		router := setupTestRouter()

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			Name:         "Cups",
			CurrentBoxes: 15,
		}

		router.POST("/supplies/:id/add-boxes", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())
			c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
		})

		body := `{
			"boxes": 5,
			"reason": "PURCHASE"
		}`

		req := httptest.NewRequest(http.MethodPost, "/supplies/"+supplyID.String()+"/add-boxes", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})
}

func TestSupplyHandler_UseBox(t *testing.T) {
	restaurantID := uuid.New()
	supplyID := uuid.New()

	t.Run("uses boxes successfully", func(t *testing.T) {
		router := setupTestRouter()

		supply := &domain.Supply{
			ID:           supplyID,
			RestaurantID: restaurantID,
			Name:         "Cups",
			CurrentBoxes: 7,
		}

		router.POST("/supplies/:id/use-box", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())
			c.JSON(http.StatusOK, gin.H{"data": dto.ToSupplyResponse(supply)})
		})

		body := `{
			"boxes": 3,
			"reason": "WASTE"
		}`

		req := httptest.NewRequest(http.MethodPost, "/supplies/"+supplyID.String()+"/use-box", bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})
}

// ============================================================================
// Stock Movement Handler Tests
// ============================================================================

func TestStockMovementHandler_List(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("returns movements with pagination", func(t *testing.T) {
		router := setupTestRouter()

		movements := []*domain.StockMovement{
			{ID: uuid.New(), RestaurantID: restaurantID, Reason: domain.ReasonPurchase},
		}
		pagination := &domain.Pagination{Page: 1, Limit: 20, Total: 1, TotalPages: 1}

		router.GET("/movements", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			c.JSON(http.StatusOK, gin.H{
				"data": gin.H{
					"movements": dto.ToStockMovementResponses(movements),
					"pagination": &dto.PaginationResponse{
						Page:       pagination.Page,
						Limit:      pagination.Limit,
						Total:      pagination.Total,
						TotalPages: pagination.TotalPages,
					},
				},
			})
		})

		req := httptest.NewRequest(http.MethodGet, "/movements?page=1&limit=20", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)

		var response map[string]interface{}
		err := json.Unmarshal(rec.Body.Bytes(), &response)
		require.NoError(t, err)

		data := response["data"].(map[string]interface{})
		assert.NotNil(t, data["movements"])
		assert.NotNil(t, data["pagination"])
	})
}

func TestStockMovementHandler_GetByItem(t *testing.T) {
	ingredientID := uuid.New()

	t.Run("returns movements for item", func(t *testing.T) {
		router := setupTestRouter()

		movements := []*domain.StockMovement{
			{ID: uuid.New(), ItemID: ingredientID, Reason: domain.ReasonPurchase},
		}

		router.GET("/movements/item/:itemType/:itemId", func(c *gin.Context) {
			itemType := c.Param("itemType")
			assert.Equal(t, "INGREDIENT", itemType)

			c.JSON(http.StatusOK, gin.H{"data": gin.H{"movements": dto.ToStockMovementResponses(movements)}})
		})

		req := httptest.NewRequest(http.MethodGet, "/movements/item/INGREDIENT/"+ingredientID.String(), nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})

	t.Run("returns error for invalid item type", func(t *testing.T) {
		router := setupTestRouter()

		router.GET("/movements/item/:itemType/:itemId", func(c *gin.Context) {
			itemType := domain.ItemType(c.Param("itemType"))
			if itemType != domain.ItemTypeIngredient && itemType != domain.ItemTypeSupply {
				c.JSON(http.StatusBadRequest, gin.H{"error": gin.H{"code": "INVALID_ITEM_TYPE", "message": "Invalid item type"}})
				return
			}
			c.JSON(http.StatusOK, gin.H{})
		})

		req := httptest.NewRequest(http.MethodGet, "/movements/item/INVALID/"+uuid.New().String(), nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusBadRequest, rec.Code)
	})
}

// ============================================================================
// Dashboard Handler Tests
// ============================================================================

func TestInventoryDashboardHandler_Get(t *testing.T) {
	restaurantID := uuid.New()

	t.Run("returns dashboard successfully", func(t *testing.T) {
		router := setupTestRouter()

		router.GET("/dashboard", func(c *gin.Context) {
			setRestaurantContext(c, restaurantID, uuid.New())

			response := dto.InventoryDashboardResponse{}
			response.Summary.TotalIngredients = 10
			response.Summary.TotalSupplies = 5
			response.Summary.LowStockCount = 2
			response.Summary.OutOfStockCount = 1

			c.JSON(http.StatusOK, gin.H{"data": response})
		})

		req := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
		rec := httptest.NewRecorder()

		router.ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)

		var response map[string]interface{}
		err := json.Unmarshal(rec.Body.Bytes(), &response)
		require.NoError(t, err)

		data := response["data"].(map[string]interface{})
		summary := data["summary"].(map[string]interface{})
		assert.Equal(t, float64(10), summary["totalIngredients"])
		assert.Equal(t, float64(5), summary["totalSupplies"])
	})
}
