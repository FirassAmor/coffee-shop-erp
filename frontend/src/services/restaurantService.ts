import api from './api';
import type { 
  Restaurant, 
  RestaurantSettings, 
  BusinessHour, 
  RestaurantStaff 
} from '@/types/restaurant';

interface RestaurantListResponse {
  restaurants: Restaurant[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

interface RestaurantResponse {
  restaurant: Restaurant;
}

interface SettingsResponse {
  settings: RestaurantSettings;
}

interface BusinessHoursResponse {
  businessHours: BusinessHour[];
}

interface StaffResponse {
  staff: RestaurantStaff[];
}

interface MessageResponse {
  message: string;
}

interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  tier?: string;
  status?: string;
  isActive?: boolean;
  city?: string;
  state?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export const restaurantService = {
  /**
   * List restaurants with filters and pagination
   */
  async list(params: ListParams = {}): Promise<RestaurantListResponse> {
    const response = await api.get<RestaurantListResponse>('/restaurants', { params });
    return response.data;
  },

  /**
   * Get current user's restaurants
   */
  async getMyRestaurants(): Promise<{ restaurants: Restaurant[] }> {
    const response = await api.get<{ restaurants: Restaurant[] }>('/restaurants');
    return response.data;
  },

  /**
   * Get restaurant by ID
   */
  async getById(id: string): Promise<RestaurantResponse> {
    const response = await api.get<RestaurantResponse>(`/restaurants/${id}`);
    return response.data;
  },

  /**
   * Get restaurant by slug (public)
   */
  async getBySlug(slug: string): Promise<{
    restaurant: Partial<Restaurant>;
    businessHours: BusinessHour[];
    isOpen: boolean;
  }> {
    const response = await api.get<{
      restaurant: Partial<Restaurant>;
      businessHours: BusinessHour[];
      isOpen: boolean;
    }>(`/public/restaurants/${slug}`);
    return response.data;
  },

  /**
   * Create a new restaurant
   */
  async create(data: {
    ownerId: string;
    name: string;
    slug?: string;
    description?: string;
    email: string;
    phone: string;
    website?: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    latitude?: number;
    longitude?: number;
    timezone: string;
    currency: string;
    taxRate: number;
    serviceChargeRate?: number;
    subscriptionTier?: string;
  }): Promise<RestaurantResponse> {
    const response = await api.post<RestaurantResponse>('/restaurants', data);
    return response.data;
  },

  /**
   * Update a restaurant
   */
  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      email: string;
      phone: string;
      website: string;
      addressLine1: string;
      addressLine2: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
      latitude: number;
      longitude: number;
      timezone: string;
      currency: string;
      taxRate: number;
      serviceChargeRate: number;
      isActive: boolean;
    }>
  ): Promise<RestaurantResponse> {
    const response = await api.put<RestaurantResponse>(`/restaurants/${id}`, data);
    return response.data;
  },

  /**
   * Delete a restaurant
   */
  async delete(id: string): Promise<MessageResponse> {
    const response = await api.delete<MessageResponse>(`/restaurants/${id}`);
    return response.data;
  },

  /**
   * Get restaurant settings
   */
  async getSettings(restaurantId: string): Promise<SettingsResponse> {
    const response = await api.get<SettingsResponse>(
      `/restaurants/${restaurantId}/settings`
    );
    return response.data;
  },

  /**
   * Update restaurant settings
   */
  async updateSettings(
    restaurantId: string,
    data: Partial<RestaurantSettings>
  ): Promise<SettingsResponse & MessageResponse> {
    const response = await api.patch<SettingsResponse & MessageResponse>(
      `/restaurants/${restaurantId}/settings`,
      data
    );
    return response.data;
  },

  /**
   * Get business hours
   */
  async getBusinessHours(restaurantId: string): Promise<BusinessHoursResponse> {
    const response = await api.get<BusinessHoursResponse>(
      `/restaurants/${restaurantId}/business-hours`
    );
    return response.data;
  },

  /**
   * Update business hours
   */
  async updateBusinessHours(
    restaurantId: string,
    hours: BusinessHour[]
  ): Promise<MessageResponse> {
    const response = await api.put<MessageResponse>(
      `/restaurants/${restaurantId}/business-hours`,
      { businessHours: hours }
    );
    return response.data;
  },

  /**
   * Get restaurant staff
   */
  async getStaff(restaurantId: string): Promise<StaffResponse> {
    const response = await api.get<StaffResponse>(
      `/restaurants/${restaurantId}/staff`
    );
    return response.data;
  },

  /**
   * Assign staff to restaurant
   */
  async assignStaff(
    restaurantId: string,
    data: {
      userId: string;
      role: 'MANAGER' | 'STAFF' | 'KITCHEN' | 'CASHIER';
      canManageOrders?: boolean;
      canManageMenu?: boolean;
      canManageTables?: boolean;
      canViewReports?: boolean;
      notes?: string;
    }
  ): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>(
      `/restaurants/${restaurantId}/staff`,
      data
    );
    return response.data;
  },

  /**
   * Remove staff from restaurant
   */
  async removeStaff(restaurantId: string, userId: string): Promise<MessageResponse> {
    const response = await api.delete<MessageResponse>(
      `/restaurants/${restaurantId}/staff/${userId}`
    );
    return response.data;
  },

  /**
   * Upload restaurant logo
   */
  async uploadLogo(restaurantId: string, file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('logo', file);
    
    const response = await api.post<{ url: string }>(
      `/restaurants/${restaurantId}/logo`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  /**
   * Upload restaurant cover image
   */
  async uploadCoverImage(restaurantId: string, file: File): Promise<{ url: string }> {
    const formData = new FormData();
    formData.append('cover', file);
    
    const response = await api.post<{ url: string }>(
      `/restaurants/${restaurantId}/cover`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },

  /**
   * Check if slug is available
   */
  async checkSlugAvailability(slug: string): Promise<{ available: boolean }> {
    const response = await api.get<{ available: boolean }>(
      `/restaurants/check-slug/${slug}`
    );
    return response.data;
  },
};

export default restaurantService;
