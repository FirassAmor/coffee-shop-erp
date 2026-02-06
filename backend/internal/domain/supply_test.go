package domain

import (
	"testing"

	"github.com/google/uuid"
)

func TestSupply_Validate(t *testing.T) {
	validRestaurantID := uuid.New()

	tests := []struct {
		name        string
		supply      Supply
		wantErr     bool
		errContains string
	}{
		{
			name: "valid supply",
			supply: Supply{
				RestaurantID:      validRestaurantID,
				Name:              "12oz Cups",
				Category:          SupplyCategoryCups,
				Unit:              "Case",
				CurrentBoxes:      10,
				MinimumAlertBoxes: 3,
			},
			wantErr: false,
		},
		{
			name: "valid supply with items per unit",
			supply: Supply{
				RestaurantID:      validRestaurantID,
				Name:              "12oz Cups",
				Category:          SupplyCategoryCups,
				Unit:              "Case",
				ItemsPerUnit:      intPtr(500),
				CurrentBoxes:      10,
				MinimumAlertBoxes: 3,
			},
			wantErr: false,
		},
		{
			name: "missing restaurant ID",
			supply: Supply{
				Name:     "12oz Cups",
				Category: SupplyCategoryCups,
				Unit:     "Case",
			},
			wantErr:     true,
			errContains: "restaurant_id",
		},
		{
			name: "missing name",
			supply: Supply{
				RestaurantID: validRestaurantID,
				Category:     SupplyCategoryCups,
				Unit:         "Case",
			},
			wantErr:     true,
			errContains: "name",
		},
		{
			name: "name too long",
			supply: Supply{
				RestaurantID: validRestaurantID,
				Name:         string(make([]byte, 201)),
				Category:     SupplyCategoryCups,
				Unit:         "Case",
			},
			wantErr:     true,
			errContains: "name too long",
		},
		{
			name: "invalid category",
			supply: Supply{
				RestaurantID: validRestaurantID,
				Name:         "Test",
				Category:     "INVALID",
				Unit:         "Case",
			},
			wantErr:     true,
			errContains: "category",
		},
		{
			name: "missing unit",
			supply: Supply{
				RestaurantID: validRestaurantID,
				Name:         "Test",
				Category:     SupplyCategoryCups,
			},
			wantErr:     true,
			errContains: "unit",
		},
		{
			name: "negative current boxes",
			supply: Supply{
				RestaurantID: validRestaurantID,
				Name:         "Test",
				Category:     SupplyCategoryCups,
				Unit:         "Case",
				CurrentBoxes: -1,
			},
			wantErr:     true,
			errContains: "current_boxes",
		},
		{
			name: "negative minimum alert",
			supply: Supply{
				RestaurantID:      validRestaurantID,
				Name:              "Test",
				Category:          SupplyCategoryCups,
				Unit:              "Case",
				MinimumAlertBoxes: -1,
			},
			wantErr:     true,
			errContains: "minimum_alert",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.supply.Validate()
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

func TestSupply_IsLowStock(t *testing.T) {
	tests := []struct {
		name              string
		currentBoxes      int
		minimumAlertBoxes int
		want              bool
	}{
		{
			name:              "below minimum",
			currentBoxes:      2,
			minimumAlertBoxes: 5,
			want:              true,
		},
		{
			name:              "at minimum",
			currentBoxes:      5,
			minimumAlertBoxes: 5,
			want:              true,
		},
		{
			name:              "above minimum",
			currentBoxes:      10,
			minimumAlertBoxes: 5,
			want:              false,
		},
		{
			name:              "out of stock (not low stock)",
			currentBoxes:      0,
			minimumAlertBoxes: 5,
			want:              false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{
				CurrentBoxes:      tt.currentBoxes,
				MinimumAlertBoxes: tt.minimumAlertBoxes,
			}
			if got := s.IsLowStock(); got != tt.want {
				t.Errorf("IsLowStock() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSupply_IsOutOfStock(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		want         bool
	}{
		{
			name:         "out of stock",
			currentBoxes: 0,
			want:         true,
		},
		{
			name:         "has stock",
			currentBoxes: 1,
			want:         false,
		},
		{
			name:         "plenty of stock",
			currentBoxes: 100,
			want:         false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			if got := s.IsOutOfStock(); got != tt.want {
				t.Errorf("IsOutOfStock() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSupply_CanDeduct(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		deductAmount int
		want         bool
	}{
		{
			name:         "can deduct",
			currentBoxes: 10,
			deductAmount: 5,
			want:         true,
		},
		{
			name:         "exact match",
			currentBoxes: 10,
			deductAmount: 10,
			want:         true,
		},
		{
			name:         "insufficient stock",
			currentBoxes: 5,
			deductAmount: 10,
			want:         false,
		},
		{
			name:         "zero stock",
			currentBoxes: 0,
			deductAmount: 1,
			want:         false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			if got := s.CanDeduct(tt.deductAmount); got != tt.want {
				t.Errorf("CanDeduct() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSupply_Deduct(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		deductAmount int
		wantErr      bool
		wantBoxes    int
	}{
		{
			name:         "successful deduct",
			currentBoxes: 10,
			deductAmount: 3,
			wantErr:      false,
			wantBoxes:    7,
		},
		{
			name:         "deduct all",
			currentBoxes: 10,
			deductAmount: 10,
			wantErr:      false,
			wantBoxes:    0,
		},
		{
			name:         "insufficient stock",
			currentBoxes: 5,
			deductAmount: 10,
			wantErr:      true,
			wantBoxes:    5,
		},
		{
			name:         "zero deduction",
			currentBoxes: 10,
			deductAmount: 0,
			wantErr:      true,
			wantBoxes:    10,
		},
		{
			name:         "negative deduction",
			currentBoxes: 10,
			deductAmount: -1,
			wantErr:      true,
			wantBoxes:    10,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			err := s.Deduct(tt.deductAmount)
			if (err != nil) != tt.wantErr {
				t.Errorf("Deduct() error = %v, wantErr %v", err, tt.wantErr)
			}
			if s.CurrentBoxes != tt.wantBoxes {
				t.Errorf("Deduct() CurrentBoxes = %v, want %v", s.CurrentBoxes, tt.wantBoxes)
			}
		})
	}
}

func TestSupply_Add(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		addAmount    int
		wantErr      bool
		wantBoxes    int
	}{
		{
			name:         "successful add",
			currentBoxes: 10,
			addAmount:    5,
			wantErr:      false,
			wantBoxes:    15,
		},
		{
			name:         "add to zero",
			currentBoxes: 0,
			addAmount:    10,
			wantErr:      false,
			wantBoxes:    10,
		},
		{
			name:         "zero add",
			currentBoxes: 10,
			addAmount:    0,
			wantErr:      true,
			wantBoxes:    10,
		},
		{
			name:         "negative add",
			currentBoxes: 10,
			addAmount:    -5,
			wantErr:      true,
			wantBoxes:    10,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			err := s.Add(tt.addAmount)
			if (err != nil) != tt.wantErr {
				t.Errorf("Add() error = %v, wantErr %v", err, tt.wantErr)
			}
			if s.CurrentBoxes != tt.wantBoxes {
				t.Errorf("Add() CurrentBoxes = %v, want %v", s.CurrentBoxes, tt.wantBoxes)
			}
		})
	}
}

func TestSupply_UseBox(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		wantErr      bool
		wantBoxes    int
	}{
		{
			name:         "use one box",
			currentBoxes: 10,
			wantErr:      false,
			wantBoxes:    9,
		},
		{
			name:         "use last box",
			currentBoxes: 1,
			wantErr:      false,
			wantBoxes:    0,
		},
		{
			name:         "no boxes to use",
			currentBoxes: 0,
			wantErr:      true,
			wantBoxes:    0,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			err := s.UseBox()
			if (err != nil) != tt.wantErr {
				t.Errorf("UseBox() error = %v, wantErr %v", err, tt.wantErr)
			}
			if s.CurrentBoxes != tt.wantBoxes {
				t.Errorf("UseBox() CurrentBoxes = %v, want %v", s.CurrentBoxes, tt.wantBoxes)
			}
		})
	}
}

func TestSupply_AddBoxes(t *testing.T) {
	tests := []struct {
		name         string
		currentBoxes int
		addQuantity  int
		wantErr      bool
		wantBoxes    int
	}{
		{
			name:         "add boxes",
			currentBoxes: 5,
			addQuantity:  3,
			wantErr:      false,
			wantBoxes:    8,
		},
		{
			name:         "zero quantity",
			currentBoxes: 5,
			addQuantity:  0,
			wantErr:      true,
			wantBoxes:    5,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &Supply{CurrentBoxes: tt.currentBoxes}
			err := s.AddBoxes(tt.addQuantity)
			if (err != nil) != tt.wantErr {
				t.Errorf("AddBoxes() error = %v, wantErr %v", err, tt.wantErr)
			}
			if s.CurrentBoxes != tt.wantBoxes {
				t.Errorf("AddBoxes() CurrentBoxes = %v, want %v", s.CurrentBoxes, tt.wantBoxes)
			}
		})
	}
}

func TestSupplyCategory_IsValid(t *testing.T) {
	tests := []struct {
		name     string
		category SupplyCategory
		want     bool
	}{
		{"CUPS", SupplyCategoryCups, true},
		{"LIDS", SupplyCategoryLids, true},
		{"NAPKINS", SupplyCategoryNapkins, true},
		{"STRAWS", SupplyCategoryStraws, true},
		{"BAGS", SupplyCategoryBags, true},
		{"UTENSILS", SupplyCategoryUtensils, true},
		{"CLEANING", SupplyCategoryCleaning, true},
		{"OTHER", SupplyCategoryOther, true},
		{"invalid", SupplyCategory("INVALID"), false},
		{"empty", SupplyCategory(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.category.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestMovementType_IsValid(t *testing.T) {
	tests := []struct {
		name         string
		movementType MovementType
		want         bool
	}{
		{"ADD", MovementTypeAdd, true},
		{"REDUCE", MovementTypeReduce, true},
		{"AUTO_DEDUCT", MovementTypeAutoDeduct, true},
		{"RESTORE", MovementTypeRestore, true},
		{"invalid", MovementType("INVALID"), false},
		{"empty", MovementType(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.movementType.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestMovementReason_IsValid(t *testing.T) {
	tests := []struct {
		name   string
		reason MovementReason
		want   bool
	}{
		{"PURCHASE", ReasonPurchase, true},
		{"DONATION", ReasonDonation, true},
		{"WASTE", ReasonWaste, true},
		{"DAMAGED", ReasonDamaged, true},
		{"THEFT", ReasonTheft, true},
		{"CORRECTION", ReasonCorrection, true},
		{"ORDER", ReasonOrder, true},
		{"ORDER_CANCELLED", ReasonOrderCancelled, true},
		{"STOCKTAKE", ReasonStocktake, true},
		{"INITIAL", ReasonInitial, true},
		{"invalid", MovementReason("INVALID"), false},
		{"empty", MovementReason(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.reason.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestItemType_IsValid(t *testing.T) {
	tests := []struct {
		name     string
		itemType ItemType
		want     bool
	}{
		{"INGREDIENT", ItemTypeIngredient, true},
		{"SUPPLY", ItemTypeSupply, true},
		{"invalid", ItemType("INVALID"), false},
		{"empty", ItemType(""), false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.itemType.IsValid(); got != tt.want {
				t.Errorf("IsValid() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestStockMovement_Validate(t *testing.T) {
	validRestaurantID := uuid.New()
	validItemID := uuid.New()

	tests := []struct {
		name        string
		movement    StockMovement
		wantErr     bool
		errContains string
	}{
		{
			name: "valid movement",
			movement: StockMovement{
				RestaurantID: validRestaurantID,
				ItemType:     ItemTypeIngredient,
				ItemID:       validItemID,
				MovementType: MovementTypeAdd,
				Reason:       ReasonPurchase,
			},
			wantErr: false,
		},
		{
			name: "missing restaurant ID",
			movement: StockMovement{
				ItemType:     ItemTypeIngredient,
				ItemID:       validItemID,
				MovementType: MovementTypeAdd,
				Reason:       ReasonPurchase,
			},
			wantErr:     true,
			errContains: "restaurant_id",
		},
		{
			name: "missing item ID",
			movement: StockMovement{
				RestaurantID: validRestaurantID,
				ItemType:     ItemTypeIngredient,
				MovementType: MovementTypeAdd,
				Reason:       ReasonPurchase,
			},
			wantErr:     true,
			errContains: "item_id",
		},
		{
			name: "invalid item type",
			movement: StockMovement{
				RestaurantID: validRestaurantID,
				ItemType:     "INVALID",
				ItemID:       validItemID,
				MovementType: MovementTypeAdd,
				Reason:       ReasonPurchase,
			},
			wantErr:     true,
			errContains: "item_type",
		},
		{
			name: "invalid movement type",
			movement: StockMovement{
				RestaurantID: validRestaurantID,
				ItemType:     ItemTypeIngredient,
				ItemID:       validItemID,
				MovementType: "INVALID",
				Reason:       ReasonPurchase,
			},
			wantErr:     true,
			errContains: "movement_type",
		},
		{
			name: "invalid reason",
			movement: StockMovement{
				RestaurantID: validRestaurantID,
				ItemType:     ItemTypeIngredient,
				ItemID:       validItemID,
				MovementType: MovementTypeAdd,
				Reason:       "INVALID",
			},
			wantErr:     true,
			errContains: "reason",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.movement.Validate()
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

// Helper function
func intPtr(i int) *int {
	return &i
}
