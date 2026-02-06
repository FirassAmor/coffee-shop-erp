package domain

import (
	"testing"

	"github.com/google/uuid"
)

func TestIngredient_Validate(t *testing.T) {
	validRestaurantID := uuid.New()

	tests := []struct {
		name        string
		ingredient  Ingredient
		wantErr     bool
		errContains string
	}{
		{
			name: "valid ingredient",
			ingredient: Ingredient{
				RestaurantID:         validRestaurantID,
				Name:                 "Espresso Beans",
				Category:             CategoryCoffee,
				PurchaseUnit:         UnitBag,
				PortionsPerUnit:      100,
				CurrentPortions:      50,
				MinimumAlertPortions: 20,
			},
			wantErr: false,
		},
		{
			name: "missing restaurant ID",
			ingredient: Ingredient{
				Name:            "Espresso Beans",
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 100,
			},
			wantErr:     true,
			errContains: "restaurant_id",
		},
		{
			name: "missing name",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 100,
			},
			wantErr:     true,
			errContains: "name",
		},
		{
			name: "name too long",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            string(make([]byte, 201)),
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 100,
			},
			wantErr:     true,
			errContains: "name too long",
		},
		{
			name: "invalid category",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            "Test",
				Category:        "INVALID",
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 100,
			},
			wantErr:     true,
			errContains: "category",
		},
		{
			name: "invalid purchase unit",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            "Test",
				Category:        CategoryCoffee,
				PurchaseUnit:    "InvalidUnit",
				PortionsPerUnit: 100,
			},
			wantErr:     true,
			errContains: "purchase unit",
		},
		{
			name: "zero portions per unit",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            "Test",
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 0,
			},
			wantErr:     true,
			errContains: "portions_per_unit",
		},
		{
			name: "negative portions per unit",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            "Test",
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: -1,
			},
			wantErr:     true,
			errContains: "portions_per_unit",
		},
		{
			name: "negative current portions",
			ingredient: Ingredient{
				RestaurantID:    validRestaurantID,
				Name:            "Test",
				Category:        CategoryCoffee,
				PurchaseUnit:    UnitBag,
				PortionsPerUnit: 100,
				CurrentPortions: -1,
			},
			wantErr:     true,
			errContains: "current_portions",
		},
		{
			name: "negative minimum alert",
			ingredient: Ingredient{
				RestaurantID:         validRestaurantID,
				Name:                 "Test",
				Category:             CategoryCoffee,
				PurchaseUnit:         UnitBag,
				PortionsPerUnit:      100,
				MinimumAlertPortions: -1,
			},
			wantErr:     true,
			errContains: "minimum_alert",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.ingredient.Validate()
			if (err != nil) != tt.wantErr {
				t.Errorf("Validate() error = %v, wantErr %v", err, tt.wantErr)
			}
			if tt.wantErr && err != nil && tt.errContains != "" {
				if !containsString(err.Error(), tt.errContains) {
					t.Errorf("Validate() error = %v, should contain %q", err, tt.errContains)
				}
			}
		})
	}
}

func TestIngredient_GetUnits(t *testing.T) {
	tests := []struct {
		name            string
		portionsPerUnit int
		currentPortions int
		want            int
	}{
		{
			name:            "exact units",
			portionsPerUnit: 10,
			currentPortions: 30,
			want:            3,
		},
		{
			name:            "with remainder",
			portionsPerUnit: 10,
			currentPortions: 35,
			want:            3,
		},
		{
			name:            "less than one unit",
			portionsPerUnit: 10,
			currentPortions: 5,
			want:            0,
		},
		{
			name:            "zero portions",
			portionsPerUnit: 10,
			currentPortions: 0,
			want:            0,
		},
		{
			name:            "zero portions per unit (edge case)",
			portionsPerUnit: 0,
			currentPortions: 50,
			want:            0,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{
				PortionsPerUnit: tt.portionsPerUnit,
				CurrentPortions: tt.currentPortions,
			}
			if got := i.GetUnits(); got != tt.want {
				t.Errorf("GetUnits() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIngredient_GetRemainingPortions(t *testing.T) {
	tests := []struct {
		name            string
		portionsPerUnit int
		currentPortions int
		want            int
	}{
		{
			name:            "exact units",
			portionsPerUnit: 10,
			currentPortions: 30,
			want:            0,
		},
		{
			name:            "with remainder",
			portionsPerUnit: 10,
			currentPortions: 35,
			want:            5,
		},
		{
			name:            "less than one unit",
			portionsPerUnit: 10,
			currentPortions: 5,
			want:            5,
		},
		{
			name:            "zero portions per unit",
			portionsPerUnit: 0,
			currentPortions: 50,
			want:            50,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{
				PortionsPerUnit: tt.portionsPerUnit,
				CurrentPortions: tt.currentPortions,
			}
			if got := i.GetRemainingPortions(); got != tt.want {
				t.Errorf("GetRemainingPortions() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIngredient_IsLowStock(t *testing.T) {
	tests := []struct {
		name                 string
		currentPortions      int
		minimumAlertPortions int
		want                 bool
	}{
		{
			name:                 "below minimum",
			currentPortions:      15,
			minimumAlertPortions: 20,
			want:                 true,
		},
		{
			name:                 "at minimum",
			currentPortions:      20,
			minimumAlertPortions: 20,
			want:                 true,
		},
		{
			name:                 "above minimum",
			currentPortions:      30,
			minimumAlertPortions: 20,
			want:                 false,
		},
		{
			name:                 "out of stock (not low stock)",
			currentPortions:      0,
			minimumAlertPortions: 20,
			want:                 false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{
				CurrentPortions:      tt.currentPortions,
				MinimumAlertPortions: tt.minimumAlertPortions,
			}
			if got := i.IsLowStock(); got != tt.want {
				t.Errorf("IsLowStock() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIngredient_IsOutOfStock(t *testing.T) {
	tests := []struct {
		name            string
		currentPortions int
		want            bool
	}{
		{
			name:            "out of stock",
			currentPortions: 0,
			want:            true,
		},
		{
			name:            "has stock",
			currentPortions: 1,
			want:            false,
		},
		{
			name:            "plenty of stock",
			currentPortions: 100,
			want:            false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{CurrentPortions: tt.currentPortions}
			if got := i.IsOutOfStock(); got != tt.want {
				t.Errorf("IsOutOfStock() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIngredient_CanDeduct(t *testing.T) {
	tests := []struct {
		name            string
		currentPortions int
		deductAmount    int
		want            bool
	}{
		{
			name:            "can deduct",
			currentPortions: 50,
			deductAmount:    30,
			want:            true,
		},
		{
			name:            "exact match",
			currentPortions: 50,
			deductAmount:    50,
			want:            true,
		},
		{
			name:            "insufficient stock",
			currentPortions: 50,
			deductAmount:    60,
			want:            false,
		},
		{
			name:            "zero stock",
			currentPortions: 0,
			deductAmount:    1,
			want:            false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{CurrentPortions: tt.currentPortions}
			if got := i.CanDeduct(tt.deductAmount); got != tt.want {
				t.Errorf("CanDeduct() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIngredient_Deduct(t *testing.T) {
	tests := []struct {
		name            string
		currentPortions int
		deductAmount    int
		wantErr         bool
		wantPortions    int
	}{
		{
			name:            "successful deduct",
			currentPortions: 50,
			deductAmount:    30,
			wantErr:         false,
			wantPortions:    20,
		},
		{
			name:            "deduct all",
			currentPortions: 50,
			deductAmount:    50,
			wantErr:         false,
			wantPortions:    0,
		},
		{
			name:            "insufficient stock",
			currentPortions: 50,
			deductAmount:    60,
			wantErr:         true,
			wantPortions:    50,
		},
		{
			name:            "zero deduction",
			currentPortions: 50,
			deductAmount:    0,
			wantErr:         true,
			wantPortions:    50,
		},
		{
			name:            "negative deduction",
			currentPortions: 50,
			deductAmount:    -10,
			wantErr:         true,
			wantPortions:    50,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{CurrentPortions: tt.currentPortions}
			err := i.Deduct(tt.deductAmount)
			if (err != nil) != tt.wantErr {
				t.Errorf("Deduct() error = %v, wantErr %v", err, tt.wantErr)
			}
			if i.CurrentPortions != tt.wantPortions {
				t.Errorf("Deduct() CurrentPortions = %v, want %v", i.CurrentPortions, tt.wantPortions)
			}
		})
	}
}

func TestIngredient_Add(t *testing.T) {
	tests := []struct {
		name            string
		currentPortions int
		addAmount       int
		wantErr         bool
		wantPortions    int
	}{
		{
			name:            "successful add",
			currentPortions: 50,
			addAmount:       30,
			wantErr:         false,
			wantPortions:    80,
		},
		{
			name:            "add to zero",
			currentPortions: 0,
			addAmount:       50,
			wantErr:         false,
			wantPortions:    50,
		},
		{
			name:            "zero add",
			currentPortions: 50,
			addAmount:       0,
			wantErr:         true,
			wantPortions:    50,
		},
		{
			name:            "negative add",
			currentPortions: 50,
			addAmount:       -10,
			wantErr:         true,
			wantPortions:    50,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{CurrentPortions: tt.currentPortions}
			err := i.Add(tt.addAmount)
			if (err != nil) != tt.wantErr {
				t.Errorf("Add() error = %v, wantErr %v", err, tt.wantErr)
			}
			if i.CurrentPortions != tt.wantPortions {
				t.Errorf("Add() CurrentPortions = %v, want %v", i.CurrentPortions, tt.wantPortions)
			}
		})
	}
}

func TestIngredient_AddUnits(t *testing.T) {
	tests := []struct {
		name            string
		portionsPerUnit int
		currentPortions int
		addUnits        int
		wantErr         bool
		wantPortions    int
	}{
		{
			name:            "add one unit",
			portionsPerUnit: 10,
			currentPortions: 50,
			addUnits:        1,
			wantErr:         false,
			wantPortions:    60,
		},
		{
			name:            "add multiple units",
			portionsPerUnit: 10,
			currentPortions: 50,
			addUnits:        3,
			wantErr:         false,
			wantPortions:    80,
		},
		{
			name:            "zero units",
			portionsPerUnit: 10,
			currentPortions: 50,
			addUnits:        0,
			wantErr:         true,
			wantPortions:    50,
		},
		{
			name:            "negative units",
			portionsPerUnit: 10,
			currentPortions: 50,
			addUnits:        -1,
			wantErr:         true,
			wantPortions:    50,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			i := &Ingredient{
				PortionsPerUnit: tt.portionsPerUnit,
				CurrentPortions: tt.currentPortions,
			}
			err := i.AddUnits(tt.addUnits)
			if (err != nil) != tt.wantErr {
				t.Errorf("AddUnits() error = %v, wantErr %v", err, tt.wantErr)
			}
			if i.CurrentPortions != tt.wantPortions {
				t.Errorf("AddUnits() CurrentPortions = %v, want %v", i.CurrentPortions, tt.wantPortions)
			}
		})
	}
}

func TestIngredientCategory_IsValid(t *testing.T) {
	tests := []struct {
		name     string
		category IngredientCategory
		want     bool
	}{
		{"COFFEE", CategoryCoffee, true},
		{"MILK", CategoryMilk, true},
		{"SYRUP", CategorySyrup, true},
		{"PASTRY", CategoryPastry, true},
		{"PRODUCE", CategoryProduce, true},
		{"CONDIMENT", CategoryCondiment, true},
		{"OTHER", CategoryOther, true},
		{"invalid", IngredientCategory("INVALID"), false},
		{"empty", IngredientCategory(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.category.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestPurchaseUnit_IsValid(t *testing.T) {
	tests := []struct {
		name string
		unit PurchaseUnit
		want bool
	}{
		{"Bag", UnitBag, true},
		{"Bottle", UnitBottle, true},
		{"Box", UnitBox, true},
		{"Gallon", UnitGallon, true},
		{"Kilogram", UnitKilogram, true},
		{"Liter", UnitLiter, true},
		{"Case", UnitCase, true},
		{"Piece", UnitPiece, true},
		{"invalid", PurchaseUnit("Invalid"), false},
		{"empty", PurchaseUnit(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.unit.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

// Helper function
func containsString(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > 0 && containsSubstring(s, substr))
}

func containsSubstring(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}
