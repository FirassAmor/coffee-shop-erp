import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { categoryService, menuItemService } from '@/services/menuService';
import type {
  MenuCategory,
  MenuItem,
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateItemInput,
  UpdateItemInput,
  MenuItemFilters,
  CategoryFilters,
} from '@/types/menu';

// ============================================================================
// State Interface
// ============================================================================

interface MenuState {
  // Categories
  categories: MenuCategory[];
  categoriesLoading: boolean;
  selectedCategory: MenuCategory | null;

  // Items
  items: MenuItem[];
  itemsLoading: boolean;
  itemsTotal: number;
  selectedItem: MenuItem | null;

  // Filters
  activeFilters: MenuItemFilters;

  // Error handling
  error: string | null;

  // Restaurant context
  restaurantId: string | null;
  setRestaurantId: (id: string) => void;

  // Category Actions
  fetchCategories: (restaurantId: string, filters?: CategoryFilters) => Promise<void>;
  createCategory: (data: CreateCategoryInput) => Promise<MenuCategory>;
  updateCategory: (id: string, data: UpdateCategoryInput) => Promise<MenuCategory>;
  deleteCategory: (id: string) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;
  setSelectedCategory: (category: MenuCategory | null) => void;

  // Item Actions
  fetchItems: (restaurantId: string, filters?: MenuItemFilters) => Promise<void>;
  createItem: (data: CreateItemInput) => Promise<MenuItem>;
  updateItem: (id: string, data: UpdateItemInput) => Promise<MenuItem>;
  deleteItem: (id: string) => Promise<void>;
  toggleItemAvailability: (id: string) => Promise<void>;
  setSelectedItem: (item: MenuItem | null) => void;

  // Filter Actions
  setFilters: (filters: MenuItemFilters) => void;
  clearFilters: () => void;

  // Utility
  clearError: () => void;
  reset: () => void;
}

// ============================================================================
// Initial State
// ============================================================================

const initialState = {
  categories: [],
  categoriesLoading: false,
  selectedCategory: null,
  items: [],
  itemsLoading: false,
  itemsTotal: 0,
  selectedItem: null,
  activeFilters: {},
  error: null,
  restaurantId: null,
};

// ============================================================================
// Store
// ============================================================================

export const useMenuStore = create<MenuState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ========================================================================
      // Restaurant Context
      // ========================================================================

      setRestaurantId: (id: string) => {
        set({ restaurantId: id });
      },

      // ========================================================================
      // Category Actions
      // ========================================================================

      fetchCategories: async (restaurantId: string, filters?: CategoryFilters) => {
        set({ categoriesLoading: true, error: null, restaurantId });
        try {
          const categories = await categoryService.list(restaurantId, filters);
          set({ categories, categoriesLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch categories';
          set({ error: message, categoriesLoading: false });
        }
      },

      createCategory: async (data: CreateCategoryInput) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        set({ error: null });
        try {
          const category = await categoryService.create(restaurantId, data);
          set((state) => ({
            categories: [...state.categories, category].sort((a, b) => a.sortOrder - b.sortOrder),
          }));
          return category;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create category';
          set({ error: message });
          throw error;
        }
      },

      updateCategory: async (id: string, data: UpdateCategoryInput) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        const category = get().categories.find((c) => c.id === id);
        if (!category) {
          throw new Error('Category not found');
        }

        // Optimistic update
        const optimistic: MenuCategory = {
          ...category,
          ...data,
          updatedAt: new Date().toISOString(),
        };
        set((state) => ({
          categories: state.categories.map((c) => (c.id === id ? optimistic : c)),
          selectedCategory: state.selectedCategory?.id === id ? optimistic : state.selectedCategory,
          error: null,
        }));

        try {
          const updated = await categoryService.update(restaurantId, id, data);
          set((state) => ({
            categories: state.categories.map((c) => (c.id === id ? updated : c)),
            selectedCategory: state.selectedCategory?.id === id ? updated : state.selectedCategory,
          }));
          return updated;
        } catch (error) {
          // Rollback
          set((state) => ({
            categories: state.categories.map((c) => (c.id === id ? category : c)),
            selectedCategory: state.selectedCategory?.id === id ? category : state.selectedCategory,
          }));
          const message = error instanceof Error ? error.message : 'Failed to update category';
          set({ error: message });
          throw error;
        }
      },

      deleteCategory: async (id: string) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        const categories = get().categories;
        const category = categories.find((c) => c.id === id);
        if (!category) {
          throw new Error('Category not found');
        }

        // Optimistic delete
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
          selectedCategory: state.selectedCategory?.id === id ? null : state.selectedCategory,
          error: null,
        }));

        try {
          await categoryService.delete(restaurantId, id);
        } catch (error) {
          // Rollback
          set({ categories });
          const message = error instanceof Error ? error.message : 'Failed to delete category';
          set({ error: message });
          throw error;
        }
      },

      setSelectedCategory: (category: MenuCategory | null) => {
        set({ selectedCategory: category });
      },

      reorderCategories: async (orderedIds: string[]) => {
        const previous = get().categories;
        // Optimistic: reorder in place
        const reordered = orderedIds
          .map((id) => previous.find((c) => c.id === id))
          .filter((c): c is MenuCategory => c !== undefined);
        set({ categories: reordered, error: null });
        try {
          await categoryService.reorder(orderedIds);
        } catch (error) {
          // Rollback
          set({ categories: previous });
          const message = error instanceof Error ? error.message : 'Failed to reorder categories';
          set({ error: message });
          throw error;
        }
      },

      // ========================================================================
      // Item Actions
      // ========================================================================

      fetchItems: async (restaurantId: string, filters?: MenuItemFilters) => {
        set({ itemsLoading: true, error: null });
        try {
          const { items, total } = await menuItemService.list(restaurantId, filters);
          set({ items, itemsTotal: total, itemsLoading: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch items';
          set({ error: message, itemsLoading: false });
        }
      },

      createItem: async (data: CreateItemInput) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        set({ error: null });
        try {
          const item = await menuItemService.create(restaurantId, data);
          set((state) => ({
            items: [...state.items, item].sort((a, b) => a.sortOrder - b.sortOrder),
            itemsTotal: state.itemsTotal + 1,
          }));
          return item;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create item';
          set({ error: message });
          throw error;
        }
      },

      updateItem: async (id: string, data: UpdateItemInput) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        const item = get().items.find((i) => i.id === id);
        if (!item) {
          throw new Error('Item not found');
        }

        // Optimistic update
        const optimistic: MenuItem = { ...item, ...data, updatedAt: new Date().toISOString() };
        set((state) => ({
          items: state.items.map((i) => (i.id === id ? optimistic : i)),
          selectedItem: state.selectedItem?.id === id ? optimistic : state.selectedItem,
          error: null,
        }));

        try {
          const updated = await menuItemService.update(restaurantId, id, data);
          set((state) => ({
            items: state.items.map((i) => (i.id === id ? updated : i)),
            selectedItem: state.selectedItem?.id === id ? updated : state.selectedItem,
          }));
          return updated;
        } catch (error) {
          // Rollback
          set((state) => ({
            items: state.items.map((i) => (i.id === id ? item : i)),
            selectedItem: state.selectedItem?.id === id ? item : state.selectedItem,
          }));
          const message = error instanceof Error ? error.message : 'Failed to update item';
          set({ error: message });
          throw error;
        }
      },

      deleteItem: async (id: string) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        const items = get().items;
        const item = items.find((i) => i.id === id);
        if (!item) {
          throw new Error('Item not found');
        }

        // Optimistic delete
        set((state) => ({
          items: state.items.filter((i) => i.id !== id),
          itemsTotal: state.itemsTotal - 1,
          selectedItem: state.selectedItem?.id === id ? null : state.selectedItem,
          error: null,
        }));

        try {
          await menuItemService.delete(restaurantId, id);
        } catch (error) {
          // Rollback
          set({ items, itemsTotal: items.length });
          const message = error instanceof Error ? error.message : 'Failed to delete item';
          set({ error: message });
          throw error;
        }
      },

      toggleItemAvailability: async (id: string) => {
        const { restaurantId } = get();
        if (!restaurantId) {
          throw new Error('Restaurant ID not set');
        }

        const item = get().items.find((i) => i.id === id);
        if (!item) {
          throw new Error('Item not found');
        }

        const newAvailability = !item.isAvailable;

        // Optimistic update
        set((state) => ({
          items: state.items.map((i) => (i.id === id ? { ...i, isAvailable: newAvailability } : i)),
          selectedItem:
            state.selectedItem?.id === id
              ? { ...state.selectedItem, isAvailable: newAvailability }
              : state.selectedItem,
          error: null,
        }));

        try {
          await menuItemService.setAvailability(restaurantId, id, newAvailability);
        } catch (error) {
          // Rollback
          set((state) => ({
            items: state.items.map((i) =>
              i.id === id ? { ...i, isAvailable: item.isAvailable } : i
            ),
            selectedItem:
              state.selectedItem?.id === id
                ? { ...state.selectedItem, isAvailable: item.isAvailable }
                : state.selectedItem,
          }));
          const message = error instanceof Error ? error.message : 'Failed to update availability';
          set({ error: message });
          throw error;
        }
      },

      setSelectedItem: (item: MenuItem | null) => {
        set({ selectedItem: item });
      },

      // ========================================================================
      // Filter Actions
      // ========================================================================

      setFilters: (filters: MenuItemFilters) => {
        set({ activeFilters: filters });
      },

      clearFilters: () => {
        set({ activeFilters: {} });
      },

      // ========================================================================
      // Utility Actions
      // ========================================================================

      clearError: () => {
        set({ error: null });
      },

      reset: () => {
        set(initialState);
      },
    }),
    { name: 'menu-store' }
  )
);

// ============================================================================
// Selectors
// ============================================================================

export const useCategories = () => useMenuStore((state) => state.categories);
export const useCategoriesLoading = () => useMenuStore((state) => state.categoriesLoading);
export const useSelectedCategory = () => useMenuStore((state) => state.selectedCategory);

export const useMenuItems = () => useMenuStore((state) => state.items);
export const useMenuItemsLoading = () => useMenuStore((state) => state.itemsLoading);
export const useSelectedItem = () => useMenuStore((state) => state.selectedItem);

export const useMenuError = () => useMenuStore((state) => state.error);

export default useMenuStore;
