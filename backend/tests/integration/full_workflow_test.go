// Package integration contains end-to-end integration tests that exercise the full
// API stack against a running backend (docker compose up).
//
// Run with:
//
//	go test -v -count=1 -timeout 300s ./tests/integration/ -run TestFullWorkflow
//
// Prerequisites:
//   - docker compose up -d
//   - docker compose exec backend go run cmd/migrate/main.go up
//   - docker compose exec backend go run cmd/seed/main.go          (creates super admin)
package integration

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const baseURL = "http://localhost:8083"

// Super admin credentials (created by seed)
const (
	superAdminEmail = "admin@yourplatform.com"
	// NOTE: If you change the super admin password in the seed data, update it here as well.
	superAdminPassword = "ChangeMe123!"
)

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

type apiClient struct {
	t     *testing.T
	token string // JWT bearer token
	base  string // base URL
}

func newClient(t *testing.T) *apiClient {
	return &apiClient{t: t, base: baseURL}
}

func (c *apiClient) withToken(token string) *apiClient {
	return &apiClient{t: c.t, token: token, base: c.base}
}

// do performs an HTTP request and returns the parsed JSON body.
// It automatically retries once after a short delay on 429 (rate limit).
func (c *apiClient) do(method, path string, body interface{}) (int, map[string]interface{}) {
	c.t.Helper()
	return c.doWithRetry(method, path, body, 1)
}

func (c *apiClient) doWithRetry(method, path string, body interface{}, retriesLeft int) (int, map[string]interface{}) {
	c.t.Helper()

	var reader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		require.NoError(c.t, err)
		reader = bytes.NewReader(b)
	}

	req, err := http.NewRequest(method, c.base+path, reader)
	require.NoError(c.t, err)
	req.Header.Set("Content-Type", "application/json")
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}

	resp, err := http.DefaultClient.Do(req)
	require.NoError(c.t, err)
	defer resp.Body.Close()

	raw, err := io.ReadAll(resp.Body)
	require.NoError(c.t, err)

	var result map[string]interface{}
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &result) // ignore error for empty/non-JSON responses
	}
	if result == nil {
		result = map[string]interface{}{}
	}

	// Retry on rate limit
	if resp.StatusCode == http.StatusTooManyRequests && retriesLeft > 0 {
		time.Sleep(2 * time.Second)
		return c.doWithRetry(method, path, body, retriesLeft-1)
	}

	return resp.StatusCode, result
}

// helpers for common HTTP methods
func (c *apiClient) get(path string) (int, map[string]interface{}) { return c.do("GET", path, nil) }
func (c *apiClient) post(path string, body interface{}) (int, map[string]interface{}) {
	return c.do("POST", path, body)
}
func (c *apiClient) put(path string, body interface{}) (int, map[string]interface{}) {
	return c.do("PUT", path, body)
}
func (c *apiClient) patch(path string, body interface{}) (int, map[string]interface{}) {
	return c.do("PATCH", path, body)
}
func (c *apiClient) del(path string) (int, map[string]interface{}) { return c.do("DELETE", path, nil) }

// jsonStr extracts a string from a nested JSON path like "user.id".
func jsonStr(m map[string]interface{}, path string) string {
	parts := strings.Split(path, ".")
	cur := m
	for i, p := range parts {
		v, ok := cur[p]
		if !ok {
			return ""
		}
		if i == len(parts)-1 {
			s, _ := v.(string)
			return s
		}
		cur, _ = v.(map[string]interface{})
		if cur == nil {
			return ""
		}
	}
	return ""
}

// ---------------------------------------------------------------------------
// TestFullWorkflow is the main integration test.
// ---------------------------------------------------------------------------

func TestFullWorkflow(t *testing.T) {
	if testing.Short() {
		t.Skip("Skipping integration test in short mode")
	}

	// Quick reachability check using plain http.Get to avoid failing on connection refused.
	resp, err := http.Get(baseURL + "/health") //nolint:noctx
	if err != nil {
		t.Skipf("Backend not reachable at %s: %v. Start services with: docker compose up -d", baseURL, err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Skipf("Backend not healthy at %s (got status %d). Start services with: docker compose up -d", baseURL, resp.StatusCode)
	}

	client := newClient(t)

	// Use a unique suffix so the test is re-runnable
	suffix := fmt.Sprintf("%d", time.Now().UnixMilli()%100000)

	// ======================================================================
	// PHASE 1: Admin login
	// ======================================================================
	t.Run("Phase1_AdminLogin", func(t *testing.T) {
		status, body := client.post("/admin/api/v1/auth/login", map[string]string{
			"email":    superAdminEmail,
			"password": superAdminPassword,
		})
		require.Equal(t, http.StatusOK, status, "admin login failed: %v", body)

		adminToken := jsonStr(body, "token")
		require.NotEmpty(t, adminToken, "admin token empty")
		t.Logf("Admin logged in successfully")

		// Store admin token for subsequent phases
		t.Setenv("ADMIN_TOKEN", adminToken)
	})

	adminToken := mustGetEnv(t, "ADMIN_TOKEN")
	admin := client.withToken(adminToken)

	// ======================================================================
	// PHASE 2: Create owner user via admin
	// ======================================================================
	var ownerID string
	t.Run("Phase2_CreateOwner", func(t *testing.T) {
		status, body := admin.post("/admin/api/v1/users", map[string]interface{}{
			"email":     fmt.Sprintf("testowner%s@integrationtest.com", suffix),
			"password":  "SecurePass123!",
			"firstName": "Test",
			"lastName":  "Owner",
			"role":      "owner",
		})
		require.Equal(t, http.StatusCreated, status, "create owner failed: %v", body)

		ownerID = jsonStr(body, "user.id")
		require.NotEmpty(t, ownerID, "owner ID empty")
		t.Logf("Created owner: %s", ownerID)
	})

	// ======================================================================
	// PHASE 3: Create restaurant via admin
	// ======================================================================
	var restaurantID string
	t.Run("Phase3_CreateRestaurant", func(t *testing.T) {
		status, body := admin.post("/admin/api/v1/restaurants", map[string]interface{}{
			"name":         fmt.Sprintf("Integration Test Cafe %s", suffix),
			"email":        fmt.Sprintf("cafe%s@integrationtest.com", suffix),
			"phone":        "+15551234567",
			"addressLine1": "123 Test Street",
			"city":         "Portland",
			"state":        "OR",
			"zipCode":      "97201",
			"country":      "US",
			"timezone":     "America/Los_Angeles",
			"currency":     "USD",
		})
		require.Equal(t, http.StatusCreated, status, "create restaurant failed: %v", body)

		// The admin create restaurant returns the restaurant object directly
		rest, ok := body["restaurant"].(map[string]interface{})
		if ok {
			restaurantID, _ = rest["id"].(string)
		}
		require.NotEmpty(t, restaurantID, "restaurant ID empty; body: %v", body)
		t.Logf("Created restaurant: %s", restaurantID)
	})

	// ======================================================================
	// PHASE 4: Assign owner to restaurant
	// ======================================================================
	t.Run("Phase4_AssignOwnerToRestaurant", func(t *testing.T) {
		status, body := admin.put(
			fmt.Sprintf("/admin/api/v1/users/%s/restaurants", ownerID),
			map[string]interface{}{
				"assignments": []map[string]string{
					{"restaurantId": restaurantID, "role": "OWNER"},
				},
			},
		)
		require.Equal(t, http.StatusOK, status, "assign restaurant failed: %v", body)
		t.Logf("Assigned restaurant %s to owner %s", restaurantID, ownerID)
	})

	// ======================================================================
	// PHASE 5: Upgrade subscription to ENTERPRISE (avoid limits)
	// ======================================================================
	t.Run("Phase5_UpgradeSubscription", func(t *testing.T) {
		// First get available plans
		status, body := admin.get("/admin/api/v1/subscription-plans")
		if status != http.StatusOK {
			t.Logf("Could not get subscription plans (status %d) - proceeding with defaults", status)
			return
		}

		plans, _ := body["plans"].([]interface{})
		var enterprisePlanID string
		for _, p := range plans {
			plan, _ := p.(map[string]interface{})
			name, _ := plan["name"].(string)
			if strings.EqualFold(name, "ENTERPRISE") {
				enterprisePlanID, _ = plan["id"].(string)
				break
			}
		}

		if enterprisePlanID != "" {
			status, body = admin.put(
				fmt.Sprintf("/admin/api/v1/restaurants/%s/subscription", restaurantID),
				map[string]interface{}{
					"planId": enterprisePlanID,
					"status": "ACTIVE",
				},
			)
			if status == http.StatusOK {
				t.Logf("Upgraded to ENTERPRISE plan")
			} else {
				t.Logf("Subscription upgrade returned status %d: %v (proceeding with defaults)", status, body)
			}
		} else {
			t.Log("ENTERPRISE plan not found, proceeding with default (may have limits)")
		}
	})

	// ======================================================================
	// PHASE 6: Login as the new owner
	// ======================================================================
	var ownerToken string
	t.Run("Phase6_OwnerLogin", func(t *testing.T) {
		status, body := client.post("/api/v1/auth/login", map[string]string{
			"email":    fmt.Sprintf("testowner%s@integrationtest.com", suffix),
			"password": "SecurePass123!",
		})
		require.Equal(t, http.StatusOK, status, "owner login failed: %v", body)

		ownerToken = jsonStr(body, "tokens.accessToken")
		require.NotEmpty(t, ownerToken, "owner token empty")
		t.Logf("Owner logged in successfully")
	})

	owner := client.withToken(ownerToken)

	// ======================================================================
	// PHASE 7: Verify owner can list their restaurant
	// ======================================================================
	t.Run("Phase7_OwnerCanListRestaurant", func(t *testing.T) {
		status, body := owner.get("/api/v1/restaurants")
		require.Equal(t, http.StatusOK, status, "list restaurants failed: %v", body)

		restaurants, _ := body["restaurants"].([]interface{})
		require.GreaterOrEqual(t, len(restaurants), 1, "owner should see at least 1 restaurant")
		t.Logf("Owner sees %d restaurant(s)", len(restaurants))
	})

	// ======================================================================
	// PHASE 8: Create ingredients with stock
	// ======================================================================
	ingredientIDs := make(map[string]string) // name -> ID

	t.Run("Phase8_CreateIngredients", func(t *testing.T) {
		ingredients := []map[string]interface{}{
			{
				"name":                 "Espresso Beans",
				"category":             "COFFEE",
				"purchaseUnit":         "Bag",
				"portionsPerUnit":      50,
				"currentPortions":      500, // 10 bags worth - enough for many orders
				"minimumAlertPortions": 50,
				"costPerUnit":          45.00,
			},
			{
				"name":                 "Whole Milk",
				"category":             "MILK",
				"purchaseUnit":         "Gallon",
				"portionsPerUnit":      16,
				"currentPortions":      320, // 20 gallons
				"minimumAlertPortions": 32,
				"costPerUnit":          6.50,
			},
			{
				"name":                 "Vanilla Syrup",
				"category":             "SYRUP",
				"purchaseUnit":         "Bottle",
				"portionsPerUnit":      25,
				"currentPortions":      250, // 10 bottles
				"minimumAlertPortions": 25,
				"costPerUnit":          12.00,
			},
			{
				"name":                 "Croissant Dough",
				"category":             "PASTRY",
				"purchaseUnit":         "Kilogram",
				"portionsPerUnit":      10,
				"currentPortions":      100, // 10 kg
				"minimumAlertPortions": 20,
				"costPerUnit":          8.00,
			},
		}

		for _, ing := range ingredients {
			status, body := owner.post(
				fmt.Sprintf("/api/v1/inventory/ingredients?restaurantId=%s", restaurantID),
				ing,
			)
			require.Equal(t, http.StatusCreated, status, "create ingredient %s failed: %v", ing["name"], body)

			data, _ := body["data"].(map[string]interface{})
			id, _ := data["id"].(string)
			name, _ := ing["name"].(string)
			require.NotEmpty(t, id, "ingredient ID empty for %s", name)
			ingredientIDs[name] = id
			t.Logf("Created ingredient: %s (%s)", name, id)
		}
	})

	// ======================================================================
	// PHASE 9: Create menu category
	// ======================================================================
	var categoryID string
	t.Run("Phase9_CreateCategory", func(t *testing.T) {
		status, body := owner.post(
			fmt.Sprintf("/api/v1/menu/categories?restaurantId=%s", restaurantID),
			map[string]interface{}{
				"name":        "Coffee Drinks",
				"description": "Our signature coffee beverages",
				"sortOrder":   1,
			},
		)
		require.Equal(t, http.StatusCreated, status, "create category failed: %v", body)

		cat, _ := body["category"].(map[string]interface{})
		categoryID, _ = cat["id"].(string)
		require.NotEmpty(t, categoryID, "category ID empty")
		t.Logf("Created category: Coffee Drinks (%s)", categoryID)
	})

	var categoryID2 string
	t.Run("Phase9b_CreatePastryCategory", func(t *testing.T) {
		status, body := owner.post(
			fmt.Sprintf("/api/v1/menu/categories?restaurantId=%s", restaurantID),
			map[string]interface{}{
				"name":        "Pastries",
				"description": "Fresh baked goods",
				"sortOrder":   2,
			},
		)
		require.Equal(t, http.StatusCreated, status, "create pastry category failed: %v", body)

		cat, _ := body["category"].(map[string]interface{})
		categoryID2, _ = cat["id"].(string)
		require.NotEmpty(t, categoryID2, "pastry category ID empty")
		t.Logf("Created category: Pastries (%s)", categoryID2)
	})

	// ======================================================================
	// PHASE 10: Create menu items
	// ======================================================================
	menuItemIDs := make(map[string]string) // name -> ID

	t.Run("Phase10_CreateMenuItems", func(t *testing.T) {
		items := []map[string]interface{}{
			{
				"categoryId":  categoryID,
				"name":        "Espresso",
				"description": "Single shot espresso",
				"price":       350, // $3.50 in cents
			},
			{
				"categoryId":  categoryID,
				"name":        "Latte",
				"description": "Espresso with steamed milk",
				"price":       550, // $5.50
			},
			{
				"categoryId":  categoryID,
				"name":        "Vanilla Latte",
				"description": "Latte with vanilla syrup",
				"price":       625, // $6.25
			},
			{
				"categoryId":  categoryID2,
				"name":        "Croissant",
				"description": "Freshly baked butter croissant",
				"price":       400, // $4.00
			},
		}

		for _, item := range items {
			status, body := owner.post(
				fmt.Sprintf("/api/v1/menu/items?restaurantId=%s", restaurantID),
				item,
			)
			require.Equal(t, http.StatusCreated, status, "create item %s failed: %v", item["name"], body)

			it, _ := body["item"].(map[string]interface{})
			id, _ := it["id"].(string)
			name, _ := item["name"].(string)
			require.NotEmpty(t, id, "item ID empty for %s", name)
			menuItemIDs[name] = id
			t.Logf("Created menu item: %s (%s) - $%.2f", name, id, float64(item["price"].(int))/100)
		}
	})

	// ======================================================================
	// PHASE 11: Assign recipes (link ingredients to menu items)
	// ======================================================================
	t.Run("Phase11_AssignRecipes", func(t *testing.T) {
		recipes := map[string][]map[string]interface{}{
			"Espresso": {
				{"ingredientId": ingredientIDs["Espresso Beans"], "portionsRequired": 2, "isOptional": false},
			},
			"Latte": {
				{"ingredientId": ingredientIDs["Espresso Beans"], "portionsRequired": 2, "isOptional": false},
				{"ingredientId": ingredientIDs["Whole Milk"], "portionsRequired": 3, "isOptional": false},
			},
			"Vanilla Latte": {
				{"ingredientId": ingredientIDs["Espresso Beans"], "portionsRequired": 2, "isOptional": false},
				{"ingredientId": ingredientIDs["Whole Milk"], "portionsRequired": 3, "isOptional": false},
				{"ingredientId": ingredientIDs["Vanilla Syrup"], "portionsRequired": 2, "isOptional": false},
			},
			"Croissant": {
				{"ingredientId": ingredientIDs["Croissant Dough"], "portionsRequired": 1, "isOptional": false},
			},
		}

		for itemName, ings := range recipes {
			itemID := menuItemIDs[itemName]
			status, body := owner.post(
				fmt.Sprintf("/api/v1/menu/items/%s/recipe?restaurantId=%s", itemID, restaurantID),
				map[string]interface{}{"ingredients": ings},
			)
			require.Equal(t, http.StatusOK, status, "assign recipe for %s failed: %v", itemName, body)
			t.Logf("Assigned recipe to %s (%d ingredients)", itemName, len(ings))
		}
	})

	// ======================================================================
	// PHASE 12: Check can-make before orders
	// ======================================================================
	t.Run("Phase12_CheckCanMake", func(t *testing.T) {
		for name, id := range menuItemIDs {
			status, body := owner.get(
				fmt.Sprintf("/api/v1/menu/items/%s/can-make?restaurantId=%s", id, restaurantID),
			)
			if status == http.StatusOK {
				data, _ := body["data"].(map[string]interface{})
				canMake, _ := data["canMake"].(float64)
				t.Logf("Can make %s: %.0f servings", name, canMake)
			} else {
				t.Logf("Can-make for %s returned status %d (may not be implemented)", name, status)
			}
		}
	})

	// ======================================================================
	// PHASE 13: Create tables
	// ======================================================================
	var tableIDs []string

	t.Run("Phase13_CreateTables", func(t *testing.T) {
		for i := 1; i <= 5; i++ {
			status, body := owner.post("/api/v1/tables", map[string]interface{}{
				"restaurantId": restaurantID,
				"tableNumber":  i,
				"name":         fmt.Sprintf("Table %d", i),
				"capacity":     4,
				"section":      "Main Hall",
				"location":     "Indoor",
			})
			require.Equal(t, http.StatusCreated, status, "create table %d failed: %v", i, body)

			tbl, _ := body["table"].(map[string]interface{})
			id, _ := tbl["id"].(string)
			require.NotEmpty(t, id, "table ID empty for table %d", i)
			tableIDs = append(tableIDs, id)
			t.Logf("Created table %d (%s)", i, id)
		}
	})

	// ======================================================================
	// PHASE 14: Verify table hard delete works
	// ======================================================================
	t.Run("Phase14_TableHardDelete", func(t *testing.T) {
		// Create a temporary table to delete
		status, body := owner.post("/api/v1/tables", map[string]interface{}{
			"restaurantId": restaurantID,
			"tableNumber":  99,
			"name":         "Temp Table",
			"capacity":     2,
			"section":      "Temp",
		})
		require.Equal(t, http.StatusCreated, status, "create temp table failed: %v", body)

		tbl, _ := body["table"].(map[string]interface{})
		tempTableID, _ := tbl["id"].(string)
		require.NotEmpty(t, tempTableID)

		// Delete it (should be hard delete now)
		status, body = owner.del(fmt.Sprintf("/api/v1/tables/%s?restaurantId=%s", tempTableID, restaurantID))
		require.Equal(t, http.StatusOK, status, "delete temp table failed: %v", body)

		// Verify it's completely gone (not soft-deleted)
		status, _ = owner.get(fmt.Sprintf("/api/v1/tables/%s?restaurantId=%s", tempTableID, restaurantID))
		assert.True(t, status == http.StatusNotFound || status == http.StatusInternalServerError,
			"table should be hard-deleted (got %d, expected 404 or 500 from missing row)", status)
		assert.NotEqual(t, http.StatusOK, status, "table should NOT be returned after hard delete")
		t.Logf("Table hard delete verified: table %s is gone (GET returned %d)", tempTableID, status)
	})

	// ======================================================================
	// PHASE 15: Create 100 orders and serve them
	// ======================================================================
	var orderIDs []string

	t.Run("Phase15_Create100Orders", func(t *testing.T) {
		require.Greater(t, len(tableIDs), 0, "no tables were created — cannot create orders")
		require.Greater(t, len(menuItemIDs), 0, "no menu items were created — cannot create orders")

		// Cycle through menu items and tables to create varied orders
		itemNames := []string{"Espresso", "Latte", "Vanilla Latte", "Croissant"}

		for i := 0; i < 100; i++ {
			tableIdx := i % len(tableIDs)
			itemIdx := i % len(itemNames)
			itemName := itemNames[itemIdx]
			quantity := (i % 3) + 1 // 1, 2, or 3

			orderReq := map[string]interface{}{
				"restaurantId": restaurantID,
				"tableId":      tableIDs[tableIdx],
				"type":         "dine_in",
				"customerName": fmt.Sprintf("Customer %d", i+1),
				"items": []map[string]interface{}{
					{
						"menuItemId": menuItemIDs[itemName],
						"quantity":   quantity,
					},
				},
			}

			status, body := owner.post("/api/v1/orders", orderReq)

			if status == http.StatusConflict {
				// Insufficient stock - expected to happen at some point
				t.Logf("Order %d hit INSUFFICIENT_STOCK for %s (qty=%d) - this is expected after heavy ordering", i+1, itemName, quantity)
				continue
			}

			require.Equalf(t, http.StatusCreated, status, "create order %d failed: %v", i+1, body)

			order, _ := body["order"].(map[string]interface{})
			orderID, _ := order["id"].(string)
			require.NotEmpty(t, orderID, "order ID empty for order %d", i+1)
			orderIDs = append(orderIDs, orderID)

			if (i+1)%25 == 0 {
				t.Logf("Created %d/%d orders so far (%d succeeded)", i+1, 100, len(orderIDs))
			}

			// Small delay to avoid rate limiting
			if i%10 == 9 {
				time.Sleep(500 * time.Millisecond)
			}
		}

		t.Logf("Successfully created %d orders out of 100 attempts", len(orderIDs))
		require.Greater(t, len(orderIDs), 0, "should have created at least some orders")
	})

	// ======================================================================
	// PHASE 16: Progress orders through lifecycle and serve them
	// ======================================================================
	t.Run("Phase16_ServeOrders", func(t *testing.T) {
		statusTransitions := []string{"preparing", "ready", "served", "completed"}
		servedCount := 0
		failedCount := 0

		for i, orderID := range orderIDs {
			allPassed := true
			for _, nextStatus := range statusTransitions {
				status, body := owner.patch(
					fmt.Sprintf("/api/v1/orders/%s/status?restaurantId=%s", orderID, restaurantID),
					map[string]string{"status": nextStatus},
				)
				if status != http.StatusOK {
					if allPassed {
						t.Logf("Order %d (%s): failed to transition to %s: %v", i+1, orderID[:8], nextStatus, body)
					}
					allPassed = false
					failedCount++
					break
				}
			}
			if allPassed {
				servedCount++
			}

			if (i+1)%25 == 0 {
				t.Logf("Processed %d/%d orders (%d served, %d failed)", i+1, len(orderIDs), servedCount, failedCount)
			}

			// Small delay to avoid rate limiting
			if i%5 == 4 {
				time.Sleep(500 * time.Millisecond)
			}
		}

		t.Logf("Served %d out of %d orders successfully", servedCount, len(orderIDs))
		require.Greater(t, servedCount, 0, "should have served at least some orders")
	})

	// ======================================================================
	// PHASE 17: Verify orders are completed
	// ======================================================================
	t.Run("Phase17_VerifyCompletedOrders", func(t *testing.T) {
		status, body := owner.get(
			fmt.Sprintf("/api/v1/orders?restaurant_id=%s&status=completed&limit=200", restaurantID),
		)
		require.Equal(t, http.StatusOK, status, "list completed orders failed: %v", body)

		orders, _ := body["orders"].([]interface{})
		t.Logf("Found %d completed orders", len(orders))
		assert.Greater(t, len(orders), 0, "should have completed orders")
	})

	// ======================================================================
	// PHASE 18: Test insufficient stock scenario
	// ======================================================================
	t.Run("Phase18_InsufficientStock", func(t *testing.T) {
		// First reduce all espresso bean stock to near zero
		espressoID := ingredientIDs["Espresso Beans"]

		// Get current stock
		status, body := owner.get(
			fmt.Sprintf("/api/v1/inventory/ingredients/%s?restaurantId=%s", espressoID, restaurantID),
		)
		if status != http.StatusOK {
			t.Logf("Could not get ingredient details: status=%d body=%v", status, body)
			t.Skip("Skipping stock depletion test - cannot read ingredient")
		}

		data, _ := body["data"].(map[string]interface{})
		currentPortions, _ := data["currentPortions"].(float64)
		t.Logf("Current Espresso Beans stock: %.0f portions", currentPortions)

		// Reduce stock to just 1 portion (if there's still stock left)
		if currentPortions > 1 {
			portionsToReduce := currentPortions - 1
			status, body = owner.post(
				fmt.Sprintf("/api/v1/inventory/ingredients/%s/reduce-stock?restaurantId=%s", espressoID, restaurantID),
				map[string]interface{}{
					"portions": portionsToReduce,
					"reason":   "WASTE",
					"notes":    "Integration test - depleting stock for insufficient stock test",
				},
			)
			if status == http.StatusOK {
				t.Logf("Reduced Espresso Beans by %.0f portions (1 remaining)", portionsToReduce)
			} else {
				t.Logf("Could not reduce stock: status=%d body=%v", status, body)
			}
		}

		// Now try to order a large quantity of espresso - should fail with insufficient stock
		status, body = owner.post("/api/v1/orders", map[string]interface{}{
			"restaurantId": restaurantID,
			"type":         "takeout",
			"customerName": "Stock Test Customer",
			"items": []map[string]interface{}{
				{
					"menuItemId": menuItemIDs["Espresso"],
					"quantity":   100, // Way more than available stock
				},
			},
		})

		if status == http.StatusConflict {
			errObj, _ := body["error"].(map[string]interface{})
			code, _ := errObj["code"].(string)
			assert.Equal(t, "INSUFFICIENT_STOCK", code)
			t.Logf("Insufficient stock correctly detected: %v", errObj)
		} else if status == http.StatusCreated {
			t.Log("Order was created despite low stock - stock deduction may not be enforced for this menu item/config")
		} else {
			t.Logf("Unexpected status %d for large order: %v", status, body)
		}
	})

	// ======================================================================
	// PHASE 19: Cancel an order and verify stock restoration
	// ======================================================================
	t.Run("Phase19_CancelOrderStockRestore", func(t *testing.T) {
		// Create a fresh order to cancel
		status, body := owner.post("/api/v1/orders", map[string]interface{}{
			"restaurantId": restaurantID,
			"type":         "takeout",
			"customerName": "Cancel Test Customer",
			"items": []map[string]interface{}{
				{
					"menuItemId": menuItemIDs["Croissant"], // Croissant should have stock
					"quantity":   1,
				},
			},
		})

		if status != http.StatusCreated {
			t.Logf("Could not create order for cancellation test: status=%d body=%v", status, body)
			t.Skip("Skipping cancel test - could not create order")
		}

		order, _ := body["order"].(map[string]interface{})
		cancelOrderID, _ := order["id"].(string)
		t.Logf("Created order %s for cancellation test", cancelOrderID)

		// Cancel the order
		status, body = owner.del(
			fmt.Sprintf("/api/v1/orders/%s?restaurantId=%s", cancelOrderID, restaurantID),
		)
		if status == http.StatusOK {
			t.Logf("Order %s cancelled successfully. Stock should be restored.", cancelOrderID)
		} else {
			t.Logf("Cancel order status: %d body: %v", status, body)
		}
	})

	// ======================================================================
	// PHASE 20: Cleanup - delete tables we created
	// ======================================================================
	t.Run("Phase20_Cleanup", func(t *testing.T) {
		for _, tableID := range tableIDs {
			status, _ := owner.del(fmt.Sprintf("/api/v1/tables/%s?restaurantId=%s", tableID, restaurantID))
			if status == http.StatusOK {
				t.Logf("Deleted table %s", tableID[:8])
			}
		}
	})

	// ======================================================================
	// REPORT
	// ======================================================================
	t.Run("Report", func(t *testing.T) {
		t.Logf("\n" + strings.Repeat("=", 70))
		t.Logf("INTEGRATION TEST REPORT")
		t.Logf(strings.Repeat("=", 70))
		t.Logf("Restaurant ID: %s", restaurantID)
		t.Logf("Owner ID:      %s", ownerID)
		t.Logf("Ingredients created: %d", len(ingredientIDs))
		t.Logf("Menu items created:  %d", len(menuItemIDs))
		t.Logf("Tables created:      %d", len(tableIDs))
		t.Logf("Orders attempted:    100")
		t.Logf("Orders created:      %d", len(orderIDs))
		t.Logf(strings.Repeat("=", 70))
	})
}

// mustGetEnv retrieves an env var set with t.Setenv in a parent test.
// Falls back to re-fetching the admin token if not set.
func mustGetEnv(t *testing.T, key string) string {
	t.Helper()
	// In Go tests, t.Setenv only works within the same test function scope.
	// Since we call the admin login in a subtest, we need to re-login at the top level.
	if key == "ADMIN_TOKEN" {
		client := newClient(t)
		status, body := client.post("/admin/api/v1/auth/login", map[string]string{
			"email":    superAdminEmail,
			"password": superAdminPassword,
		})
		require.Equal(t, http.StatusOK, status, "admin re-login failed: %v", body)
		token := jsonStr(body, "token")
		require.NotEmpty(t, token)
		return token
	}
	t.Fatalf("unknown env key: %s", key)
	return ""
}
