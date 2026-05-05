// ============================================================================
// Menu Category Types
// ============================================================================

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  description?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  items?: MenuItem[];
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  image?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  image?: string;
  sortOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// Menu Item Types
// ============================================================================

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number; // Price in cents
  image?: string;
  sortOrder: number;
  isAvailable: boolean;
  isFeatured: boolean;
  prepTime?: number; // Preparation time in minutes
  calories?: number;
  allergens?: string[];
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  options?: MenuItemOption[];
  variants?: MenuItemVariant[];
}

export interface CreateItemInput {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  sortOrder?: number;
  isAvailable?: boolean;
  isFeatured?: boolean;
  prepTime?: number;
  calories?: number;
  allergens?: string[];
  tags?: string[];
}

export interface UpdateItemInput {
  categoryId?: string;
  name?: string;
  description?: string;
  price?: number;
  image?: string;
  sortOrder?: number;
  isAvailable?: boolean;
  isFeatured?: boolean;
  prepTime?: number;
  calories?: number;
  allergens?: string[];
  tags?: string[];
}

// ============================================================================
// Menu Item Variant Types
// ============================================================================

export interface MenuItemVariant {
  id: string;
  itemId: string;
  name: string; // e.g., "Small", "Large"
  priceDiff: number; // Price difference in cents
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVariantInput {
  itemId: string;
  name: string;
  priceDiff: number;
  isDefault?: boolean;
  sortOrder?: number;
}

export interface UpdateVariantInput {
  name?: string;
  priceDiff?: number;
  isDefault?: boolean;
  sortOrder?: number;
}

// ============================================================================
// Menu Item Option Types
// ============================================================================

export interface MenuItemOption {
  id: string;
  itemId: string;
  name: string;
  price: number; // Additional price in cents
  isMultiple: boolean; // Can select multiple
  maxQuantity: number;
  isAvailable: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOptionInput {
  itemId: string;
  name: string;
  price: number;
  isMultiple?: boolean;
  maxQuantity?: number;
  isAvailable?: boolean;
  sortOrder?: number;
}

export interface UpdateOptionInput {
  name?: string;
  price?: number;
  isMultiple?: boolean;
  maxQuantity?: number;
  isAvailable?: boolean;
  sortOrder?: number;
}

// ============================================================================
// Recipe Types
// ============================================================================

export interface RecipeIngredient {
  ingredient: {
    id: string;
    name: string;
    currentPortions: number;
  };
  portionsRequired: number;
  isOptional: boolean;
}

export interface Recipe {
  menuItemId: string;
  menuItemName: string;
  ingredients: RecipeIngredient[];
}

export interface AssignRecipeInput {
  ingredients: {
    ingredientId: string;
    portionsRequired: number;
    isOptional: boolean;
  }[];
}

export interface LimitingFactor {
  ingredientId: string;
  ingredientName: string;
  available: number;
  requiredPer: number;
}

export interface CanMakeResult {
  menuItemId: string;
  menuItemName: string;
  canMake: number;
  isUnlimited: boolean;
  limitingFactor?: LimitingFactor;
}

export interface CanMakeAllResult {
  results: Record<string, CanMakeResult>;
  outOfStockCount: number;
  lowStockCount: number;
}

// ============================================================================
// Filter Types
// ============================================================================

export interface MenuItemFilters {
  categoryId?: string;
  isAvailable?: boolean;
  isFeatured?: boolean;
  search?: string;
  tags?: string[];
  limit?: number;
  offset?: number;
}

export interface CategoryFilters {
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface CategoryListResponse {
  categories: MenuCategory[];
}

export interface ItemListResponse {
  items: MenuItem[];
  total: number;
}

export interface FullMenuResponse {
  categories: MenuCategory[];
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert cents to dollars
 */
export function centsToPrice(cents: number): number {
  return cents / 100;
}

/**
 * Convert dollars to cents
 */
export function priceToCents(price: number): number {
  return Math.round(price * 100);
}

/**
 * Format price for display
 */
export function formatPrice(cents: number): string {
  return `${(cents / 1000).toFixed(3)} DT`;
}
