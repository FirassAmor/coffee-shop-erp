import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { publicService } from '@/services/publicService';
import type { OrderStatus, PlacedOrder, PlacedOrderItem } from '../types';
import { orderService } from '@/services/orderService';
import type { Table, MenuItem, MenuCategory, MenuItemOption, MenuItemVariant } from '@/types';

export interface CustomerCartItemOption {
  option: MenuItemOption;
  quantity: number;
}

export interface CustomerCartItem {
  menuItem: MenuItem;
  quantity: number;
  variant?: MenuItemVariant;
  selectedOptions: CustomerCartItemOption[];
  notes?: string;
}

export type { OrderStatus, PlacedOrder, PlacedOrderItem } from '../types';

export interface CustomerOrderState {
  // Table
  tableInfo: Table | null;
  tableLoading: boolean;
  tableError: string | null;

  // Visit session — NOT persisted; lives only in memory for the current tab.
  // Cleared automatically when the tab is closed or the user navigates away.
  visitToken: string | null;
  visitSessionExpired: boolean;

  // Menu
  categories: (MenuCategory & { items: MenuItem[] })[];
  menuLoading: boolean;
  activeCategory: string;

  // Cart (persisted)
  cart: CustomerCartItem[];

  // Placed orders (persisted) — all orders in this session
  placedOrders: PlacedOrder[];

  // Order placement
  isPlacingOrder: boolean;
  orderError: string | null;

  // Actions
  loadTable: (tableId: string) => Promise<void>;
  loadMenu: (slug: string) => Promise<void>;
  setActiveCategory: (categoryId: string) => void;
  addToCart: (
    item: MenuItem,
    quantity: number,
    variant?: MenuItemVariant,
    options?: CustomerCartItemOption[],
    notes?: string
  ) => void;
  removeFromCart: (index: number) => void;
  updateQuantity: (index: number, quantity: number) => void;
  clearCart: () => void;
  placeOrder: (customerName?: string, notes?: string) => Promise<string>;
  fetchOrderStatus: (orderId: string) => Promise<void>;
  requestBillForOrder: (orderId: string) => Promise<void>;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  dismissSessionExpired: () => void;

  // Computed
  getCartCount: () => number;
  getCartTotal: () => number;
}

export const useCustomerOrderStore = create<CustomerOrderState>()(
  persist(
    (set, get) => ({
      tableInfo: null,
      tableLoading: false,
      tableError: null,

      visitToken: null,
      visitSessionExpired: false,

      categories: [],
      menuLoading: false,
      activeCategory: '',

      cart: [],
      placedOrders: [],

      isPlacingOrder: false,
      orderError: null,

      loadTable: async (tableId: string) => {
        set({ tableLoading: true, tableError: null, visitSessionExpired: false });
        try {
          const response = await publicService.getTableByQRCode(tableId);
          if (response.table.status === 'out_of_service') {
            set({
              tableError:
                'This table is currently unavailable. Please ask a staff member for assistance.',
              tableLoading: false,
            });
            return;
          }
          if (response.table.status === 'cleaning') {
            set({
              tableError: 'This table is being cleaned. Please wait a moment before ordering.',
              tableLoading: false,
            });
            return;
          }
          // If switching to a different table, wipe the previous session's cart and orders
          const currentTableId = get().tableInfo?.id;
          if (currentTableId && currentTableId !== response.table.id) {
            set({ cart: [], placedOrders: [] });
          }
          set({
            tableInfo: response.table,
            tableLoading: false,
            // Store the visit token in volatile memory only (not persisted)
            visitToken: response.visitToken ?? null,
          });
        } catch (err) {
          set({
            tableError: err instanceof Error ? err.message : 'Failed to load table',
            tableLoading: false,
          });
        }
      },

      loadMenu: async (slug: string) => {
        set({ menuLoading: true });
        try {
          const response = await publicService.getPublicMenu(slug);
          const cats = response.categories;
          const firstCat = cats[0];
          set({
            categories: cats,
            menuLoading: false,
            activeCategory: firstCat ? firstCat.id : '',
          });
        } catch (err) {
          set({
            tableError: err instanceof Error ? err.message : 'Failed to load menu',
            menuLoading: false,
          });
        }
      },

      setActiveCategory: (categoryId: string) => {
        set({ activeCategory: categoryId });
      },

      addToCart: (item, quantity, variant, options = [], notes) => {
        set((state) => {
          const existingIndex = state.cart.findIndex((ci) => {
            if (ci.menuItem.id !== item.id) {
              return false;
            }
            if (ci.variant?.id !== variant?.id) {
              return false;
            }
            if (ci.selectedOptions.length !== options.length) {
              return false;
            }
            return ci.selectedOptions.every((so) =>
              options.some((o) => o.option.id === so.option.id && o.quantity === so.quantity)
            );
          });

          if (existingIndex >= 0) {
            const updatedCart = [...state.cart];
            const existing = updatedCart[existingIndex];
            if (existing) {
              existing.quantity += quantity;
            }
            return { cart: updatedCart };
          }

          const newItem: CustomerCartItem = {
            menuItem: item,
            quantity,
            variant,
            selectedOptions: options,
            notes,
          };
          return { cart: [...state.cart, newItem] };
        });
      },

      removeFromCart: (index: number) => {
        set((state) => ({
          cart: state.cart.filter((_, i) => i !== index),
        }));
      },

      updateQuantity: (index: number, quantity: number) => {
        set((state) => {
          if (quantity <= 0) {
            return { cart: state.cart.filter((_, i) => i !== index) };
          }
          const updatedCart = [...state.cart];
          const item = updatedCart[index];
          if (item) {
            item.quantity = quantity;
          }
          return { cart: updatedCart };
        });
      },

      clearCart: () => {
        set({ cart: [] });
      },

      placeOrder: async (customerName?: string, notes?: string) => {
        const { tableInfo, cart, visitToken } = get();
        if (!tableInfo || cart.length === 0) {
          throw new Error('No table or cart is empty');
        }

        set({ isPlacingOrder: true, orderError: null });

        try {
          const items = cart.map((ci) => ({
            menuItemId: ci.menuItem.id,
            variantId: ci.variant?.id,
            quantity: ci.quantity,
            notes: ci.notes,
            options: ci.selectedOptions.map((so) => ({
              optionId: so.option.id,
              quantity: so.quantity,
            })),
          }));

          const order = await orderService.create(
            {
              restaurantId: tableInfo.restaurantId,
              tableId: tableInfo.id,
              type: 'dine_in',
              customerName,
              notes,
              items,
            },
            visitToken ?? undefined
          );

          // Build PlacedOrder summary from current cart
          const placedItems: PlacedOrderItem[] = cart.map((ci) => {
            let unitPrice = ci.menuItem.price;
            if (ci.variant) {
              unitPrice += ci.variant.priceModifier;
            }
            const optionsPrice = ci.selectedOptions.reduce(
              (s, so) => s + so.option.priceModifier * so.quantity,
              0
            );
            return {
              name: ci.menuItem.name,
              quantity: ci.quantity,
              variant: ci.variant?.name,
              options: ci.selectedOptions.map((so) => so.option.name),
              total: (unitPrice + optionsPrice) * ci.quantity,
            };
          });

          const total = placedItems.reduce((s, i) => s + i.total, 0);

          const placedOrder: PlacedOrder = {
            id: order.id,
            items: placedItems,
            total,
            customerName,
            notes,
            placedAt: new Date().toISOString(),
            status: 'pending',
            billRequested: false,
            billAcknowledged: false,
          };

          set((state) => ({
            isPlacingOrder: false,
            cart: [],
            placedOrders: [...state.placedOrders, placedOrder],
          }));

          return order.id;
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Failed to place order';
          // Detect visit-session errors returned by the backend (HTTP 401).
          // We extract the code from the Axios error response body when available.
          const responseData = (err as { response?: { data?: { error?: { code?: string } } } })
            ?.response?.data?.error;
          const isSessionError =
            responseData?.code === 'VISIT_SESSION_EXPIRED' ||
            responseData?.code === 'VISIT_SESSION_NOT_FOUND' ||
            responseData?.code === 'VISIT_TOKEN_REQUIRED';
          if (isSessionError) {
            set({
              isPlacingOrder: false,
              orderError: message,
              visitSessionExpired: true,
              visitToken: null,
            });
          } else {
            set({ isPlacingOrder: false, orderError: message });
          }
          throw err;
        }
      },

      dismissSessionExpired: () => {
        set({ visitSessionExpired: false });
      },

      fetchOrderStatus: async (orderId: string) => {
        try {
          const [statusRes, billRes] = await Promise.all([
            publicService.getOrderStatus(orderId),
            publicService.getBillStatus(orderId),
          ]);
          set((state) => ({
            placedOrders: state.placedOrders.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    status: statusRes.status as OrderStatus,
                    billRequested: billRes.billRequested,
                    billAcknowledged: billRes.billAcknowledged,
                  }
                : o
            ),
          }));
        } catch {
          // silently ignore poll errors
        }
      },

      requestBillForOrder: async (orderId: string) => {
        // Optimistic update
        set((state) => ({
          placedOrders: state.placedOrders.map((o) =>
            o.id === orderId ? { ...o, billRequested: true } : o
          ),
        }));
        try {
          await publicService.requestBill(orderId);
        } catch {
          // Rollback on failure
          set((state) => ({
            placedOrders: state.placedOrders.map((o) =>
              o.id === orderId ? { ...o, billRequested: false } : o
            ),
          }));
          throw new Error('Failed to request bill');
        }
      },

      cancelOrder: async (orderId: string, reason?: string) => {
        // Save previous status so rollback restores the correct state
        const previousStatus =
          get().placedOrders.find((o) => o.id === orderId)?.status ?? 'pending';

        // Customers can cancel pending or confirmed orders (not yet started preparing)
        if (previousStatus !== 'pending' && previousStatus !== 'confirmed') {
          throw new Error('Order cannot be cancelled in its current status');
        }

        // Optimistic update
        set((state) => ({
          placedOrders: state.placedOrders.map((o) =>
            o.id === orderId ? { ...o, status: 'cancelled' as OrderStatus } : o
          ),
        }));
        try {
          await publicService.cancelOrder(orderId, reason);
        } catch {
          // Rollback to the actual previous status (not always 'pending')
          set((state) => ({
            placedOrders: state.placedOrders.map((o) =>
              o.id === orderId ? { ...o, status: previousStatus } : o
            ),
          }));
          throw new Error('Failed to cancel order');
        }
      },

      getCartCount: () => {
        return get().cart.reduce((sum, item) => sum + item.quantity, 0);
      },

      getCartTotal: () => {
        return get().cart.reduce((sum, item) => {
          let itemPrice = item.menuItem.price;
          if (item.variant) {
            itemPrice += item.variant.priceModifier;
          }
          const optionsPrice = item.selectedOptions.reduce(
            (optSum, so) => optSum + so.option.priceModifier * so.quantity,
            0
          );
          return sum + (itemPrice + optionsPrice) * item.quantity;
        }, 0);
      },
    }),
    {
      name: 'customer-order-storage',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        cart: state.cart,
        tableInfo: state.tableInfo,
        placedOrders: state.placedOrders,
      }),
    }
  )
);

export interface CustomerCartItemOption {
  option: MenuItemOption;
  quantity: number;
}

export interface CustomerCartItem {
  menuItem: MenuItem;
  quantity: number;
  variant?: MenuItemVariant;
  selectedOptions: CustomerCartItemOption[];
  notes?: string;
}
