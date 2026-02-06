package domain

import (
	"testing"

	"github.com/google/uuid"
)

func TestMenuItemIngredient_Validate(t *testing.T) {
	validMenuItemID := uuid.New()
	validIngredientID := uuid.New()

	tests := []struct {
		name    string
		mii     MenuItemIngredient
		wantErr error
	}{
		{
			name: "valid menu item ingredient",
			mii: MenuItemIngredient{
				MenuItemID:       validMenuItemID,
				IngredientID:     validIngredientID,
				PortionsRequired: 2,
				IsOptional:       false,
			},
			wantErr: nil,
		},
		{
			name: "valid optional ingredient",
			mii: MenuItemIngredient{
				MenuItemID:       validMenuItemID,
				IngredientID:     validIngredientID,
				PortionsRequired: 1,
				IsOptional:       true,
			},
			wantErr: nil,
		},
		{
			name: "missing menu item ID",
			mii: MenuItemIngredient{
				IngredientID:     validIngredientID,
				PortionsRequired: 2,
			},
			wantErr: ErrInvalidMenuItemID,
		},
		{
			name: "missing ingredient ID",
			mii: MenuItemIngredient{
				MenuItemID:       validMenuItemID,
				PortionsRequired: 2,
			},
			wantErr: ErrInvalidIngredientID,
		},
		{
			name: "zero portions required",
			mii: MenuItemIngredient{
				MenuItemID:       validMenuItemID,
				IngredientID:     validIngredientID,
				PortionsRequired: 0,
			},
			wantErr: ErrInvalidPortionsRequired,
		},
		{
			name: "negative portions required",
			mii: MenuItemIngredient{
				MenuItemID:       validMenuItemID,
				IngredientID:     validIngredientID,
				PortionsRequired: -1,
			},
			wantErr: ErrInvalidPortionsRequired,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.mii.Validate()
			if err != tt.wantErr {
				t.Errorf("Validate() error = %v, wantErr %v", err, tt.wantErr)
			}
		})
	}
}

func TestOptionIngredient_Validate(t *testing.T) {
	validOptionID := uuid.New()
	validIngredientID := uuid.New()

	tests := []struct {
		name    string
		oi      OptionIngredient
		wantErr error
	}{
		{
			name: "valid positive adjustment",
			oi: OptionIngredient{
				OptionID:           validOptionID,
				IngredientID:       validIngredientID,
				PortionsAdjustment: 1,
			},
			wantErr: nil,
		},
		{
			name: "valid negative adjustment",
			oi: OptionIngredient{
				OptionID:           validOptionID,
				IngredientID:       validIngredientID,
				PortionsAdjustment: -1,
			},
			wantErr: nil,
		},
		{
			name: "missing option ID",
			oi: OptionIngredient{
				IngredientID:       validIngredientID,
				PortionsAdjustment: 1,
			},
			wantErr: ErrInvalidOptionID,
		},
		{
			name: "missing ingredient ID",
			oi: OptionIngredient{
				OptionID:           validOptionID,
				PortionsAdjustment: 1,
			},
			wantErr: ErrInvalidIngredientID,
		},
		{
			name: "zero adjustment",
			oi: OptionIngredient{
				OptionID:           validOptionID,
				IngredientID:       validIngredientID,
				PortionsAdjustment: 0,
			},
			wantErr: ErrInvalidPortionsAdjustment,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.oi.Validate()
			if err != tt.wantErr {
				t.Errorf("Validate() error = %v, wantErr %v", err, tt.wantErr)
			}
		})
	}
}

func TestUnavailabilityReason_IsValid(t *testing.T) {
	tests := []struct {
		name   string
		reason UnavailabilityReason
		want   bool
	}{
		{"out of stock", UnavailableOutOfStock, true},
		{"manual", UnavailableManual, true},
		{"scheduled", UnavailableScheduled, true},
		{"empty string", UnavailabilityReason(""), false},
		{"invalid reason", UnavailabilityReason("INVALID"), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.reason.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestUnavailabilityReason_String(t *testing.T) {
	tests := []struct {
		reason UnavailabilityReason
		want   string
	}{
		{UnavailableOutOfStock, "OUT_OF_STOCK"},
		{UnavailableManual, "MANUAL"},
		{UnavailableScheduled, "SCHEDULED"},
	}

	for _, tt := range tests {
		t.Run(tt.want, func(t *testing.T) {
			if got := tt.reason.String(); got != tt.want {
				t.Errorf("String() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestCanMakeResult(t *testing.T) {
	menuItemID := uuid.New()
	ingredientID := uuid.New()

	t.Run("can make with limiting factor", func(t *testing.T) {
		result := &CanMakeResult{
			MenuItemID:   menuItemID,
			MenuItemName: "Latte",
			CanMake:      10,
			LimitingFactor: &LimitingFactor{
				IngredientID:   ingredientID,
				IngredientName: "Milk",
				Available:      100,
				RequiredPer:    10,
			},
			RequiredPortions: map[uuid.UUID]int{
				ingredientID: 10,
			},
		}

		if result.CanMake != 10 {
			t.Errorf("Expected CanMake = 10, got %d", result.CanMake)
		}
		if result.LimitingFactor.IngredientName != "Milk" {
			t.Errorf("Expected limiting factor = Milk, got %s", result.LimitingFactor.IngredientName)
		}
		if result.IsUnlimited {
			t.Error("Expected IsUnlimited = false")
		}
	})

	t.Run("unlimited can make (no recipe)", func(t *testing.T) {
		result := &CanMakeResult{
			MenuItemID:  menuItemID,
			CanMake:     999999,
			IsUnlimited: true,
		}

		if !result.IsUnlimited {
			t.Error("Expected IsUnlimited = true")
		}
	})
}

func TestStockCheckResult(t *testing.T) {
	ingredientID := uuid.New()

	t.Run("can fulfill order", func(t *testing.T) {
		result := &StockCheckResult{
			CanFulfill:              true,
			InsufficientIngredients: nil,
			TotalPortionsNeeded: map[uuid.UUID]int{
				ingredientID: 50,
			},
		}

		if !result.CanFulfill {
			t.Error("Expected CanFulfill = true")
		}
		if len(result.InsufficientIngredients) != 0 {
			t.Error("Expected no insufficient ingredients")
		}
	})

	t.Run("cannot fulfill order", func(t *testing.T) {
		result := &StockCheckResult{
			CanFulfill: false,
			InsufficientIngredients: []*InsufficientIngredient{
				{
					IngredientID:   ingredientID,
					IngredientName: "Coffee Beans",
					Required:       100,
					Available:      30,
					Shortage:       70,
				},
			},
		}

		if result.CanFulfill {
			t.Error("Expected CanFulfill = false")
		}
		if len(result.InsufficientIngredients) != 1 {
			t.Errorf("Expected 1 insufficient ingredient, got %d", len(result.InsufficientIngredients))
		}
		if result.InsufficientIngredients[0].Shortage != 70 {
			t.Errorf("Expected shortage = 70, got %d", result.InsufficientIngredients[0].Shortage)
		}
	})
}

func TestOrderItemCheck(t *testing.T) {
	menuItemID := uuid.New()
	optionID1 := uuid.New()
	optionID2 := uuid.New()

	item := &OrderItemCheck{
		MenuItemID: menuItemID,
		Quantity:   3,
		OptionIDs:  []uuid.UUID{optionID1, optionID2},
	}

	if item.MenuItemID != menuItemID {
		t.Errorf("Expected MenuItemID = %s, got %s", menuItemID, item.MenuItemID)
	}
	if item.Quantity != 3 {
		t.Errorf("Expected Quantity = 3, got %d", item.Quantity)
	}
	if len(item.OptionIDs) != 2 {
		t.Errorf("Expected 2 options, got %d", len(item.OptionIDs))
	}
}

func TestBulkCanMakeResult(t *testing.T) {
	menuItemID1 := uuid.New()
	menuItemID2 := uuid.New()
	menuItemID3 := uuid.New()

	result := &BulkCanMakeResult{
		Results: map[uuid.UUID]*CanMakeResult{
			menuItemID1: {MenuItemID: menuItemID1, CanMake: 100},
			menuItemID2: {MenuItemID: menuItemID2, CanMake: 0},
			menuItemID3: {MenuItemID: menuItemID3, CanMake: 5},
		},
		OutOfStockCount: 1,
		LowStockCount:   1,
	}

	if len(result.Results) != 3 {
		t.Errorf("Expected 3 results, got %d", len(result.Results))
	}
	if result.OutOfStockCount != 1 {
		t.Errorf("Expected OutOfStockCount = 1, got %d", result.OutOfStockCount)
	}
	if result.LowStockCount != 1 {
		t.Errorf("Expected LowStockCount = 1, got %d", result.LowStockCount)
	}
}

func TestRecipe(t *testing.T) {
	menuItemID := uuid.New()
	ingredientID1 := uuid.New()
	ingredientID2 := uuid.New()

	recipe := &Recipe{
		MenuItemID:   menuItemID,
		MenuItemName: "Cappuccino",
		Ingredients: []*RecipeIngredient{
			{
				Ingredient: &Ingredient{
					ID:              ingredientID1,
					Name:            "Espresso",
					CurrentPortions: 200,
				},
				PortionsRequired: 2,
				IsOptional:       false,
			},
			{
				Ingredient: &Ingredient{
					ID:              ingredientID2,
					Name:            "Milk",
					CurrentPortions: 500,
				},
				PortionsRequired: 10,
				IsOptional:       false,
			},
		},
	}

	if recipe.MenuItemID != menuItemID {
		t.Errorf("Expected MenuItemID = %s, got %s", menuItemID, recipe.MenuItemID)
	}
	if len(recipe.Ingredients) != 2 {
		t.Errorf("Expected 2 ingredients, got %d", len(recipe.Ingredients))
	}
	if recipe.Ingredients[0].PortionsRequired != 2 {
		t.Errorf("Expected first ingredient portions = 2, got %d", recipe.Ingredients[0].PortionsRequired)
	}
}
