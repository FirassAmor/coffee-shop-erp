/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useTableStore } from './tableStore';
import { tableService } from '@/services/tableService';
import type { Table, OccupancyStats } from '@/types';

// Mock the service
vi.mock('@/services/tableService', () => ({
  tableService: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    updateStatus: vi.fn(),
    occupyTable: vi.fn(),
    releaseTable: vi.fn(),
    markClean: vi.fn(),
    markForCleaning: vi.fn(),
    startSession: vi.fn(),
    endSession: vi.fn(),
    getSessions: vi.fn(),
    getStats: vi.fn(),
    getByQRCode: vi.fn(),
    downloadQRCode: vi.fn(),
    downloadAllQRCodes: vi.fn(),
  },
}));

// ============================================================================
// Test Data Factories
// ============================================================================

const createMockTable = (overrides: Partial<Table> = {}): Table => ({
  id: 'table-1',
  restaurantId: 'rest-1',
  tableNumber: 1,
  qrCode: 'qr-abc',
  capacity: 4,
  status: 'available',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockStats = (overrides: Partial<OccupancyStats> = {}): OccupancyStats => ({
  totalTables: 10,
  occupiedTables: 3,
  availableTables: 5,
  reservedTables: 1,
  cleaningTables: 1,
  outOfServiceTables: 0,
  occupancyRate: 30,
  avgSessionMinutes: 45,
  ...overrides,
});

// ============================================================================
// Tests
// ============================================================================

describe('useTableStore', () => {
  beforeEach(() => {
    useTableStore.getState().reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================================================
  // Initial State
  // ==========================================================================

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useTableStore.getState();

      expect(state.tables).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.selectedTable).toBeNull();
      expect(state.occupancyStats).toBeNull();
      expect(state.statsLoading).toBe(false);
      expect(state.filters).toEqual({});
      expect(state.isDownloading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.total).toBe(0);
    });
  });

  // ==========================================================================
  // CRUD Actions
  // ==========================================================================

  describe('fetchTables', () => {
    it('should fetch tables successfully', async () => {
      const mockTables = [createMockTable(), createMockTable({ id: 'table-2', tableNumber: 2 })];
      vi.mocked(tableService.list).mockResolvedValue({
        tables: mockTables,
        total: 2,
      });

      await useTableStore.getState().fetchTables('rest-1');

      const state = useTableStore.getState();
      expect(state.tables).toEqual(mockTables);
      expect(state.total).toBe(2);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });

    it('should pass filters to service', async () => {
      vi.mocked(tableService.list).mockResolvedValue({ tables: [], total: 0 });

      useTableStore.setState({ filters: { status: 'occupied', section: 'patio' } });
      await useTableStore.getState().fetchTables('rest-1');

      expect(tableService.list).toHaveBeenCalledWith({
        restaurantId: 'rest-1',
        status: 'occupied',
        section: 'patio',
      });
    });

    it('should handle fetch error', async () => {
      vi.mocked(tableService.list).mockRejectedValue(new Error('Network error'));

      await useTableStore.getState().fetchTables('rest-1');

      const state = useTableStore.getState();
      expect(state.tables).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe('Network error');
    });
  });

  describe('createTable', () => {
    it('should create table and add to list', async () => {
      const newTable = createMockTable({ id: 'table-new' });
      vi.mocked(tableService.create).mockResolvedValue({ table: newTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      const result = await useTableStore.getState().createTable({
        restaurantId: 'rest-1',
        tableNumber: 1,
        capacity: 4,
      });

      expect(result).toEqual(newTable);
      expect(useTableStore.getState().tables).toContainEqual(newTable);
      expect(useTableStore.getState().total).toBe(1);
    });

    it('should handle create error', async () => {
      vi.mocked(tableService.create).mockRejectedValue(new Error('Duplicate table number'));

      await expect(
        useTableStore.getState().createTable({
          restaurantId: 'rest-1',
          tableNumber: 1,
          capacity: 4,
        })
      ).rejects.toThrow('Duplicate table number');

      expect(useTableStore.getState().error).toBe('Duplicate table number');
    });
  });

  describe('updateTable', () => {
    it('should update table with optimistic update', async () => {
      const table = createMockTable();
      const updatedTable = { ...table, capacity: 6 };
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.update).mockResolvedValue({ table: updatedTable });

      await useTableStore.getState().updateTable('table-1', { capacity: 6 });

      expect(useTableStore.getState().tables[0]!.capacity).toBe(6);
    });

    it('should rollback on update error', async () => {
      const table = createMockTable({ capacity: 4 });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.update).mockRejectedValue(new Error('Update failed'));

      await expect(
        useTableStore.getState().updateTable('table-1', { capacity: 8 })
      ).rejects.toThrow('Update failed');

      // Should rollback to original
      expect(useTableStore.getState().tables[0]!.capacity).toBe(4);
    });

    it('should update selectedTable if it matches', async () => {
      const table = createMockTable();
      const updatedTable = { ...table, capacity: 6 };
      useTableStore.setState({ tables: [table], selectedTable: table });

      vi.mocked(tableService.update).mockResolvedValue({ table: updatedTable });

      await useTableStore.getState().updateTable('table-1', { capacity: 6 });

      expect(useTableStore.getState().selectedTable?.capacity).toBe(6);
    });
  });

  describe('deleteTable', () => {
    it('should delete table with optimistic update', async () => {
      const table = createMockTable();
      useTableStore.setState({ tables: [table], total: 1 });

      vi.mocked(tableService.delete).mockResolvedValue(undefined);
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().deleteTable('table-1');

      expect(useTableStore.getState().tables).toHaveLength(0);
      expect(useTableStore.getState().total).toBe(0);
    });

    it('should rollback on delete error', async () => {
      const table = createMockTable();
      useTableStore.setState({ tables: [table], total: 1 });

      vi.mocked(tableService.delete).mockRejectedValue(new Error('Delete failed'));

      await expect(
        useTableStore.getState().deleteTable('table-1')
      ).rejects.toThrow('Delete failed');

      // Should rollback
      expect(useTableStore.getState().tables).toHaveLength(1);
      expect(useTableStore.getState().total).toBe(1);
    });

    it('should clear selectedTable if it matches deleted table', async () => {
      const table = createMockTable();
      useTableStore.setState({ tables: [table], total: 1, selectedTable: table });

      vi.mocked(tableService.delete).mockResolvedValue(undefined);
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().deleteTable('table-1');

      expect(useTableStore.getState().selectedTable).toBeNull();
    });
  });

  // ==========================================================================
  // Status Management
  // ==========================================================================

  describe('updateTableStatus', () => {
    it('should optimistically update status', async () => {
      const table = createMockTable({ status: 'available' });
      const updatedTable = { ...table, status: 'occupied' as const };
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.updateStatus).mockResolvedValue({ table: updatedTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().updateTableStatus('table-1', 'occupied');

      expect(useTableStore.getState().tables[0]!.status).toBe('occupied');
    });

    it('should rollback on status update error', async () => {
      const table = createMockTable({ status: 'available' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.updateStatus).mockRejectedValue(
        new Error('Invalid transition')
      );

      await expect(
        useTableStore.getState().updateTableStatus('table-1', 'cleaning')
      ).rejects.toThrow('Invalid transition');

      // Should rollback to original status
      expect(useTableStore.getState().tables[0]!.status).toBe('available');
    });
  });

  describe('markTableAsClean', () => {
    it('should optimistically mark as clean', async () => {
      const table = createMockTable({ status: 'cleaning', occupiedBy: 'John' });
      const cleanTable = createMockTable({ status: 'available' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.markClean).mockResolvedValue({ table: cleanTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().markTableAsClean('table-1');

      const result = useTableStore.getState().tables[0]!;
      expect(result.status).toBe('available');
      expect(result.occupiedBy).toBeUndefined();
      expect(result.currentOrderId).toBeUndefined();
    });

    it('should rollback on mark clean error', async () => {
      const table = createMockTable({ status: 'cleaning' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.markClean).mockRejectedValue(new Error('Failed'));

      await expect(
        useTableStore.getState().markTableAsClean('table-1')
      ).rejects.toThrow('Failed');

      expect(useTableStore.getState().tables[0]!.status).toBe('cleaning');
    });
  });

  describe('markTableForCleaning', () => {
    it('should optimistically mark for cleaning', async () => {
      const table = createMockTable({ status: 'occupied' });
      const cleaningTable = createMockTable({ status: 'cleaning' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.markForCleaning).mockResolvedValue({ table: cleaningTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().markTableForCleaning('table-1');

      expect(useTableStore.getState().tables[0]!.status).toBe('cleaning');
    });
  });

  describe('occupyTable', () => {
    it('should optimistically occupy table', async () => {
      const table = createMockTable({ status: 'available' });
      const occupiedTable = createMockTable({ status: 'occupied', occupiedBy: 'Staff' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.occupyTable).mockResolvedValue({ table: occupiedTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().occupyTable('table-1', {
        occupiedBy: 'Staff',
        partySize: 2,
      });

      expect(useTableStore.getState().tables[0]!.status).toBe('occupied');
    });

    it('should rollback on occupy error', async () => {
      const table = createMockTable({ status: 'available' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.occupyTable).mockRejectedValue(new Error('Table not available'));

      await expect(
        useTableStore.getState().occupyTable('table-1')
      ).rejects.toThrow('Table not available');

      expect(useTableStore.getState().tables[0]!.status).toBe('available');
    });
  });

  describe('releaseTable', () => {
    it('should optimistically release table to cleaning', async () => {
      const table = createMockTable({ status: 'occupied', occupiedBy: 'John', currentOrderId: 'ord-1' });
      const releasedTable = createMockTable({ status: 'cleaning' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.releaseTable).mockResolvedValue({ table: releasedTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().releaseTable('table-1', { needsCleaning: true });

      const result = useTableStore.getState().tables[0]!;
      expect(result.status).toBe('cleaning');
    });

    it('should release to available when no cleaning needed', async () => {
      const table = createMockTable({ status: 'occupied' });
      const releasedTable = createMockTable({ status: 'available' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.releaseTable).mockResolvedValue({ table: releasedTable });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      await useTableStore.getState().releaseTable('table-1', { needsCleaning: false });

      expect(useTableStore.getState().tables[0]!.status).toBe('available');
    });

    it('should rollback on release error', async () => {
      const table = createMockTable({ status: 'occupied' });
      useTableStore.setState({ tables: [table] });

      vi.mocked(tableService.releaseTable).mockRejectedValue(new Error('Not occupied'));

      await expect(
        useTableStore.getState().releaseTable('table-1')
      ).rejects.toThrow('Not occupied');

      expect(useTableStore.getState().tables[0]!.status).toBe('occupied');
    });
  });

  // ==========================================================================
  // Analytics
  // ==========================================================================

  describe('fetchStats', () => {
    it('should fetch stats successfully', async () => {
      const mockStats = createMockStats();
      vi.mocked(tableService.getStats).mockResolvedValue(mockStats);

      await useTableStore.getState().fetchStats();

      const state = useTableStore.getState();
      expect(state.occupancyStats).toEqual(mockStats);
      expect(state.statsLoading).toBe(false);
    });

    it('should handle stats error', async () => {
      vi.mocked(tableService.getStats).mockRejectedValue(new Error('Failed'));

      await useTableStore.getState().fetchStats();

      expect(useTableStore.getState().statsLoading).toBe(false);
      expect(useTableStore.getState().error).toBe('Failed');
    });
  });

  // ==========================================================================
  // Filters and Selection
  // ==========================================================================

  describe('setFilters', () => {
    it('should set filters', () => {
      useTableStore.getState().setFilters({ status: 'occupied' });

      expect(useTableStore.getState().filters).toEqual({ status: 'occupied' });
    });
  });

  describe('setSelectedTable', () => {
    it('should set selected table', () => {
      const table = createMockTable();
      useTableStore.getState().setSelectedTable(table);

      expect(useTableStore.getState().selectedTable).toEqual(table);
    });

    it('should clear selected table', () => {
      useTableStore.setState({ selectedTable: createMockTable() });
      useTableStore.getState().setSelectedTable(null);

      expect(useTableStore.getState().selectedTable).toBeNull();
    });
  });

  // ==========================================================================
  // Polling
  // ==========================================================================

  describe('Polling', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      useTableStore.getState().stopPolling();
      vi.useRealTimers();
    });

    it('should start and stop polling', () => {
      vi.mocked(tableService.list).mockResolvedValue({ tables: [], total: 0 });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      useTableStore.getState().startPolling('rest-1', 5000);

      // Advance by one interval
      vi.advanceTimersByTime(5000);
      expect(tableService.list).toHaveBeenCalled();

      // Stop polling
      useTableStore.getState().stopPolling();

      vi.clearAllMocks();
      vi.advanceTimersByTime(5000);
      expect(tableService.list).not.toHaveBeenCalled();
    });

    it('should stop existing polling before starting new', () => {
      vi.mocked(tableService.list).mockResolvedValue({ tables: [], total: 0 });
      vi.mocked(tableService.getStats).mockResolvedValue(createMockStats());

      useTableStore.getState().startPolling('rest-1', 5000);
      useTableStore.getState().startPolling('rest-2', 10000);

      vi.clearAllMocks();
      vi.advanceTimersByTime(10000);

      // Should only poll once (the new interval)
      expect(tableService.list).toHaveBeenCalledTimes(1);
    });
  });

  // ==========================================================================
  // Utility
  // ==========================================================================

  describe('Utility Actions', () => {
    it('should clear error', () => {
      useTableStore.setState({ error: 'Some error' });
      useTableStore.getState().clearError();

      expect(useTableStore.getState().error).toBeNull();
    });

    it('should reset store to initial state', () => {
      useTableStore.setState({
        tables: [createMockTable()],
        selectedTable: createMockTable(),
        occupancyStats: createMockStats(),
        error: 'Some error',
        total: 5,
      });

      useTableStore.getState().reset();

      const state = useTableStore.getState();
      expect(state.tables).toEqual([]);
      expect(state.selectedTable).toBeNull();
      expect(state.occupancyStats).toBeNull();
      expect(state.error).toBeNull();
      expect(state.total).toBe(0);
    });
  });
});
