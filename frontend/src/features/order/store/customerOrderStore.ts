import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { publicService } from '@/services/publicService';
import { orderService } from '@/services/orderService';
import type {
  Table,
  MenuItem,
  MenuCategory,
  MenuItemOption,
  MenuItemVariant,
} from '@/types';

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

interface CustomerOrderState {
  // Table
  tableInfo: Table | null;
  tableLoading: boolean;
  tableError: string | null;

  // Menu
  categories: (MenuCategory & { items: MenuItem[] })[];
  menuLoading: boolean;
  activeCategory: string;

  // Cart (persisted)
  cart: CustomerCartItem[];

  // Order
  isPlacingOrder: boolean;
  orderPlaced: boolean;
  placedOrderId: string | null;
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
  resetOrder: () => void;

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

      categories: [],
      menuLoading: false,
      activeCategory: '',

      cart: [],

      isPlacingOrder: false,
      orderPlaced: false,
      placedOrderId: null,
      orderError: null,

      loadTable: async (tableId: string) => {
        set({ tableLoading: true, tableError: null });
        try {
          const response = await publicService.getTableByQRCode(tableId);
          if (response.table.status === 'out_of_service') {
            set({
              tableError: 'This table is currently unavailable. Please ask a staff member for assistance.',
              tableLoading: false,
            });
            return;
          }
          set({ tableInfo: response.table, tableLoading: false });
        } catch (err) {
          set({
            tableError:
              err instanceof Error ? err.message : 'Failed to load table',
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
            tableError:
              err instanceof Error ? err.message : 'Failed to load menu',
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
              options.some(
                (o) => o.option.id === so.option.id && o.quantity === so.quantity
              )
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
        const { tableInfo, cart } = get();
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

          const order = await orderService.create({
            restaurantId: tableInfo.restaurantId,
            tableId: tableInfo.id,
            type: 'dine_in',
            customerName,
            notes,
            items,
          });

          set({
            isPlacingOrder: false,
            orderPlaced: true,
            placedOrderId: order.id,
            cart: [],
          });

          return order.id;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Failed to place order';
          set({ isPlacingOrder: false, orderError: message });
          throw err;
        }
      },

      resetOrder: () => {
        set({
          orderPlaced: false,
          placedOrderId: null,
          orderError: null,
        });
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
      partialize: (state) => ({ cart: state.cart }),
    }
  )
);
