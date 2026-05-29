import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  ingredientService,
  supplyService,
  stockMovementService,
  inventoryDashboardService,
} from '@/services/inventoryService';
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
} from '@/types/inventory';

interface InventoryState {
  // Restaurant context
  restaurantId: string | null;

  // Ingredients
  ingredients: Ingredient[];
  ingredientsLoading: boolean;
  selectedIngredient: Ingredient | null;

  // Supplies
  supplies: Supply[];
  suppliesLoading: boolean;
  selectedSupply: Supply | null;

  // Movements
  movements: StockMovement[];
  movementsLoading: boolean;
  movementsPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };

  // Alerts & Dashboard
  alerts: StockAlerts | null;
  alertsLoading: boolean;
  dashboard: InventoryDashboard | null;
  dashboardLoading: boolean;

  // Error handling
  error: string | null;

  // Actions - Restaurant
  setRestaurantId: (id: string) => void;

  // Actions - Ingredients
  fetchIngredients: (filters?: IngredientFilters) => Promise<void>;
  createIngredient: (data: CreateIngredientInput) => Promise<Ingredient>;
  updateIngredient: (id: string, data: UpdateIngredientInput) => Promise<Ingredient>;
  deleteIngredient: (id: string) => Promise<void>;
  addStock: (id: string, data: AddStockInput) => Promise<Ingredient>;
  reduceStock: (id: string, data: ReduceStockInput) => Promise<Ingredient>;
  setSelectedIngredient: (ingredient: Ingredient | null) => void;

  // Actions - Supplies
  fetchSupplies: (filters?: SupplyFilters) => Promise<void>;
  createSupply: (data: CreateSupplyInput) => Promise<Supply>;
  updateSupply: (id: string, data: UpdateSupplyInput) => Promise<Supply>;
  deleteSupply: (id: string) => Promise<void>;
  addBoxes: (id: string, data: AddBoxesInput) => Promise<Supply>;
  useBox: (id: string, data: UseBoxInput) => Promise<Supply>;
  setSelectedSupply: (supply: Supply | null) => void;

  // Actions - Movements & Alerts
  fetchMovements: (filters?: MovementFilters) => Promise<void>;
  fetchAlerts: () => Promise<void>;
  fetchDashboard: () => Promise<void>;

  // Utility
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  restaurantId: null,
  ingredients: [],
  ingredientsLoading: false,
  selectedIngredient: null,
  supplies: [],
  suppliesLoading: false,
  selectedSupply: null,
  movements: [],
  movementsLoading: false,
  movementsPagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
  alerts: null,
  alertsLoading: false,
  dashboard: null,
  dashboardLoading: false,
  error: null,
};

export const useInventoryStore = create<InventoryState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // Set restaurant context
      setRestaurantId: (id: string) => {
        set({ restaurantId: id });
      },

      // ========== INGREDIENT ACTIONS ==========

      fetchIngredients: async (filters?: IngredientFilters) => {
        const restaurantId = get().restaurantId;
        if (!restaurantId) {
          return;
        }

        set({ ingredientsLoading: true, error: null });
        try {
          const response = await ingredientService.list(restaurantId, filters);
          set({
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            ingredients: response.ingredients || [],
            ingredientsLoading: false,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch ingredients';
          set({ error: message, ingredientsLoading: false });
        }
      },

      createIngredient: async (data: CreateIngredientInput) => {
        set({ error: null });
        try {
          const ingredient = await ingredientService.create(data);
          set((state) => ({
            ingredients: [...state.ingredients, ingredient],
          }));
          return ingredient;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create ingredient';
          set({ error: message });
          throw error;
        }
      },

      updateIngredient: async (id: string, data: UpdateIngredientInput) => {
        // Optimistic update
        const previousIngredients = get().ingredients;
        set((state) => ({
          ingredients: state.ingredients.map((ing) => (ing.id === id ? { ...ing, ...data } : ing)),
          error: null,
        }));

        try {
          const updated = await ingredientService.update(id, data);
          set((state) => ({
            ingredients: state.ingredients.map((ing) => (ing.id === id ? updated : ing)),
            selectedIngredient:
              state.selectedIngredient?.id === id ? updated : state.selectedIngredient,
          }));
          return updated;
        } catch (error) {
          // Rollback
          set({ ingredients: previousIngredients });
          const message = error instanceof Error ? error.message : 'Failed to update ingredient';
          set({ error: message });
          throw error;
        }
      },

      deleteIngredient: async (id: string) => {
        const previousIngredients = get().ingredients;
        set((state) => ({
          ingredients: state.ingredients.filter((ing) => ing.id !== id),
          selectedIngredient: state.selectedIngredient?.id === id ? null : state.selectedIngredient,
          error: null,
        }));

        try {
          const restaurantId = get().restaurantId;
          await ingredientService.delete(id, restaurantId ?? undefined);
        } catch (error) {
          set({ ingredients: previousIngredients });
          const message = error instanceof Error ? error.message : 'Failed to delete ingredient';
          set({ error: message });
          throw error;
        }
      },

      addStock: async (id: string, data: AddStockInput) => {
        const ingredient = get().ingredients.find((i) => i.id === id);
        if (!ingredient) {
          throw new Error('Ingredient not found');
        }

        // Optimistic update
        const portions = (data.units ?? 0) * ingredient.portionsPerUnit + (data.portions ?? 0);
        const newPortions = ingredient.currentPortions + portions;
        const optimisticUpdate: Ingredient = {
          ...ingredient,
          currentPortions: newPortions,
          currentUnits: Math.floor(newPortions / ingredient.portionsPerUnit),
          remainingPortions: newPortions % ingredient.portionsPerUnit,
          stockStatus:
            newPortions === 0
              ? 'OUT_OF_STOCK'
              : newPortions <= ingredient.minimumAlertPortions
                ? 'LOW_STOCK'
                : 'IN_STOCK',
        };

        set((state) => ({
          ingredients: state.ingredients.map((ing) => (ing.id === id ? optimisticUpdate : ing)),
          error: null,
        }));

        try {
          const updated = await ingredientService.addStock(id, data);
          set((state) => ({
            ingredients: state.ingredients.map((ing) => (ing.id === id ? updated : ing)),
            selectedIngredient:
              state.selectedIngredient?.id === id ? updated : state.selectedIngredient,
          }));
          return updated;
        } catch (error) {
          set((state) => ({
            ingredients: state.ingredients.map((ing) => (ing.id === id ? ingredient : ing)),
          }));
          const message = error instanceof Error ? error.message : 'Failed to add stock';
          set({ error: message });
          throw error;
        }
      },

      reduceStock: async (id: string, data: ReduceStockInput) => {
        const ingredient = get().ingredients.find((i) => i.id === id);
        if (!ingredient) {
          throw new Error('Ingredient not found');
        }

        // Optimistic update
        const newPortions = ingredient.currentPortions - data.portions;
        const optimisticUpdate: Ingredient = {
          ...ingredient,
          currentPortions: Math.max(0, newPortions),
          currentUnits: Math.floor(Math.max(0, newPortions) / ingredient.portionsPerUnit),
          remainingPortions: Math.max(0, newPortions) % ingredient.portionsPerUnit,
          stockStatus:
            newPortions <= 0
              ? 'OUT_OF_STOCK'
              : newPortions <= ingredient.minimumAlertPortions
                ? 'LOW_STOCK'
                : 'IN_STOCK',
        };

        set((state) => ({
          ingredients: state.ingredients.map((ing) => (ing.id === id ? optimisticUpdate : ing)),
          error: null,
        }));

        try {
          const updated = await ingredientService.reduceStock(id, data);
          set((state) => ({
            ingredients: state.ingredients.map((ing) => (ing.id === id ? updated : ing)),
            selectedIngredient:
              state.selectedIngredient?.id === id ? updated : state.selectedIngredient,
          }));
          return updated;
        } catch (error) {
          set((state) => ({
            ingredients: state.ingredients.map((ing) => (ing.id === id ? ingredient : ing)),
          }));
          const message = error instanceof Error ? error.message : 'Failed to reduce stock';
          set({ error: message });
          throw error;
        }
      },

      setSelectedIngredient: (ingredient: Ingredient | null) => {
        set({ selectedIngredient: ingredient });
      },

      // ========== SUPPLY ACTIONS ==========

      fetchSupplies: async (filters?: SupplyFilters) => {
        const restaurantId = get().restaurantId;
        if (!restaurantId) {
          return;
        }

        set({ suppliesLoading: true, error: null });
        try {
          const response = await supplyService.list(restaurantId, filters);
          set({
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            supplies: response.supplies || [],
            suppliesLoading: false,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch supplies';
          set({ error: message, suppliesLoading: false });
        }
      },

      createSupply: async (data: CreateSupplyInput) => {
        set({ error: null });
        try {
          const supply = await supplyService.create(data);
          set((state) => ({
            supplies: [...state.supplies, supply],
          }));
          return supply;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create supply';
          set({ error: message });
          throw error;
        }
      },

      updateSupply: async (id: string, data: UpdateSupplyInput) => {
        const previousSupplies = get().supplies;
        set((state) => ({
          supplies: state.supplies.map((sup) => (sup.id === id ? { ...sup, ...data } : sup)),
          error: null,
        }));

        try {
          const updated = await supplyService.update(id, data);
          set((state) => ({
            supplies: state.supplies.map((sup) => (sup.id === id ? updated : sup)),
            selectedSupply: state.selectedSupply?.id === id ? updated : state.selectedSupply,
          }));
          return updated;
        } catch (error) {
          set({ supplies: previousSupplies });
          const message = error instanceof Error ? error.message : 'Failed to update supply';
          set({ error: message });
          throw error;
        }
      },

      deleteSupply: async (id: string) => {
        const previousSupplies = get().supplies;
        set((state) => ({
          supplies: state.supplies.filter((sup) => sup.id !== id),
          selectedSupply: state.selectedSupply?.id === id ? null : state.selectedSupply,
          error: null,
        }));

        try {
          const restaurantId = get().restaurantId;
          await supplyService.delete(id, restaurantId ?? undefined);
        } catch (error) {
          set({ supplies: previousSupplies });
          const message = error instanceof Error ? error.message : 'Failed to delete supply';
          set({ error: message });
          throw error;
        }
      },

      addBoxes: async (id: string, data: AddBoxesInput) => {
        const supply = get().supplies.find((s) => s.id === id);
        if (!supply) {
          throw new Error('Supply not found');
        }

        const newBoxes = supply.currentBoxes + data.boxes;
        const optimisticUpdate: Supply = {
          ...supply,
          currentBoxes: newBoxes,
          stockStatus:
            newBoxes === 0
              ? 'OUT_OF_STOCK'
              : newBoxes <= supply.minimumAlertBoxes
                ? 'LOW_STOCK'
                : 'IN_STOCK',
        };

        set((state) => ({
          supplies: state.supplies.map((sup) => (sup.id === id ? optimisticUpdate : sup)),
          error: null,
        }));

        try {
          const updated = await supplyService.addBoxes(id, data);
          set((state) => ({
            supplies: state.supplies.map((sup) => (sup.id === id ? updated : sup)),
            selectedSupply: state.selectedSupply?.id === id ? updated : state.selectedSupply,
          }));
          return updated;
        } catch (error) {
          set((state) => ({
            supplies: state.supplies.map((sup) => (sup.id === id ? supply : sup)),
          }));
          const message = error instanceof Error ? error.message : 'Failed to add boxes';
          set({ error: message });
          throw error;
        }
      },

      useBox: async (id: string, data: UseBoxInput) => {
        const supply = get().supplies.find((s) => s.id === id);
        if (!supply) {
          throw new Error('Supply not found');
        }
        if (supply.currentBoxes < data.boxes) {
          throw new Error('Insufficient stock');
        }

        const newBoxes = supply.currentBoxes - data.boxes;
        const optimisticUpdate: Supply = {
          ...supply,
          currentBoxes: newBoxes,
          stockStatus:
            newBoxes === 0
              ? 'OUT_OF_STOCK'
              : newBoxes <= supply.minimumAlertBoxes
                ? 'LOW_STOCK'
                : 'IN_STOCK',
        };

        set((state) => ({
          supplies: state.supplies.map((sup) => (sup.id === id ? optimisticUpdate : sup)),
          error: null,
        }));

        try {
          const updated = await supplyService.useBox(id, data);
          set((state) => ({
            supplies: state.supplies.map((sup) => (sup.id === id ? updated : sup)),
            selectedSupply: state.selectedSupply?.id === id ? updated : state.selectedSupply,
          }));
          return updated;
        } catch (error) {
          set((state) => ({
            supplies: state.supplies.map((sup) => (sup.id === id ? supply : sup)),
          }));
          const message = error instanceof Error ? error.message : 'Failed to use box';
          set({ error: message });
          throw error;
        }
      },

      setSelectedSupply: (supply: Supply | null) => {
        set({ selectedSupply: supply });
      },

      // ========== MOVEMENTS & ALERTS ==========

      fetchMovements: async (filters?: MovementFilters) => {
        const restaurantId = get().restaurantId;
        if (!restaurantId) {
          return;
        }

        set({ movementsLoading: true, error: null });
        try {
          const response = await stockMovementService.list(restaurantId, filters);
          set({
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            movements: response.movements || [],
            movementsPagination: response.pagination,
            movementsLoading: false,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch movements';
          set({ error: message, movementsLoading: false });
        }
      },

      fetchAlerts: async () => {
        const restaurantId = get().restaurantId;
        if (!restaurantId) {
          return;
        }

        set({ alertsLoading: true, error: null });
        try {
          const alerts = await ingredientService.getAlerts(restaurantId);
          set({ alerts, alertsLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch alerts';
          set({ error: message, alertsLoading: false });
        }
      },

      fetchDashboard: async () => {
        const restaurantId = get().restaurantId;
        if (!restaurantId) {
          return;
        }

        set({ dashboardLoading: true, error: null });
        try {
          const dashboard = await inventoryDashboardService.get(restaurantId);
          set({ dashboard, dashboardLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch dashboard';
          set({ error: message, dashboardLoading: false });
        }
      },

      // ========== UTILITY ==========

      clearError: () => {
        set({ error: null });
      },

      reset: () => {
        set(initialState);
      },
    }),
    { name: 'inventory-store' }
  )
);

// ========== SELECTOR HOOKS ==========

// Ingredient selectors
export const useIngredients = () => useInventoryStore((s) => s.ingredients);
export const useIngredientsLoading = () => useInventoryStore((s) => s.ingredientsLoading);
export const useSelectedIngredient = () => useInventoryStore((s) => s.selectedIngredient);

export const useLowStockIngredients = () =>
  useInventoryStore((s) => s.ingredients.filter((i) => i.stockStatus === 'LOW_STOCK'));

export const useOutOfStockIngredients = () =>
  useInventoryStore((s) => s.ingredients.filter((i) => i.stockStatus === 'OUT_OF_STOCK'));

export const useIngredientsByCategory = (category: string) =>
  useInventoryStore((s) => s.ingredients.filter((i) => i.category === category));

// Supply selectors
export const useSupplies = () => useInventoryStore((s) => s.supplies);
export const useSuppliesLoading = () => useInventoryStore((s) => s.suppliesLoading);
export const useSelectedSupply = () => useInventoryStore((s) => s.selectedSupply);

export const useLowStockSupplies = () =>
  useInventoryStore((s) => s.supplies.filter((s) => s.stockStatus === 'LOW_STOCK'));

export const useOutOfStockSupplies = () =>
  useInventoryStore((s) => s.supplies.filter((s) => s.stockStatus === 'OUT_OF_STOCK'));

// Movement selectors
export const useMovements = () => useInventoryStore((s) => s.movements);
export const useMovementsLoading = () => useInventoryStore((s) => s.movementsLoading);
export const useMovementsPagination = () => useInventoryStore((s) => s.movementsPagination);

// Alert & Dashboard selectors
export const useAlerts = () => useInventoryStore((s) => s.alerts);
export const useAlertsLoading = () => useInventoryStore((s) => s.alertsLoading);
export const useDashboard = () => useInventoryStore((s) => s.dashboard);
export const useDashboardLoading = () => useInventoryStore((s) => s.dashboardLoading);

export const useInventoryError = () => useInventoryStore((s) => s.error);

// Computed selectors
export const useTotalAlertCount = () =>
  useInventoryStore(
    (s) => (s.alerts?.summary.totalCritical ?? 0) + (s.alerts?.summary.totalLow ?? 0)
  );

export const useHasAlerts = () =>
  useInventoryStore((s) => {
    const alerts = s.alerts;
    return (alerts?.critical.length ?? 0) + (alerts?.low.length ?? 0) > 0;
  });
