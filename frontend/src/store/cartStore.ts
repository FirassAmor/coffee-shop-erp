import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import type { CartItem, MenuItem, MenuItemVariant, MenuItemOption } from '@/types';

interface CartState {
  restaurantId: string | null;
  tableId: string | null;
  items: CartItem[];

  // Actions
  setRestaurant: (restaurantId: string, tableId?: string) => void;
  addItem: (
    menuItem: MenuItem,
    quantity: number,
    variant?: MenuItemVariant,
    options?: { option: MenuItemOption; quantity: number }[],
    notes?: string
  ) => void;
  updateItemQuantity: (index: number, quantity: number) => void;
  removeItem: (index: number) => void;
  clearCart: () => void;

  // Computed
  getItemCount: () => number;
  getSubtotal: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      restaurantId: null,
      tableId: null,
      items: [],

      setRestaurant: (restaurantId, tableId) => {
        const currentRestaurantId = get().restaurantId;
        // Clear cart if restaurant changes
        if (currentRestaurantId && currentRestaurantId !== restaurantId) {
          set({ restaurantId, tableId, items: [] });
        } else {
          set({ restaurantId, tableId });
        }
      },

      addItem: (menuItem, quantity, variant, options = [], notes) => {
        set((state) => {
          // Check if same item with same variant and options exists
          const existingIndex = state.items.findIndex((item) => {
            if (item.menuItem.id !== menuItem.id) {
              return false;
            }
            if (item.variant?.id !== variant?.id) {
              return false;
            }
            // Check options
            if (item.selectedOptions.length !== options.length) {
              return false;
            }
            return item.selectedOptions.every((so) =>
              options.some((o) => o.option.id === so.option.id && o.quantity === so.quantity)
            );
          });

          if (existingIndex >= 0) {
            // Update quantity of existing item
            const updatedItems = [...state.items];
            const existingItem = updatedItems[existingIndex];
            if (existingItem) {
              existingItem.quantity += quantity;
            }
            return { items: updatedItems };
          }

          // Add new item
          const newItem: CartItem = {
            menuItem,
            variant,
            quantity,
            notes,
            selectedOptions: options,
          };

          return { items: [...state.items, newItem] };
        });
      },

      updateItemQuantity: (index, quantity) => {
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((_, i) => i !== index) };
          }

          const updatedItems = [...state.items];
          const item = updatedItems[index];
          if (item) {
            item.quantity = quantity;
          }
          return { items: updatedItems };
        });
      },

      removeItem: (index) => {
        set((state) => ({
          items: state.items.filter((_, i) => i !== index),
        }));
      },

      clearCart: () => {
        set({ items: [] });
      },

      getItemCount: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
      },

      getSubtotal: () => {
        return get().items.reduce((sum, item) => {
          let itemPrice = item.menuItem.price;

          // Add variant price difference
          if (item.variant) {
            itemPrice += item.variant.priceDiff;
          }

          // Add options prices
          const optionsPrice = item.selectedOptions.reduce(
            (optSum, so) => optSum + so.option.price * so.quantity,
            0
          );

          return sum + (itemPrice + optionsPrice) * item.quantity;
        }, 0);
      },
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
