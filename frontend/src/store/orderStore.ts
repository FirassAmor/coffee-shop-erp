import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { orderService } from '@/services/orderService';
import type { Order, OrderStatus } from '@/types';

// ============================================================================
// Filter Types
// ============================================================================

export type OrderFilterStatus = OrderStatus | 'ALL';

export interface OrderFilters {
  status: OrderFilterStatus;
  tableId?: string;
  page: number;
  pageSize: number;
}

// ============================================================================
// State Interface
// ============================================================================

interface OrderState {
  // State
  orders: Order[];
  selectedOrder: Order | null;
  loading: boolean;
  error: string | null;
  totalOrders: number;
  filters: OrderFilters;
  pollingActive: boolean;
  lastFetchedAt: Date | null;
  updatingOrders: Set<string>;

  // Actions
  fetchOrders: (restaurantId: string) => Promise<void>;
  fetchOrderById: (id: string) => Promise<void>;
  updateOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  setSelectedOrder: (order: Order | null) => void;
  setFilters: (filters: Partial<OrderFilters>) => void;
  refreshSelectedOrder: () => Promise<void>;

  // Polling
  startPolling: (restaurantId: string, intervalMs?: number) => void;
  stopPolling: () => void;

  // Helpers
  clearError: () => void;
}

// ============================================================================
// Polling State (module-level to avoid serialization issues)
// ============================================================================

let pollingInterval: ReturnType<typeof setInterval> | null = null;
let pollingRestaurantId: string | null = null;

// ============================================================================
// Store
// ============================================================================

export const useOrderStore = create<OrderState>()(
  devtools(
    (set, get) => ({
      // Initial state
      orders: [],
      selectedOrder: null,
      loading: false,
      error: null,
      totalOrders: 0,
      filters: { status: 'ALL', page: 1, pageSize: 50 },
      pollingActive: false,
      lastFetchedAt: null,
      updatingOrders: new Set(),

      // ====================================================================
      // Fetch Orders
      // ====================================================================

      fetchOrders: async (restaurantId: string) => {
        // Stale loading guard: skip if already fetching
        if (get().loading) return;

        const isFirstLoad = get().orders.length === 0;
        // Only show loading spinner on first load, not on polling refreshes
        if (isFirstLoad) {
          set({ loading: true });
        }
        set({ error: null });

        try {
          const { filters } = get();
          const result = await orderService.list({
            restaurant_id: restaurantId,
            status: filters.status !== 'ALL' ? filters.status : undefined,
            limit: filters.pageSize,
            offset: (filters.page - 1) * filters.pageSize,
          });

          // Always replace entire list -- never merge with old data
          set({
            orders: result.orders,
            totalOrders: result.total,
            loading: false,
            lastFetchedAt: new Date(),
          });

          // If a selected order is open, refresh it from the new list
          const selected = get().selectedOrder;
          if (selected) {
            const refreshed = result.orders.find((o) => o.id === selected.id);
            if (refreshed) {
              set({ selectedOrder: refreshed });
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch orders';
          set({ loading: false, error: message });
        }
      },

      // ====================================================================
      // Fetch Single Order
      // ====================================================================

      fetchOrderById: async (id: string) => {
        try {
          // Always fetch fresh from server -- never use cached version
          const order = await orderService.getById(id);
          set({ selectedOrder: order });

          // Also update in the orders list if present
          set((state) => ({
            orders: state.orders.map((o) => (o.id === id ? order : o)),
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch order';
          set({ error: message });
        }
      },

      // ====================================================================
      // Update Order Status (optimistic)
      // ====================================================================

      updateOrderStatus: async (id: string, status: OrderStatus) => {
        const previous = get().orders;
        const previousSelected = get().selectedOrder;

        // Track updating state
        set((state) => ({
          updatingOrders: new Set(state.updatingOrders).add(id),
        }));

        // Optimistic update
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === id ? { ...o, status } : o
          ),
          selectedOrder:
            state.selectedOrder?.id === id
              ? { ...state.selectedOrder, status }
              : state.selectedOrder,
        }));

        try {
          await orderService.updateStatus(id, status);
        } catch (error) {
          // Rollback on failure
          set({ orders: previous, selectedOrder: previousSelected });
          throw error;
        } finally {
          set((state) => {
            const next = new Set(state.updatingOrders);
            next.delete(id);
            return { updatingOrders: next };
          });
        }
      },

      // ====================================================================
      // Selected Order
      // ====================================================================

      setSelectedOrder: (order: Order | null) => {
        if (order) {
          // When opening an order, set it immediately then fetch fresh data
          set({ selectedOrder: order });
          get().fetchOrderById(order.id);
        } else {
          set({ selectedOrder: null });
        }
      },

      refreshSelectedOrder: async () => {
        const selected = get().selectedOrder;
        if (selected) {
          await get().fetchOrderById(selected.id);
        }
      },

      // ====================================================================
      // Filters
      // ====================================================================

      setFilters: (filters: Partial<OrderFilters>) => {
        set((state) => ({
          filters: { ...state.filters, ...filters, page: 1 },
        }));
        if (pollingRestaurantId) {
          get().fetchOrders(pollingRestaurantId);
        }
      },

      // ====================================================================
      // Polling
      // ====================================================================

      startPolling: (restaurantId: string, intervalMs = 15000) => {
        // Stop any existing polling
        get().stopPolling();

        pollingRestaurantId = restaurantId;

        // Immediate fetch
        get().fetchOrders(restaurantId);

        // Start interval
        pollingInterval = setInterval(() => {
          get().fetchOrders(restaurantId);
        }, intervalMs);

        set({ pollingActive: true });
      },

      stopPolling: () => {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
        }
        pollingRestaurantId = null;
        set({ pollingActive: false });
      },

      // ====================================================================
      // Helpers
      // ====================================================================

      clearError: () => set({ error: null }),
    }),
    { name: 'order-store' }
  )
);
