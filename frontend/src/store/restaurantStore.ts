import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { restaurantService } from '@/services/restaurantService';
import type { Restaurant, RestaurantSettings, BusinessHour, RestaurantStaff } from '@/types/restaurant';

interface RestaurantState {
  // State
  currentRestaurant: Restaurant | null;
  restaurants: Restaurant[];
  isLoading: boolean;
  error: string | null;
  hasFetched: boolean;

  // Actions
  setCurrentRestaurant: (restaurant: Restaurant | null) => void;
  fetchRestaurants: () => Promise<void>;
  fetchRestaurant: (id: string) => Promise<void>;
  fetchMyRestaurants: () => Promise<void>;
  createRestaurant: (data: CreateRestaurantData) => Promise<Restaurant>;
  updateRestaurant: (id: string, data: UpdateRestaurantData) => Promise<Restaurant>;
  deleteRestaurant: (id: string) => Promise<void>;
  
  // Settings
  fetchSettings: (restaurantId: string) => Promise<RestaurantSettings>;
  updateSettings: (restaurantId: string, data: Partial<RestaurantSettings>) => Promise<void>;
  
  // Business Hours
  fetchBusinessHours: (restaurantId: string) => Promise<BusinessHour[]>;
  updateBusinessHours: (restaurantId: string, hours: BusinessHour[]) => Promise<void>;
  
  // Staff
  fetchStaff: (restaurantId: string) => Promise<RestaurantStaff[]>;
  assignStaff: (restaurantId: string, data: AssignStaffData) => Promise<void>;
  removeStaff: (restaurantId: string, userId: string) => Promise<void>;
  
  // Helpers
  setError: (error: string | null) => void;
  clearCurrentRestaurant: () => void;
}

interface CreateRestaurantData {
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
}

interface UpdateRestaurantData {
  name?: string;
  description?: string;
  email?: string;
  phone?: string;
  website?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
  currency?: string;
  taxRate?: number;
  serviceChargeRate?: number;
  isActive?: boolean;
}

interface AssignStaffData {
  userId: string;
  role: 'MANAGER' | 'STAFF' | 'KITCHEN' | 'CASHIER';
  canManageOrders?: boolean;
  canManageMenu?: boolean;
  canManageTables?: boolean;
  canViewReports?: boolean;
  notes?: string;
}

export const useRestaurantStore = create<RestaurantState>()(
  persist(
    (set, get) => ({
      // Initial state
      currentRestaurant: null,
      restaurants: [],
      isLoading: false,
      error: null,
      hasFetched: false,

      // Set current restaurant
      setCurrentRestaurant: (restaurant) => {
        set({ currentRestaurant: restaurant });
      },

      // Clear current restaurant (also resets fetch state for next login)
      clearCurrentRestaurant: () => {
        set({ currentRestaurant: null, restaurants: [], hasFetched: false });
      },

      // Set error
      setError: (error) => {
        set({ error });
      },

      // Fetch all restaurants (admin)
      fetchRestaurants: async () => {
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.list();
          set({ restaurants: response.restaurants });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch restaurants';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch my restaurants
      fetchMyRestaurants: async () => {
        if (get().isLoading || get().hasFetched) {return;}
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.getMyRestaurants();
          set({ restaurants: response.restaurants, hasFetched: true });

          // Set current restaurant if only one
          if (response.restaurants.length === 1) {
            set({ currentRestaurant: response.restaurants[0] });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch restaurants';
          set({ error: message, hasFetched: true });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch single restaurant
      fetchRestaurant: async (id) => {
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.getById(id);
          set({ currentRestaurant: response.restaurant });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch restaurant';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Create restaurant
      createRestaurant: async (data) => {
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.create(data);
          set((state) => ({
            restaurants: [...state.restaurants, response.restaurant],
          }));
          return response.restaurant;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to create restaurant';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Update restaurant
      updateRestaurant: async (id, data) => {
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.update(id, data);
          set((state) => ({
            restaurants: state.restaurants.map((r) =>
              r.id === id ? response.restaurant : r
            ),
            currentRestaurant:
              state.currentRestaurant?.id === id
                ? response.restaurant
                : state.currentRestaurant,
          }));
          return response.restaurant;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to update restaurant';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Delete restaurant
      deleteRestaurant: async (id) => {
        set({ isLoading: true, error: null });
        try {
          await restaurantService.delete(id);
          set((state) => ({
            restaurants: state.restaurants.filter((r) => r.id !== id),
            currentRestaurant:
              state.currentRestaurant?.id === id ? null : state.currentRestaurant,
          }));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to delete restaurant';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch settings
      fetchSettings: async (restaurantId) => {
        const response = await restaurantService.getSettings(restaurantId);
        
        // Update current restaurant settings
        const { currentRestaurant } = get();
        if (currentRestaurant?.id === restaurantId) {
          set({
            currentRestaurant: {
              ...currentRestaurant,
              settings: response.settings,
            },
          });
        }
        
        return response.settings;
      },

      // Update settings
      updateSettings: async (restaurantId, data) => {
        set({ isLoading: true, error: null });
        try {
          const response = await restaurantService.updateSettings(restaurantId, data);
          
          // Update current restaurant settings
          const { currentRestaurant } = get();
          if (currentRestaurant?.id === restaurantId) {
            set({
              currentRestaurant: {
                ...currentRestaurant,
                settings: response.settings,
              },
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to update settings';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch business hours
      fetchBusinessHours: async (restaurantId) => {
        const response = await restaurantService.getBusinessHours(restaurantId);
        
        // Update current restaurant hours
        const { currentRestaurant } = get();
        if (currentRestaurant?.id === restaurantId) {
          set({
            currentRestaurant: {
              ...currentRestaurant,
              businessHours: response.businessHours,
            },
          });
        }
        
        return response.businessHours;
      },

      // Update business hours
      updateBusinessHours: async (restaurantId, hours) => {
        set({ isLoading: true, error: null });
        try {
          await restaurantService.updateBusinessHours(restaurantId, hours);
          
          // Update current restaurant hours
          const { currentRestaurant } = get();
          if (currentRestaurant?.id === restaurantId) {
            set({
              currentRestaurant: {
                ...currentRestaurant,
                businessHours: hours,
              },
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to update business hours';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch staff
      fetchStaff: async (restaurantId) => {
        const response = await restaurantService.getStaff(restaurantId);
        return response.staff;
      },

      // Assign staff
      assignStaff: async (restaurantId, data) => {
        set({ isLoading: true, error: null });
        try {
          await restaurantService.assignStaff(restaurantId, data);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to assign staff';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Remove staff
      removeStaff: async (restaurantId, userId) => {
        set({ isLoading: true, error: null });
        try {
          await restaurantService.removeStaff(restaurantId, userId);
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to remove staff';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'restaurant-storage',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        currentRestaurant: state.currentRestaurant,
      }),
    }
  )
);

// Selector hooks
export const useCurrentRestaurant = () =>
  useRestaurantStore((state) => state.currentRestaurant);

export const useRestaurants = () =>
  useRestaurantStore((state) => state.restaurants);

export const useRestaurantLoading = () =>
  useRestaurantStore((state) => state.isLoading);

export const useRestaurantError = () =>
  useRestaurantStore((state) => state.error);

// Check if restaurant has feature
export const useHasFeature = (feature: string) => {
  const restaurant = useRestaurantStore((state) => state.currentRestaurant);
  if (!restaurant) {return false;}
  return restaurant.featuresEnabled?.[feature] ?? false;
};

// Check subscription tier
export const useSubscriptionTier = () => {
  const restaurant = useRestaurantStore((state) => state.currentRestaurant);
  return restaurant?.subscriptionTier ?? 'FREE';
};
