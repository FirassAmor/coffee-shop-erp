import { create } from 'zustand';
import { ingredientService } from '@/services/inventoryService';
import type {
  Ingredient,
  StockAlerts,
  CreateIngredientInput,
  UpdateIngredientInput,
  AddStockInput,
  ReduceStockInput,
  IngredientFilters,
} from '@/types/inventory';

interface IngredientState {
  // State
  ingredients: Ingredient[];
  currentIngredient: Ingredient | null;
  alerts: StockAlerts | null;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  filters: IngredientFilters;

  // Actions
  fetchIngredients: (restaurantId: string, filters?: IngredientFilters) => Promise<void>;
  fetchIngredient: (id: string) => Promise<void>;
  createIngredient: (input: CreateIngredientInput) => Promise<Ingredient>;
  updateIngredient: (id: string, input: UpdateIngredientInput) => Promise<Ingredient>;
  deleteIngredient: (id: string) => Promise<void>;
  addStock: (id: string, input: AddStockInput) => Promise<Ingredient>;
  reduceStock: (id: string, input: ReduceStockInput) => Promise<Ingredient>;
  fetchAlerts: (restaurantId: string) => Promise<void>;
  setFilters: (filters: IngredientFilters) => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  ingredients: [],
  currentIngredient: null,
  alerts: null,
  isLoading: false,
  isSubmitting: false,
  error: null,
  filters: {},
};

export const useIngredientStore = create<IngredientState>((set, get) => ({
  ...initialState,

  // Fetch all ingredients for a restaurant
  fetchIngredients: async (restaurantId: string, filters?: IngredientFilters) => {
    set({ isLoading: true, error: null });
    try {
      const response = await ingredientService.list(restaurantId, filters ?? get().filters);
      set({
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        ingredients: response.ingredients || [],
        isLoading: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch ingredients';
      set({ error: message, isLoading: false });
    }
  },

  // Fetch a single ingredient
  fetchIngredient: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const ingredient = await ingredientService.get(id);
      set({ currentIngredient: ingredient, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch ingredient';
      set({ error: message, isLoading: false });
    }
  },

  // Create a new ingredient
  createIngredient: async (input: CreateIngredientInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const ingredient = await ingredientService.create(input);
      set((state) => ({
        ingredients: [...state.ingredients, ingredient],
        isSubmitting: false,
      }));
      return ingredient;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create ingredient';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Update an ingredient
  updateIngredient: async (id: string, input: UpdateIngredientInput) => {
    set({ isSubmitting: true, error: null });

    // Optimistic update
    const previousIngredients = get().ingredients;
    set((state) => ({
      ingredients: state.ingredients.map((ing) => (ing.id === id ? { ...ing, ...input } : ing)),
    }));

    try {
      const ingredient = await ingredientService.update(id, input);
      set((state) => ({
        ingredients: state.ingredients.map((ing) => (ing.id === id ? ingredient : ing)),
        currentIngredient:
          state.currentIngredient?.id === id ? ingredient : state.currentIngredient,
        isSubmitting: false,
      }));
      return ingredient;
    } catch (error) {
      // Rollback on error
      set({ ingredients: previousIngredients, isSubmitting: false });
      const message = error instanceof Error ? error.message : 'Failed to update ingredient';
      set({ error: message });
      throw error;
    }
  },

  // Delete an ingredient
  deleteIngredient: async (id: string) => {
    set({ isSubmitting: true, error: null });

    // Optimistic delete
    const previousIngredients = get().ingredients;
    set((state) => ({
      ingredients: state.ingredients.filter((ing) => ing.id !== id),
      currentIngredient: state.currentIngredient?.id === id ? null : state.currentIngredient,
    }));

    try {
      await ingredientService.delete(id);
      set({ isSubmitting: false });
    } catch (error) {
      // Rollback on error
      set({ ingredients: previousIngredients, isSubmitting: false });
      const message = error instanceof Error ? error.message : 'Failed to delete ingredient';
      set({ error: message });
      throw error;
    }
  },

  // Add stock to an ingredient
  addStock: async (id: string, input: AddStockInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const ingredient = await ingredientService.addStock(id, input);
      set((state) => ({
        ingredients: state.ingredients.map((ing) => (ing.id === id ? ingredient : ing)),
        currentIngredient:
          state.currentIngredient?.id === id ? ingredient : state.currentIngredient,
        isSubmitting: false,
      }));
      return ingredient;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add stock';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Reduce stock from an ingredient
  reduceStock: async (id: string, input: ReduceStockInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const ingredient = await ingredientService.reduceStock(id, input);
      set((state) => ({
        ingredients: state.ingredients.map((ing) => (ing.id === id ? ingredient : ing)),
        currentIngredient:
          state.currentIngredient?.id === id ? ingredient : state.currentIngredient,
        isSubmitting: false,
      }));
      return ingredient;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reduce stock';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Fetch alerts
  fetchAlerts: async (restaurantId: string) => {
    try {
      const alerts = await ingredientService.getAlerts(restaurantId);
      set({ alerts });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch alerts';
      set({ error: message });
    }
  },

  // Set filters
  setFilters: (filters: IngredientFilters) => {
    set({ filters });
  },

  // Clear error
  clearError: () => {
    set({ error: null });
  },

  // Reset store
  reset: () => {
    set(initialState);
  },
}));

// Selector hooks for convenience
export const useIngredients = () => useIngredientStore((state) => state.ingredients);
export const useCurrentIngredient = () => useIngredientStore((state) => state.currentIngredient);
export const useIngredientAlerts = () => useIngredientStore((state) => state.alerts);
export const useIngredientLoading = () => useIngredientStore((state) => state.isLoading);
export const useIngredientSubmitting = () => useIngredientStore((state) => state.isSubmitting);
export const useIngredientError = () => useIngredientStore((state) => state.error);

// Computed selectors
export const useLowStockIngredients = () =>
  useIngredientStore((state) => state.ingredients.filter((ing) => ing.stockStatus === 'LOW_STOCK'));

export const useOutOfStockIngredients = () =>
  useIngredientStore((state) =>
    state.ingredients.filter((ing) => ing.stockStatus === 'OUT_OF_STOCK')
  );

export const useActiveIngredients = () =>
  useIngredientStore((state) => state.ingredients.filter((ing) => ing.isActive));

export const useIngredientsByCategory = (category: string) =>
  useIngredientStore((state) => state.ingredients.filter((ing) => ing.category === category));
