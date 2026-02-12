import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { tableService } from '@/services/tableService';
import type { Table, TableStatus, TableSession, OccupancyStats } from '@/types';
import type {
  CreateTableRequest,
  UpdateTableRequest,
  OccupyTableRequest,
  ReleaseTableRequest,
} from '@/services/tableService';

// ============================================================================
// Filter Types
// ============================================================================

export interface TableFilters {
  status?: TableStatus;
  section?: string;
  location?: string;
}

// ============================================================================
// State Interface
// ============================================================================

interface TableState {
  // State
  tables: Table[];
  isLoading: boolean;
  selectedTable: Table | null;
  occupancyStats: OccupancyStats | null;
  statsLoading: boolean;
  filters: TableFilters;
  isDownloading: boolean;
  error: string | null;
  total: number;

  // CRUD Actions
  fetchTables: (restaurantId: string) => Promise<void>;
  fetchTable: (id: string) => Promise<void>;
  createTable: (data: CreateTableRequest) => Promise<Table>;
  updateTable: (id: string, data: UpdateTableRequest) => Promise<void>;
  deleteTable: (id: string) => Promise<void>;

  // Status Management
  updateTableStatus: (id: string, status: TableStatus) => Promise<void>;
  occupyTable: (id: string, data?: OccupyTableRequest) => Promise<void>;
  releaseTable: (id: string, data?: ReleaseTableRequest) => Promise<void>;
  markTableAsClean: (id: string) => Promise<void>;
  markTableForCleaning: (id: string) => Promise<void>;

  // Sessions
  startSession: (id: string) => Promise<void>;
  endSession: (id: string) => Promise<void>;
  fetchSessions: (id: string, limit?: number) => Promise<TableSession[]>;

  // Analytics
  fetchStats: () => Promise<void>;

  // QR Codes
  downloadQRCode: (tableId: string, size?: number) => Promise<void>;
  downloadAllQRCodes: (restaurantId: string, size?: number) => Promise<void>;

  // Selections and Filters
  setSelectedTable: (table: Table | null) => void;
  setFilters: (filters: TableFilters) => void;

  // Polling
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;

  // Helpers
  clearError: () => void;
  reset: () => void;
}

// ============================================================================
// Polling State (module-level to avoid serialization issues)
// ============================================================================

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollingRestaurantId: string | null = null;

// ============================================================================
// Store
// ============================================================================

export const useTableStore = create<TableState>()(
  devtools(
    (set, get) => ({
      // Initial state
      tables: [],
      isLoading: false,
      selectedTable: null,
      occupancyStats: null,
      statsLoading: false,
      filters: {},
      isDownloading: false,
      error: null,
      total: 0,

      // ======================================================================
      // CRUD Actions
      // ======================================================================

      fetchTables: async (restaurantId: string) => {
        set({ isLoading: true, error: null });
        try {
          const { filters } = get();
          const response = await tableService.list({
            restaurantId,
            ...filters,
          });
          set({
            tables: response.tables || [],
            total: response.total || 0,
            isLoading: false,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch tables';
          set({ error: message, isLoading: false });
        }
      },

      fetchTable: async (id: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await tableService.get(id);
          set({ selectedTable: response.table, isLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch table';
          set({ error: message, isLoading: false });
        }
      },

      createTable: async (data: CreateTableRequest) => {
        set({ isLoading: true, error: null });
        try {
          const response = await tableService.create(data);
          const newTable = response.table;
          set((state) => ({
            tables: [...state.tables, newTable],
            total: state.total + 1,
            isLoading: false,
          }));
          // Refresh stats after table creation
          get().fetchStats();
          return newTable;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create table';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      updateTable: async (id: string, data: UpdateTableRequest) => {
        // Optimistic update
        const previousTables = get().tables;
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id ? { ...t, ...data } : t
          ),
        }));

        try {
          const response = await tableService.update(id, data);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
        } catch (error) {
          // Rollback on error
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to update table';
          set({ error: message });
          throw error;
        }
      },

      deleteTable: async (id: string) => {
        // Optimistic delete
        const previousTables = get().tables;
        const previousTotal = get().total;

        set((state) => ({
          tables: state.tables.filter((t) => t.id !== id),
          total: state.total - 1,
          selectedTable: state.selectedTable?.id === id ? null : state.selectedTable,
        }));

        try {
          await tableService.delete(id);
          get().fetchStats();
        } catch (error) {
          // Rollback on error
          set({ tables: previousTables, total: previousTotal });
          const message = error instanceof Error ? error.message : 'Failed to delete table';
          set({ error: message });
          throw error;
        }
      },

      // ======================================================================
      // Status Management
      // ======================================================================

      updateTableStatus: async (id: string, status: TableStatus) => {
        // Optimistic update
        const previousTables = get().tables;
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id ? { ...t, status } : t
          ),
        }));

        try {
          const response = await tableService.updateStatus(id, status);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
          get().fetchStats();
        } catch (error) {
          // Rollback on error
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to update status';
          set({ error: message });
          throw error;
        }
      },

      occupyTable: async (id: string, data: OccupyTableRequest = {}) => {
        // Optimistic update
        const previousTables = get().tables;
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id ? { ...t, status: 'occupied' as TableStatus } : t
          ),
        }));

        try {
          const response = await tableService.occupyTable(id, data);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
          get().fetchStats();
        } catch (error) {
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to occupy table';
          set({ error: message });
          throw error;
        }
      },

      releaseTable: async (id: string, data: ReleaseTableRequest = {}) => {
        // Optimistic update — assume cleaning needed
        const previousTables = get().tables;
        const targetStatus = data.needsCleaning === false ? 'available' : 'cleaning';
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: targetStatus as TableStatus,
                  currentOrderId: undefined,
                  occupiedAt: undefined,
                  occupiedBy: undefined,
                }
              : t
          ),
        }));

        try {
          const response = await tableService.releaseTable(id, data);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
          get().fetchStats();
        } catch (error) {
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to release table';
          set({ error: message });
          throw error;
        }
      },

      markTableAsClean: async (id: string) => {
        // Optimistic update
        const previousTables = get().tables;
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id
              ? {
                  ...t,
                  status: 'available' as TableStatus,
                  currentOrderId: undefined,
                  occupiedAt: undefined,
                  occupiedBy: undefined,
                }
              : t
          ),
        }));

        try {
          const response = await tableService.markClean(id);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
          get().fetchStats();
        } catch (error) {
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to mark table as clean';
          set({ error: message });
          throw error;
        }
      },

      markTableForCleaning: async (id: string) => {
        // Optimistic update
        const previousTables = get().tables;
        set((state) => ({
          tables: state.tables.map((t) =>
            t.id === id ? { ...t, status: 'cleaning' as TableStatus } : t
          ),
        }));

        try {
          const response = await tableService.markForCleaning(id);
          set((state) => ({
            tables: state.tables.map((t) =>
              t.id === id ? response.table : t
            ),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
          }));
          get().fetchStats();
        } catch (error) {
          set({ tables: previousTables });
          const message = error instanceof Error ? error.message : 'Failed to mark for cleaning';
          set({ error: message });
          throw error;
        }
      },

      // ======================================================================
      // Sessions
      // ======================================================================

      startSession: async (id: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await tableService.startSession(id);
          set((state) => ({
            tables: state.tables.map((t) => (t.id === id ? response.table : t)),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
            isLoading: false,
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to start session';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      endSession: async (id: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await tableService.endSession(id);
          set((state) => ({
            tables: state.tables.map((t) => (t.id === id ? response.table : t)),
            selectedTable:
              state.selectedTable?.id === id ? response.table : state.selectedTable,
            isLoading: false,
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to end session';
          set({ error: message, isLoading: false });
          throw error;
        }
      },

      fetchSessions: async (id: string, limit = 20) => {
        const response = await tableService.getSessions(id, limit);
        return response.sessions;
      },

      // ======================================================================
      // Analytics
      // ======================================================================

      fetchStats: async () => {
        set({ statsLoading: true });
        try {
          const stats = await tableService.getStats();
          set({ occupancyStats: stats, statsLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch stats';
          set({ error: message, statsLoading: false });
        }
      },

      // ======================================================================
      // QR Codes
      // ======================================================================

      downloadQRCode: async (tableId: string, size?: number) => {
        set({ isDownloading: true, error: null });
        try {
          await tableService.downloadQRCode(tableId, size);
          set({ isDownloading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to download QR code';
          set({ error: message, isDownloading: false });
          throw error;
        }
      },

      downloadAllQRCodes: async (restaurantId: string, size?: number) => {
        set({ isDownloading: true, error: null });
        try {
          await tableService.downloadAllQRCodes(restaurantId, size);
          set({ isDownloading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to download QR codes';
          set({ error: message, isDownloading: false });
          throw error;
        }
      },

      // ======================================================================
      // Selections and Filters
      // ======================================================================

      setSelectedTable: (table: Table | null) => {
        set({ selectedTable: table });
      },

      setFilters: (filters: TableFilters) => {
        set({ filters });
      },

      // ======================================================================
      // Polling
      // ======================================================================

      startPolling: (restaurantId: string, intervalMs = 30000) => {
        // Stop existing polling
        get().stopPolling();
        pollingRestaurantId = restaurantId;

        // Start new polling
        pollingInterval = setInterval(() => {
          get().fetchTables(restaurantId);
          get().fetchStats();
        }, intervalMs);
      },

      stopPolling: () => {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
          pollingRestaurantId = null;
        }
      },

      // ======================================================================
      // Helpers
      // ======================================================================

      clearError: () => set({ error: null }),

      reset: () => {
        get().stopPolling();
        set({
          tables: [],
          isLoading: false,
          selectedTable: null,
          occupancyStats: null,
          statsLoading: false,
          filters: {},
          isDownloading: false,
          error: null,
          total: 0,
        });
      },
    }),
    { name: 'table-store' }
  )
);

// ============================================================================
// Selector Hooks
// ============================================================================

export const useTables = () => useTableStore((state) => state.tables);
export const useSelectedTable = () => useTableStore((state) => state.selectedTable);
export const useTableLoading = () => useTableStore((state) => state.isLoading);
export const useTableDownloading = () => useTableStore((state) => state.isDownloading);
export const useTableError = () => useTableStore((state) => state.error);
export const useOccupancyStats = () => useTableStore((state) => state.occupancyStats);
export const useStatsLoading = () => useTableStore((state) => state.statsLoading);

// Filtered table selectors
export const useTablesByStatus = (status: TableStatus) =>
  useTableStore((state) => state.tables.filter((t) => t.status === status));

export const useAvailableTables = () =>
  useTableStore((state) => state.tables.filter((t) => t.status === 'available'));

export const useOccupiedTables = () =>
  useTableStore((state) => state.tables.filter((t) => t.status === 'occupied'));

export const useCleaningTables = () =>
  useTableStore((state) => state.tables.filter((t) => t.status === 'cleaning'));
