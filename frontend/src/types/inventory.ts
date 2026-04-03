// ============================================================================
// Ingredient Types
// ============================================================================

export type IngredientCategory =
  | 'COFFEE'
  | 'MILK'
  | 'SYRUP'
  | 'PASTRY'
  | 'PRODUCE'
  | 'CONDIMENT'
  | 'OTHER';

export type PurchaseUnit =
  | 'Bag'
  | 'Bottle'
  | 'Box'
  | 'Gallon'
  | 'Kilogram'
  | 'Liter'
  | 'Case'
  | 'Piece';

export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface Ingredient {
  id: string;
  restaurantId: string;
  name: string;
  category: IngredientCategory;
  purchaseUnit: PurchaseUnit;
  portionsPerUnit: number;
  currentPortions: number;
  currentUnits: number;
  remainingPortions: number;
  minimumAlertPortions: number;
  costPerUnit: number;
  stockStatus: StockStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIngredientInput {
  name: string;
  category: IngredientCategory;
  purchaseUnit: PurchaseUnit;
  portionsPerUnit: number;
  currentPortions?: number;
  minimumAlertPortions?: number;
  costPerUnit?: number;
}

export interface UpdateIngredientInput {
  name?: string;
  category?: IngredientCategory;
  purchaseUnit?: PurchaseUnit;
  portionsPerUnit?: number;
  minimumAlertPortions?: number;
  costPerUnit?: number;
  isActive?: boolean;
}

// ============================================================================
// Supply Types
// ============================================================================

export type SupplyCategory =
  | 'CUPS'
  | 'LIDS'
  | 'NAPKINS'
  | 'STRAWS'
  | 'BAGS'
  | 'UTENSILS'
  | 'CLEANING'
  | 'OTHER';

export interface Supply {
  id: string;
  restaurantId: string;
  name: string;
  category: SupplyCategory;
  unit: string;
  itemsPerUnit?: number;
  currentBoxes: number;
  minimumAlertBoxes: number;
  costPerUnit: number;
  stockStatus: StockStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplyInput {
  name: string;
  category: SupplyCategory;
  unit: string;
  itemsPerUnit?: number;
  currentBoxes?: number;
  minimumAlertBoxes?: number;
  costPerUnit?: number;
}

export interface UpdateSupplyInput {
  name?: string;
  category?: SupplyCategory;
  unit?: string;
  itemsPerUnit?: number;
  minimumAlertBoxes?: number;
  costPerUnit?: number;
  isActive?: boolean;
}

// ============================================================================
// Stock Movement Types
// ============================================================================

export type ItemType = 'INGREDIENT' | 'SUPPLY';

export type MovementType = 'ADD' | 'REDUCE' | 'AUTO_DEDUCT' | 'RESTORE';

export type MovementReason =
  | 'PURCHASE'
  | 'DONATION'
  | 'WASTE'
  | 'DAMAGED'
  | 'THEFT'
  | 'CORRECTION'
  | 'ORDER'
  | 'ORDER_CANCELLED'
  | 'STOCKTAKE'
  | 'INITIAL';

export interface StockMovement {
  id: string;
  restaurantId: string;
  itemType: ItemType;
  itemId: string;
  itemName?: string;
  movementType: MovementType;
  quantityUnits?: number;
  quantityPortions?: number;
  quantityBoxes?: number;
  reason: MovementReason;
  referenceType?: string;
  referenceId?: string;
  notes: string;
  cost?: number;
  performedBy?: string;
  createdAt: string;
}

export interface AddStockInput {
  units?: number;
  portions?: number;
  reason: MovementReason;
  notes?: string;
  cost?: number;
}

export interface ReduceStockInput {
  portions: number;
  reason: MovementReason;
  notes?: string;
}

export interface AddBoxesInput {
  boxes: number;
  reason: MovementReason;
  notes?: string;
  cost?: number;
}

export interface UseBoxInput {
  boxes: number;
  reason: MovementReason;
  notes?: string;
}

// ============================================================================
// Alert Types
// ============================================================================

export interface IngredientAlert {
  id: string;
  name: string;
  category: IngredientCategory;
  currentPortions: number;
  minimumPortions: number;
  currentUnits: number;
  purchaseUnit: PurchaseUnit;
  affectedItems?: string[];
}

export interface StockAlerts {
  critical: IngredientAlert[];
  low: IngredientAlert[];
  summary: {
    totalCritical: number;
    totalLow: number;
  };
}

// ============================================================================
// Dashboard Types
// ============================================================================

export interface InventoryDashboard {
  summary: {
    totalIngredients: number;
    totalSupplies: number;
    activeIngredients: number;
    activeSupplies: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  alerts?: StockAlerts;
  recentIngredients?: Ingredient[];
  recentSupplies?: Supply[];
  recentMovements?: StockMovement[];
  topUsedIngredients?: IngredientUsage[];
}

export interface IngredientUsage {
  id: string;
  name: string;
  portionsUsed: number;
  period: string;
}

// ============================================================================
// Filter Types
// ============================================================================

export interface IngredientFilters {
  search?: string;
  category?: IngredientCategory;
  isActive?: boolean;
  lowStock?: boolean;
  outOfStock?: boolean;
}

export interface SupplyFilters {
  search?: string;
  category?: SupplyCategory;
  isActive?: boolean;
  lowStock?: boolean;
}

export interface MovementFilters {
  itemType?: ItemType;
  itemId?: string;
  movementType?: MovementType;
  reason?: MovementReason;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface IngredientListResponse {
  ingredients: Ingredient[];
}

export interface SupplyListResponse {
  supplies: Supply[];
}

export interface MovementListResponse {
  movements: StockMovement[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
