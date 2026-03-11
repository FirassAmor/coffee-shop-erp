import { create } from 'zustand';
import { stockMovementService } from '@/services/inventoryService';
import type {
  StockMovement,
  MovementFilters,
  ItemType,
} from '@/types/inventory';

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface StockMovementState {
  // State
  movements: StockMovement[];
  itemMovements: StockMovement[];
  pagination: Pagination | null;
  isLoading: boolean;
  error: string | null;
  filters: MovementFilters;

  // Actions
  fetchMovements: (restaurantId: string, filters?: MovementFilters) => Promise<void>;
  fetchItemMovements: (itemType: ItemType, itemId: string, limit?: number) => Promise<void>;
  setFilters: (filters: MovementFilters) => void;
  setPage: (page: number) => void;
  clearError: () => void;
  reset: () => void;
}

const initialState = {
  movements: [],
  itemMovements: [],
  pagination: null,
  isLoading: false,
  error: null,
  filters: { page: 1, limit: 20 },
};

export const useStockMovementStore = create<StockMovementState>((set, get) => ({
  ...initialState,

  // Fetch movements with pagination and filters
  fetchMovements: async (restaurantId: string, filters?: MovementFilters) => {
    set({ isLoading: true, error: null });
    try {
      const appliedFilters = filters ?? get().filters;
      const response = await stockMovementService.list(restaurantId, appliedFilters);
      set({
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        movements: response.movements || [],
        pagination: response.pagination,
        isLoading: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch movements';
      set({ error: message, isLoading: false });
    }
  },

  // Fetch movements for a specific item
  fetchItemMovements: async (itemType: ItemType, itemId: string, limit = 20) => {
    set({ isLoading: true, error: null });
    try {
      const movements = await stockMovementService.getByItem(itemType, itemId, limit);
      set({
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        itemMovements: movements || [],
        isLoading: false,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch item movements';
      set({ error: message, isLoading: false });
    }
  },

  // Set filters
  setFilters: (filters: MovementFilters) => {
    set({ filters: { ...get().filters, ...filters, page: 1 } });
  },

  // Set page
  setPage: (page: number) => {
    set((state) => ({
      filters: { ...state.filters, page },
    }));
  },

  // Clear error
  clearError: () => { set({ error: null }); },

  // Reset store
  reset: () => { set(initialState); },
}));

// Selector hooks
export const useMovements = () => useStockMovementStore((state) => state.movements);
export const useItemMovements = () => useStockMovementStore((state) => state.itemMovements);
export const useMovementPagination = () => useStockMovementStore((state) => state.pagination);
export const useMovementLoading = () => useStockMovementStore((state) => state.isLoading);
export const useMovementError = () => useStockMovementStore((state) => state.error);

// Computed selectors
export const useRecentMovements = (limit = 10) =>
  useStockMovementStore((state) => state.movements.slice(0, limit));

export const useMovementsByType = (type: string) =>
  useStockMovementStore((state) =>
    state.movements.filter((m) => m.movementType === type)
  );

export const useMovementsByReason = (reason: string) =>
  useStockMovementStore((state) =>
    state.movements.filter((m) => m.reason === reason)
  );
