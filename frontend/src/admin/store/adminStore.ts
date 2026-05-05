import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  adminService,
  type DashboardStats,
  type Restaurant,
  type SubscriptionPlan,
  type StaffMember,
  type AuditLog,
  type AdminUserListItem,
  type UserDetail,
  type CreateRestaurantData,
  type UpdateRestaurantData,
  type CreateUserData,
  type UpdateUserData,
  type AssignRestaurantsData,
} from '../services/adminService';

interface AdminState {
  // Auth
  token: string | null;
  tokenExpiresAt: string | null;
  admin: { id: string; email: string; fullName: string } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Data
  stats: DashboardStats | null;
  restaurants: Restaurant[];
  restaurantTotal: number;
  selectedRestaurant: Restaurant | null;
  plans: SubscriptionPlan[];
  staff: StaffMember[];
  users: AdminUserListItem[];
  userTotal: number;
  selectedUser: UserDetail | null;
  auditLogs: AuditLog[];
  auditTotal: number;

  // Actions
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setError: (error: string | null) => void;

  fetchStats: () => Promise<void>;
  fetchRestaurants: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  }) => Promise<void>;
  fetchRestaurant: (id: string) => Promise<void>;
  createRestaurant: (data: CreateRestaurantData) => Promise<void>;
  updateRestaurant: (id: string, data: UpdateRestaurantData) => Promise<void>;
  suspendRestaurant: (id: string, reason: string) => Promise<void>;
  activateRestaurant: (id: string) => Promise<void>;
  deleteRestaurant: (id: string) => Promise<void>;

  fetchPlans: () => Promise<void>;
  updateSubscription: (restaurantId: string, planId: string) => Promise<void>;

  fetchStaff: (restaurantId: string) => Promise<void>;
  addStaff: (
    restaurantId: string,
    data: { email: string; firstName: string; lastName: string; role: string; password: string }
  ) => Promise<void>;
  removeStaff: (restaurantId: string, userId: string) => Promise<void>;
  changeStaffRole: (restaurantId: string, userId: string, role: string) => Promise<void>;

  fetchUsers: (params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    role?: string;
  }) => Promise<void>;
  fetchUser: (id: string) => Promise<void>;
  createUser: (data: CreateUserData) => Promise<void>;
  updateUser: (id: string, data: UpdateUserData) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  assignUserRestaurants: (userId: string, data: AssignRestaurantsData) => Promise<void>;

  fetchAuditLogs: (params?: {
    page?: number;
    pageSize?: number;
    action?: string;
    targetType?: string;
  }) => Promise<void>;

  createImpersonationToken: (restaurantId: string) => Promise<string>;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set, get) => ({
      // Initial state
      token: null,
      tokenExpiresAt: null,
      admin: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      stats: null,
      restaurants: [],
      restaurantTotal: 0,
      selectedRestaurant: null,
      plans: [],
      staff: [],
      users: [],
      userTotal: 0,
      selectedUser: null,
      auditLogs: [],
      auditTotal: 0,

      setError: (error) => {
        set({ error });
      },

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const res = await adminService.login(email, password);
          set({
            token: res.token,
            tokenExpiresAt: res.expiresAt,
            admin: res.admin,
            isAuthenticated: true,
            error: null,
          });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Login failed';
          set({ error: message });
          throw err;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: () => {
        set({
          token: null,
          tokenExpiresAt: null,
          admin: null,
          isAuthenticated: false,
          stats: null,
          restaurants: [],
          restaurantTotal: 0,
          selectedRestaurant: null,
          plans: [],
          staff: [],
          users: [],
          userTotal: 0,
          selectedUser: null,
          auditLogs: [],
          auditTotal: 0,
          error: null,
        });
      },

      fetchStats: async () => {
        set({ isLoading: true });
        try {
          const stats = await adminService.getDashboardStats();
          set({ stats });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch stats';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchRestaurants: async (params) => {
        set({ isLoading: true });
        try {
          const res = await adminService.listRestaurants(params ?? {});
          set({ restaurants: res.data, restaurantTotal: res.total });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch restaurants';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchRestaurant: async (id) => {
        set({ isLoading: true });
        try {
          const restaurant = await adminService.getRestaurant(id);
          set({ selectedRestaurant: restaurant });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch restaurant';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      createRestaurant: async (data) => {
        try {
          await adminService.createRestaurant(data);
          await get().fetchRestaurants();
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to create restaurant';
          set({ error: message });
          throw err;
        }
      },

      updateRestaurant: async (id, data) => {
        try {
          await adminService.updateRestaurant(id, data);
          const { selectedRestaurant } = get();
          if (selectedRestaurant?.id === id) {
            await get().fetchRestaurant(id);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to update restaurant';
          set({ error: message });
          throw err;
        }
      },

      suspendRestaurant: async (id, reason) => {
        try {
          await adminService.suspendRestaurant(id, reason);
          // Refresh restaurant data
          const { selectedRestaurant } = get();
          if (selectedRestaurant?.id === id) {
            await get().fetchRestaurant(id);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to suspend restaurant';
          set({ error: message });
          throw err;
        }
      },

      activateRestaurant: async (id) => {
        try {
          await adminService.activateRestaurant(id);
          const { selectedRestaurant } = get();
          if (selectedRestaurant?.id === id) {
            await get().fetchRestaurant(id);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to activate restaurant';
          set({ error: message });
          throw err;
        }
      },

      deleteRestaurant: async (id) => {
        try {
          await adminService.deleteRestaurant(id);
          set((state) => ({
            restaurants: state.restaurants.filter((r) => r.id !== id),
            restaurantTotal: state.restaurantTotal - 1,
            selectedRestaurant:
              state.selectedRestaurant?.id === id ? null : state.selectedRestaurant,
          }));
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to delete restaurant';
          set({ error: message });
          throw err;
        }
      },

      fetchPlans: async () => {
        try {
          const plans = await adminService.getSubscriptionPlans();
          set({ plans });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch plans';
          set({ error: message });
        }
      },

      updateSubscription: async (restaurantId, planId) => {
        try {
          await adminService.updateSubscription(restaurantId, planId);
          await get().fetchRestaurant(restaurantId);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to update subscription';
          set({ error: message });
          throw err;
        }
      },

      fetchStaff: async (restaurantId) => {
        set({ isLoading: true });
        try {
          const staff = await adminService.listStaff(restaurantId);
          set({ staff });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch staff';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      addStaff: async (restaurantId, data) => {
        try {
          await adminService.addStaff(restaurantId, data);
          await get().fetchStaff(restaurantId);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to add staff';
          set({ error: message });
          throw err;
        }
      },

      removeStaff: async (restaurantId, userId) => {
        try {
          await adminService.removeStaff(restaurantId, userId);
          set((state) => ({ staff: state.staff.filter((s) => s.id !== userId) }));
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to remove staff';
          set({ error: message });
          throw err;
        }
      },

      changeStaffRole: async (restaurantId, userId, role) => {
        try {
          await adminService.changeStaffRole(restaurantId, userId, role);
          set((state) => ({
            staff: state.staff.map((s) => (s.id === userId ? { ...s, role } : s)),
          }));
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to change role';
          set({ error: message });
          throw err;
        }
      },

      fetchUsers: async (params) => {
        set({ isLoading: true });
        try {
          const res = await adminService.listUsers(params ?? {});
          set({ users: res.data, userTotal: res.total });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch users';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchUser: async (id) => {
        set({ isLoading: true });
        try {
          const detail = await adminService.getUser(id);
          set({ selectedUser: detail });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch user';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      createUser: async (data) => {
        try {
          await adminService.createUser(data);
          await get().fetchUsers();
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to create user';
          set({ error: message });
          throw err;
        }
      },

      updateUser: async (id, data) => {
        try {
          await adminService.updateUser(id, data);
          const { selectedUser } = get();
          if (selectedUser?.user.id === id) {
            await get().fetchUser(id);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to update user';
          set({ error: message });
          throw err;
        }
      },

      deleteUser: async (id) => {
        try {
          await adminService.deleteUser(id);
          set((state) => ({
            users: state.users.filter((u) => u.id !== id),
            userTotal: state.userTotal - 1,
            selectedUser: state.selectedUser?.user.id === id ? null : state.selectedUser,
          }));
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to delete user';
          set({ error: message });
          throw err;
        }
      },

      assignUserRestaurants: async (userId, data) => {
        try {
          await adminService.assignUserRestaurants(userId, data);
          const { selectedUser } = get();
          if (selectedUser?.user.id === userId) {
            await get().fetchUser(userId);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to assign restaurants';
          set({ error: message });
          throw err;
        }
      },

      fetchAuditLogs: async (params) => {
        set({ isLoading: true });
        try {
          const res = await adminService.getAuditLogs(params ?? {});
          set({ auditLogs: res.data, auditTotal: res.total });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to fetch audit logs';
          set({ error: message });
        } finally {
          set({ isLoading: false });
        }
      },

      createImpersonationToken: async (restaurantId) => {
        const res = await adminService.createImpersonationToken(restaurantId);
        return res.token;
      },
    }),
    {
      name: 'admin-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        tokenExpiresAt: state.tokenExpiresAt,
        admin: state.admin,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
