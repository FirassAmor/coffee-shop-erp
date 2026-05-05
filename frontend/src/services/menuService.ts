import api from './api';
import type {
  MenuCategory,
  MenuItem,
  MenuItemVariant,
  MenuItemOption,
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateItemInput,
  UpdateItemInput,
  CreateVariantInput,
  UpdateVariantInput,
  CreateOptionInput,
  UpdateOptionInput,
  MenuItemFilters,
  CategoryFilters,
} from '@/types/menu';

// ============================================================================
// Category API
// ============================================================================

export const categoryService = {
  async list(restaurantId: string, filters?: CategoryFilters): Promise<MenuCategory[]> {
    const params = new URLSearchParams();
    params.append('restaurantId', restaurantId);
    if (filters?.isActive !== undefined) {
      params.append('isActive', String(filters.isActive));
    }
    if (filters?.limit) {
      params.append('limit', String(filters.limit));
    }
    if (filters?.offset) {
      params.append('offset', String(filters.offset));
    }

    const query = params.toString();
    const url = `/menu/categories?${query}`;
    const response = await api.get<{ categories: MenuCategory[] }>(url);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.categories || [];
  },

  async get(id: string): Promise<MenuCategory> {
    const response = await api.get<MenuCategory>(`/menu/categories/${id}`);
    return response.data;
  },

  async create(restaurantId: string, data: CreateCategoryInput): Promise<MenuCategory> {
    const response = await api.post<{ category: MenuCategory }>(
      `/menu/categories?restaurantId=${restaurantId}`,
      data
    );
    return response.data.category;
  },

  async update(restaurantId: string, id: string, data: UpdateCategoryInput): Promise<MenuCategory> {
    const response = await api.put<{ category: MenuCategory }>(
      `/menu/categories/${id}?restaurantId=${restaurantId}`,
      data
    );
    return response.data.category;
  },

  async delete(restaurantId: string, id: string): Promise<void> {
    await api.delete(`/menu/categories/${id}?restaurantId=${restaurantId}`);
  },

  async reorder(orderedIds: string[]): Promise<void> {
    await api.put('/menu/categories/reorder', { orderedIds });
  },
};

// ============================================================================
// Menu Item API
// ============================================================================

export const menuItemService = {
  async list(
    restaurantId: string,
    filters?: MenuItemFilters
  ): Promise<{ items: MenuItem[]; total: number }> {
    const params = new URLSearchParams();
    params.append('restaurantId', restaurantId);
    if (filters?.categoryId) {
      params.append('categoryId', filters.categoryId);
    }
    if (filters?.isAvailable !== undefined) {
      params.append('isAvailable', String(filters.isAvailable));
    }
    if (filters?.isFeatured !== undefined) {
      params.append('isFeatured', String(filters.isFeatured));
    }
    if (filters?.search) {
      params.append('search', filters.search);
    }
    if (filters?.tags?.length) {
      params.append('tags', filters.tags.join(','));
    }
    if (filters?.limit) {
      params.append('limit', String(filters.limit));
    }
    if (filters?.offset) {
      params.append('offset', String(filters.offset));
    }

    const query = params.toString();
    const url = `/menu/items?${query}`;
    const response = await api.get<{ items: MenuItem[]; total: number }>(url);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return { items: response.data.items || [], total: response.data.total || 0 };
  },

  async get(id: string): Promise<MenuItem> {
    const response = await api.get<MenuItem>(`/menu/items/${id}`);
    return response.data;
  },

  async create(restaurantId: string, data: CreateItemInput): Promise<MenuItem> {
    const response = await api.post<{ item: MenuItem }>(
      `/menu/items?restaurantId=${restaurantId}`,
      data
    );
    return response.data.item;
  },

  async update(restaurantId: string, id: string, data: UpdateItemInput): Promise<MenuItem> {
    const response = await api.put<{ item: MenuItem }>(
      `/menu/items/${id}?restaurantId=${restaurantId}`,
      data
    );
    return response.data.item;
  },

  async delete(restaurantId: string, id: string): Promise<void> {
    await api.delete(`/menu/items/${id}?restaurantId=${restaurantId}`);
  },

  async setAvailability(restaurantId: string, id: string, isAvailable: boolean): Promise<MenuItem> {
    const response = await api.patch<{ item: MenuItem }>(
      `/menu/items/${id}/availability?restaurantId=${restaurantId}`,
      { available: isAvailable }
    );
    return response.data.item;
  },
};

// ============================================================================
// Variant API
// ============================================================================

export const variantService = {
  async list(itemId: string): Promise<MenuItemVariant[]> {
    const response = await api.get<{ variants: MenuItemVariant[] }>(
      `/menu/items/${itemId}/variants`
    );
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.variants || [];
  },

  async create(data: CreateVariantInput): Promise<MenuItemVariant> {
    const response = await api.post<MenuItemVariant>(`/menu/items/${data.itemId}/variants`, data);
    return response.data;
  },

  async update(id: string, data: UpdateVariantInput): Promise<MenuItemVariant> {
    const response = await api.put<MenuItemVariant>(`/menu/variants/${id}`, data);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/menu/variants/${id}`);
  },
};

// ============================================================================
// Option API
// ============================================================================

export const optionService = {
  async list(itemId: string): Promise<MenuItemOption[]> {
    const response = await api.get<{ options: MenuItemOption[] }>(`/menu/items/${itemId}/options`);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.options || [];
  },

  async create(data: CreateOptionInput): Promise<MenuItemOption> {
    const response = await api.post<MenuItemOption>(`/menu/items/${data.itemId}/options`, data);
    return response.data;
  },

  async update(id: string, data: UpdateOptionInput): Promise<MenuItemOption> {
    const response = await api.put<MenuItemOption>(`/menu/options/${id}`, data);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/menu/options/${id}`);
  },
};

// ============================================================================
// Full Menu API
// ============================================================================

export const menuService = {
  async getFullMenu(): Promise<MenuCategory[]> {
    const response = await api.get<{ categories: MenuCategory[] }>('/menu/full');
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.categories || [];
  },
};

export default {
  categories: categoryService,
  items: menuItemService,
  variants: variantService,
  options: optionService,
  menu: menuService,
};
