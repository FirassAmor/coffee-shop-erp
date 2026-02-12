import api from './api';
import type {
  Recipe,
  AssignRecipeInput,
  CanMakeResult,
  CanMakeAllResult,
} from '@/types/menu';

export const recipeService = {
  async getRecipe(menuItemId: string): Promise<Recipe> {
    const response = await api.get<{ data: Recipe }>(
      `/menu/items/${menuItemId}/recipe`
    );
    return response.data.data;
  },

  async assignRecipe(menuItemId: string, input: AssignRecipeInput): Promise<void> {
    await api.post(`/menu/items/${menuItemId}/recipe`, input);
  },

  async getCanMake(menuItemId: string): Promise<CanMakeResult> {
    const response = await api.get<{ data: CanMakeResult }>(
      `/menu/items/${menuItemId}/can-make`
    );
    return response.data.data;
  },

  async getCanMakeAll(restaurantId: string): Promise<CanMakeAllResult> {
    const response = await api.get<{ data: CanMakeAllResult }>(
      `/menu/can-make?restaurantId=${restaurantId}`
    );
    return response.data.data;
  },
};

export default recipeService;
