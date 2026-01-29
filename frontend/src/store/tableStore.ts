import { create } from 'zustand';
import { tableService } from '@/services/tableService';
import type { Table, TableStatus } from '@/types';

interface TableState {
  // State
  tables: Table[];
  currentTable: Table | null;
  isLoading: boolean;
  isDownloading: boolean;
  error: string | null;
  total: number;

  // Actions
  fetchTables: (restaurantId: string) => Promise<void>;
  fetchTable: (id: string) => Promise<void>;
  createTable: (restaurantId: string, tableNumber: number, capacity: number) => Promise<Table>;
  updateTable: (id: string, data: { tableNumber?: number; capacity?: number }) => Promise<void>;
  deleteTable: (id: string) => Promise<void>;
  updateStatus: (id: string, status: TableStatus) => Promise<void>;
  startSession: (id: string) => Promise<void>;
  endSession: (id: string) => Promise<void>;
  downloadQRCode: (tableId: string, size?: number) => Promise<void>;
  downloadAllQRCodes: (restaurantId: string, size?: number) => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

export const useTableStore = create<TableState>((set) => ({
  // Initial state
  tables: [],
  currentTable: null,
  isLoading: false,
  isDownloading: false,
  error: null,
  total: 0,

  // Fetch all tables for a restaurant
  fetchTables: async (restaurantId: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.list({ restaurantId });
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

  // Fetch a single table
  fetchTable: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.get(id);
      set({ currentTable: response.table, isLoading: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch table';
      set({ error: message, isLoading: false });
    }
  },

  // Create a new table
  createTable: async (restaurantId: string, tableNumber: number, capacity: number) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.create({
        restaurantId,
        tableNumber,
        capacity,
      });
      const newTable = response.table;
      set((state) => ({
        tables: [...state.tables, newTable],
        total: state.total + 1,
        isLoading: false,
      }));
      return newTable;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create table';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Update a table
  updateTable: async (id: string, data: { tableNumber?: number; capacity?: number }) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.update(id, data);
      set((state) => ({
        tables: state.tables.map((t) => (t.id === id ? response.table : t)),
        currentTable: state.currentTable?.id === id ? response.table : state.currentTable,
        isLoading: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update table';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Delete a table
  deleteTable: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await tableService.delete(id);
      set((state) => ({
        tables: state.tables.filter((t) => t.id !== id),
        total: state.total - 1,
        currentTable: state.currentTable?.id === id ? null : state.currentTable,
        isLoading: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete table';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Update table status
  updateStatus: async (id: string, status: TableStatus) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.updateStatus(id, status);
      set((state) => ({
        tables: state.tables.map((t) => (t.id === id ? response.table : t)),
        currentTable: state.currentTable?.id === id ? response.table : state.currentTable,
        isLoading: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update table status';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Start a table session
  startSession: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.startSession(id);
      set((state) => ({
        tables: state.tables.map((t) => (t.id === id ? response.table : t)),
        currentTable: state.currentTable?.id === id ? response.table : state.currentTable,
        isLoading: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start session';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // End a table session
  endSession: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await tableService.endSession(id);
      set((state) => ({
        tables: state.tables.map((t) => (t.id === id ? response.table : t)),
        currentTable: state.currentTable?.id === id ? response.table : state.currentTable,
        isLoading: false,
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to end session';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Download QR code for a single table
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

  // Download all QR codes for a restaurant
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

  // Clear error
  clearError: () => set({ error: null }),

  // Reset store
  reset: () =>
    set({
      tables: [],
      currentTable: null,
      isLoading: false,
      isDownloading: false,
      error: null,
      total: 0,
    }),
}));

// Selector hooks
export const useTables = () => useTableStore((state) => state.tables);
export const useCurrentTable = () => useTableStore((state) => state.currentTable);
export const useTableLoading = () => useTableStore((state) => state.isLoading);
export const useTableDownloading = () => useTableStore((state) => state.isDownloading);
export const useTableError = () => useTableStore((state) => state.error);
