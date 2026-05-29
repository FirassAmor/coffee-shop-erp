import api from './api';
import type {
  Ingredient,
  Supply,
  StockMovement,
  StockAlerts,
  InventoryDashboard,
  CreateIngredientInput,
  UpdateIngredientInput,
  CreateSupplyInput,
  UpdateSupplyInput,
  AddStockInput,
  ReduceStockInput,
  AddBoxesInput,
  UseBoxInput,
  IngredientFilters,
  SupplyFilters,
  MovementFilters,
  IngredientListResponse,
  SupplyListResponse,
  MovementListResponse,
} from '@/types/inventory';

// ============================================================================
// Ingredient Service
// ============================================================================

class IngredientService {
  private basePath = '/inventory/ingredients';

  async list(restaurantId: string, filters?: IngredientFilters): Promise<IngredientListResponse> {
    const params = new URLSearchParams();
    params.append('restaurantId', restaurantId);

    if (filters?.search) {
      params.append('search', filters.search);
    }
    if (filters?.category) {
      params.append('category', filters.category);
    }
    if (filters?.isActive !== undefined) {
      params.append('isActive', String(filters.isActive));
    }
    if (filters?.lowStock) {
      params.append('lowStock', 'true');
    }
    if (filters?.outOfStock) {
      params.append('outOfStock', 'true');
    }

    const response = await api.get<{ data: IngredientListResponse }>(
      `${this.basePath}?${params.toString()}`
    );
    return response.data.data;
  }

  async get(id: string): Promise<Ingredient> {
    const response = await api.get<{ data: Ingredient }>(`${this.basePath}/${id}`);
    return response.data.data;
  }

  async create(input: CreateIngredientInput): Promise<Ingredient> {
    const response = await api.post<{ data: Ingredient }>(this.basePath, input);
    return response.data.data;
  }

  async update(id: string, input: UpdateIngredientInput): Promise<Ingredient> {
    const response = await api.put<{ data: Ingredient }>(`${this.basePath}/${id}`, input);
    return response.data.data;
  }

  async delete(id: string, restaurantId?: string): Promise<void> {
    const params = new URLSearchParams();
    if (restaurantId) {
      params.append('restaurantId', restaurantId);
    }
    const query = params.toString();
    const url = query ? `${this.basePath}/${id}?${query}` : `${this.basePath}/${id}`;
    await api.delete(url);
  }

  async addStock(id: string, input: AddStockInput): Promise<Ingredient> {
    const response = await api.post<{ data: Ingredient }>(
      `${this.basePath}/${id}/add-stock`,
      input
    );
    return response.data.data;
  }

  async reduceStock(id: string, input: ReduceStockInput): Promise<Ingredient> {
    const response = await api.post<{ data: Ingredient }>(
      `${this.basePath}/${id}/reduce-stock`,
      input
    );
    return response.data.data;
  }

  async getAlerts(restaurantId: string): Promise<StockAlerts> {
    const response = await api.get<{ data: StockAlerts }>(
      `${this.basePath}/alerts?restaurantId=${restaurantId}`
    );
    return response.data.data;
  }
}

// ============================================================================
// Supply Service
// ============================================================================

class SupplyService {
  private basePath = '/inventory/supplies';

  async list(restaurantId: string, filters?: SupplyFilters): Promise<SupplyListResponse> {
    const params = new URLSearchParams();
    params.append('restaurantId', restaurantId);

    if (filters?.search) {
      params.append('search', filters.search);
    }
    if (filters?.category) {
      params.append('category', filters.category);
    }
    if (filters?.isActive !== undefined) {
      params.append('isActive', String(filters.isActive));
    }
    if (filters?.lowStock) {
      params.append('lowStock', 'true');
    }

    const response = await api.get<{ data: SupplyListResponse }>(
      `${this.basePath}?${params.toString()}`
    );
    return response.data.data;
  }

  async get(id: string): Promise<Supply> {
    const response = await api.get<{ data: Supply }>(`${this.basePath}/${id}`);
    return response.data.data;
  }

  async create(input: CreateSupplyInput): Promise<Supply> {
    const response = await api.post<{ data: Supply }>(this.basePath, input);
    return response.data.data;
  }

  async update(id: string, input: UpdateSupplyInput): Promise<Supply> {
    const response = await api.put<{ data: Supply }>(`${this.basePath}/${id}`, input);
    return response.data.data;
  }

  async delete(id: string, restaurantId?: string): Promise<void> {
    const params = new URLSearchParams();
    if (restaurantId) {
      params.append('restaurantId', restaurantId);
    }
    const query = params.toString();
    const url = query ? `${this.basePath}/${id}?${query}` : `${this.basePath}/${id}`;
    await api.delete(url);
  }

  async addBoxes(id: string, input: AddBoxesInput): Promise<Supply> {
    const response = await api.post<{ data: Supply }>(`${this.basePath}/${id}/add-boxes`, input);
    return response.data.data;
  }

  async useBox(id: string, input: UseBoxInput): Promise<Supply> {
    const response = await api.post<{ data: Supply }>(`${this.basePath}/${id}/use-box`, input);
    return response.data.data;
  }
}

// ============================================================================
// Stock Movement Service
// ============================================================================

class StockMovementService {
  private basePath = '/inventory/movements';

  async list(restaurantId: string, filters?: MovementFilters): Promise<MovementListResponse> {
    const params = new URLSearchParams();
    params.append('restaurantId', restaurantId);

    if (filters?.itemType) {
      params.append('itemType', filters.itemType);
    }
    if (filters?.itemId) {
      params.append('itemId', filters.itemId);
    }
    if (filters?.movementType) {
      params.append('movementType', filters.movementType);
    }
    if (filters?.reason) {
      params.append('reason', filters.reason);
    }
    if (filters?.page) {
      params.append('page', String(filters.page));
    }
    if (filters?.limit) {
      params.append('limit', String(filters.limit));
    }

    const response = await api.get<{ data: MovementListResponse }>(
      `${this.basePath}?${params.toString()}`
    );
    return response.data.data;
  }

  async getByItem(itemType: string, itemId: string, limit = 20): Promise<StockMovement[]> {
    const response = await api.get<{ data: { movements: StockMovement[] } }>(
      `${this.basePath}/item/${itemType}/${itemId}?limit=${limit}`
    );
    return response.data.data.movements;
  }
}

// ============================================================================
// Dashboard Service
// ============================================================================

class InventoryDashboardService {
  async get(restaurantId: string): Promise<InventoryDashboard> {
    const response = await api.get<{ data: InventoryDashboard }>(
      `/inventory/dashboard?restaurantId=${restaurantId}`
    );
    return response.data.data;
  }
}

// Export service instances
export const ingredientService = new IngredientService();
export const supplyService = new SupplyService();
export const stockMovementService = new StockMovementService();
export const inventoryDashboardService = new InventoryDashboardService();
