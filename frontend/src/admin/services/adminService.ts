import type { AxiosResponse } from 'axios';
import axios from 'axios';

// Admin API base URL — use same backend origin as the main API
const getAdminApiBaseUrl = (): string => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) {
    return '/admin/api/v1';
  }
  // Replace /api/v1 with /admin/api/v1 on the same backend origin
  const baseOrigin = envUrl.replace(/\/api\/v1\/?$/, '');
  return `${baseOrigin}/admin/api/v1`;
};

// Separate axios instance for admin API — completely independent from ERP auth
const adminApi = axios.create({
  baseURL: getAdminApiBaseUrl(),
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach admin token from localStorage
adminApi.interceptors.request.use((config) => {
  const raw = localStorage.getItem('admin-store');
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { state?: { token?: string } };
      const token = parsed.state?.token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // ignore parse errors
    }
  }
  return config;
});

// Handle 401 — redirect to admin login
adminApi.interceptors.response.use(
  (res) => res,
  (error: unknown) => {
    const axErr = error as { response?: { status?: number } };
    if (axErr.response?.status === 401) {
      const url = window.location.pathname;
      if (url.startsWith('/admin') && url !== '/admin/login') {
        localStorage.removeItem('admin-store');
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  }
);

// --- Types ---

export interface AdminLoginResponse {
  token: string;
  expiresAt: string;
  admin: { id: string; email: string; fullName: string };
}

export interface DashboardStats {
  totalRestaurants: number;
  activeRestaurants: number;
  suspendedRestaurants: number;
  pendingRestaurants: number;
  totalUsers: number;
  planDistribution: Record<string, number>;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  type?: string;
  status: string;
  phone: string;
  email: string;
  address:
    | {
        line1?: string;
        line2?: string;
        city?: string;
        state?: string;
        zipCode?: string;
        country?: string;
      }
    | string;
  activeFrom?: string;
  activeUntil?: string;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; email: string; firstName: string; lastName: string };
  subscription?: Subscription;
}

export interface AccessStatusResponse {
  allowed: boolean;
  status: string;
  message: string;
  activeFrom?: string;
  activeUntil?: string;
  daysUntilExpiry?: number;
  lastAccessCheck?: string;
}

export interface Subscription {
  id: string;
  restaurantId: string;
  planId: string;
  planName: string;
  status: string;
  startDate: string;
  endDate?: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  displayName: string;
  price: number;
  maxStaff: number;
  maxTables: number;
  features: string[];
}

export interface StaffMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  adminId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  beforeState?: Record<string, unknown>;
  afterState?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateRestaurantData {
  name: string;
  type?: string;
  phone?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  timezone?: string;
  currency?: string;
  description?: string;
  website?: string;
  logoUrl?: string;
}

export interface UpdateRestaurantData {
  name?: string;
  type?: string;
  phone?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  description?: string;
  website?: string;
  logoUrl?: string;
}

export interface AdminUserListItem {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
  isActive: boolean;
  restaurantCount: number;
  createdAt: string;
  lastLoginAt?: string;
}

export interface UserDetail {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    role: string;
    status: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    lastLoginAt?: string;
  };
  restaurants: UserRestaurantAssignment[];
}

interface RawUserDetail {
  user: UserDetail['user'];
  restaurants: UserRestaurantAssignment[] | null;
}

export interface UserRestaurantAssignment {
  restaurantId: string;
  restaurantName: string;
  role: string;
}

export interface CreateUserData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: string;
}

export interface UpdateUserData {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  status?: string;
  password?: string;
}

export interface AssignRestaurantsData {
  assignments: { restaurantId: string; role: string }[];
}

// --- API Functions ---

function extract<T>(res: AxiosResponse<T>): T {
  return res.data;
}

export const adminService = {
  // Auth
  login: (email: string, password: string) =>
    adminApi.post<AdminLoginResponse>('/auth/login', { email, password }).then(extract),

  // Dashboard
  getDashboardStats: () => adminApi.get<DashboardStats>('/dashboard/stats').then(extract),

  // Restaurants
  listRestaurants: (params: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  }) => adminApi.get<PaginatedResponse<Restaurant>>('/restaurants', { params }).then(extract),

  getRestaurant: (id: string) =>
    adminApi
      .get<{
        restaurant: Restaurant;
        owner?: Restaurant['owner'];
        subscription?: Subscription;
      }>(`/restaurants/${id}`)
      .then((res) => {
        const { restaurant, owner, subscription } = res.data;
        return {
          ...restaurant,
          owner: owner ?? restaurant.owner,
          subscription: subscription ?? restaurant.subscription,
        } as Restaurant;
      }),

  createRestaurant: (data: CreateRestaurantData) =>
    adminApi.post<{ restaurant: Restaurant }>('/restaurants', data).then(extract),

  updateRestaurant: (id: string, data: UpdateRestaurantData) =>
    adminApi.put(`/restaurants/${id}`, data),

  suspendRestaurant: (id: string, reason: string) =>
    adminApi.post(`/restaurants/${id}/suspend`, { reason }),

  activateRestaurant: (id: string) => adminApi.post(`/restaurants/${id}/activate`),

  deleteRestaurant: (id: string) => adminApi.delete(`/restaurants/${id}`),

  // Subscription
  getSubscriptionPlans: () =>
    adminApi
      .get<{ plans: SubscriptionPlan[] }>('/subscription-plans')
      .then((res) => res.data.plans),

  updateSubscription: (restaurantId: string, planId: string) =>
    adminApi.put(`/restaurants/${restaurantId}/subscription`, { planId }),

  // Staff
  listStaff: (restaurantId: string) =>
    adminApi
      .get<{ staff: StaffMember[] }>(`/restaurants/${restaurantId}/staff`)
      .then((res) => res.data.staff),

  addStaff: (
    restaurantId: string,
    data: { email: string; firstName: string; lastName: string; role: string; password: string }
  ) => adminApi.post(`/restaurants/${restaurantId}/staff`, data),

  removeStaff: (restaurantId: string, userId: string) =>
    adminApi.delete(`/restaurants/${restaurantId}/staff/${userId}`),

  changeStaffRole: (restaurantId: string, userId: string, role: string) =>
    adminApi.patch(`/restaurants/${restaurantId}/staff/${userId}/role`, { role }),

  // Access scheduling
  setAccessSchedule: (
    restaurantId: string,
    data: { activeFrom?: string | null; activeUntil?: string | null; notes?: string }
  ) => adminApi.put(`/restaurants/${restaurantId}/access-schedule`, data),

  getAccessStatus: (restaurantId: string) =>
    adminApi.get<AccessStatusResponse>(`/restaurants/${restaurantId}/access-status`).then(extract),

  // Impersonation
  createImpersonationToken: (restaurantId: string) =>
    adminApi
      .post<{ token: string; expiresAt: string }>(`/restaurants/${restaurantId}/impersonate`)
      .then(extract),

  // Users
  listUsers: (params: { page?: number; pageSize?: number; search?: string; role?: string }) =>
    adminApi.get<PaginatedResponse<AdminUserListItem>>('/users', { params }).then(extract),

  getUser: (id: string) =>
    adminApi.get<RawUserDetail>(`/users/${id}`).then((res): UserDetail => {
      const data = res.data;
      return {
        ...data,
        restaurants: data.restaurants ?? [],
      };
    }),

  createUser: (data: CreateUserData) =>
    adminApi.post<{ user: UserDetail['user'] }>('/users', data).then(extract),

  updateUser: (id: string, data: UpdateUserData) => adminApi.put(`/users/${id}`, data),

  deleteUser: (id: string) => adminApi.delete(`/users/${id}`),

  assignUserRestaurants: (userId: string, data: AssignRestaurantsData) =>
    adminApi.put(`/users/${userId}/restaurants`, data),

  // Audit
  getAuditLogs: (params: {
    page?: number;
    pageSize?: number;
    action?: string;
    targetType?: string;
  }) => adminApi.get<PaginatedResponse<AuditLog>>('/audit-logs', { params }).then(extract),
};

export default adminService;
