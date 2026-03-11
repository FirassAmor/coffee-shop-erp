import { create } from 'zustand';
import { supplyService } from '@/services/inventoryService';
import type {
  Supply,
  CreateSupplyInput,
  UpdateSupplyInput,
  AddBoxesInput,
  UseBoxInput,
  SupplyFilters,
} from '@/types/inventory';

interface SupplyState {
  // State
  supplies: Supply[];
  currentSupply: Supply | null;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  filters: SupplyFilters;

  // Actions
  fetchSupplies: (restaurantId: string, filters?: SupplyFilters) => Promise<void>;
  fetchSupply: (id: string) => Promise<void>;
  createSupply: (input: CreateSupplyInput) => Promise<Supply>;
  updateSupply: (id: string, input: UpdateSupplyInput) => Promise<Supply>;
  deleteSupply: (id: string) => Promise<void>;
  addBoxes: (id: string, input: AddBoxesInput) => Promise<Supply>;
  useBox: (id: string, input: UseBoxInput) => Promise<Supply>;
  setFilters: (filters: SupplyFilters) => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  supplies: [],
  currentSupply: null,
  isLoading: false,
  isSubmitting: false,
  error: null,
  filters: {},
};

export const useSupplyStore = create<SupplyState>((set, get) => ({
  ...initialState,

  // Fetch all supplies for a restaurant
  fetchSupplies: async (restaurantId: string, filters?: SupplyFilters) => {
    set({ isLoading: true, error: null });
    try {
      const response = await supplyService.list(restaurantId, filters ?? get().filters);
      set({
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        supplies: response.supplies || [],
        isLoading: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch supplies';
      set({ error: message, isLoading: false });
    }
  },

  // Fetch a single supply
  fetchSupply: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const supply = await supplyService.get(id);
      set({ currentSupply: supply, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch supply';
      set({ error: message, isLoading: false });
    }
  },

  // Create a new supply
  createSupply: async (input: CreateSupplyInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const supply = await supplyService.create(input);
      set((state) => ({
        supplies: [...state.supplies, supply],
        isSubmitting: false,
      }));
      return supply;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create supply';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Update a supply
  updateSupply: async (id: string, input: UpdateSupplyInput) => {
    set({ isSubmitting: true, error: null });
    
    // Optimistic update
    const previousSupplies = get().supplies;
    set((state) => ({
      supplies: state.supplies.map((sup) =>
        sup.id === id ? { ...sup, ...input } : sup
      ),
    }));

    try {
      const supply = await supplyService.update(id, input);
      set((state) => ({
        supplies: state.supplies.map((sup) => (sup.id === id ? supply : sup)),
        currentSupply: state.currentSupply?.id === id ? supply : state.currentSupply,
        isSubmitting: false,
      }));
      return supply;
    } catch (error) {
      // Rollback on error
      set({ supplies: previousSupplies, isSubmitting: false });
      const message = error instanceof Error ? error.message : 'Failed to update supply';
      set({ error: message });
      throw error;
    }
  },

  // Delete a supply
  deleteSupply: async (id: string) => {
    set({ isSubmitting: true, error: null });
    
    // Optimistic delete
    const previousSupplies = get().supplies;
    set((state) => ({
      supplies: state.supplies.filter((sup) => sup.id !== id),
      currentSupply: state.currentSupply?.id === id ? null : state.currentSupply,
    }));

    try {
      await supplyService.delete(id);
      set({ isSubmitting: false });
    } catch (error) {
      // Rollback on error
      set({ supplies: previousSupplies, isSubmitting: false });
      const message = error instanceof Error ? error.message : 'Failed to delete supply';
      set({ error: message });
      throw error;
    }
  },

  // Add boxes to a supply
  addBoxes: async (id: string, input: AddBoxesInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const supply = await supplyService.addBoxes(id, input);
      set((state) => ({
        supplies: state.supplies.map((sup) => (sup.id === id ? supply : sup)),
        currentSupply: state.currentSupply?.id === id ? supply : state.currentSupply,
        isSubmitting: false,
      }));
      return supply;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add boxes';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Use boxes from a supply
  useBox: async (id: string, input: UseBoxInput) => {
    set({ isSubmitting: true, error: null });
    try {
      const supply = await supplyService.useBox(id, input);
      set((state) => ({
        supplies: state.supplies.map((sup) => (sup.id === id ? supply : sup)),
        currentSupply: state.currentSupply?.id === id ? supply : state.currentSupply,
        isSubmitting: false,
      }));
      return supply;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to use box';
      set({ error: message, isSubmitting: false });
      throw error;
    }
  },

  // Set filters
  setFilters: (filters: SupplyFilters) => {
    set({ filters });
  },

  // Clear error
  clearError: () => { set({ error: null }); },

  // Reset store
  reset: () => { set(initialState); },
}));

// Selector hooks for convenience
export const useSupplies = () => useSupplyStore((state) => state.supplies);
export const useCurrentSupply = () => useSupplyStore((state) => state.currentSupply);
export const useSupplyLoading = () => useSupplyStore((state) => state.isLoading);
export const useSupplySubmitting = () => useSupplyStore((state) => state.isSubmitting);
export const useSupplyError = () => useSupplyStore((state) => state.error);

// Computed selectors
export const useLowStockSupplies = () =>
  useSupplyStore((state) =>
    state.supplies.filter((sup) => sup.stockStatus === 'LOW_STOCK')
  );

export const useOutOfStockSupplies = () =>
  useSupplyStore((state) =>
    state.supplies.filter((sup) => sup.stockStatus === 'OUT_OF_STOCK')
  );

export const useActiveSupplies = () =>
  useSupplyStore((state) => state.supplies.filter((sup) => sup.isActive));

export const useSuppliesByCategory = (category: string) =>
  useSupplyStore((state) =>
    state.supplies.filter((sup) => sup.category === category)
  );
