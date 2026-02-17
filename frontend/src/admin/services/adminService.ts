import axios, { AxiosResponse } from 'axios';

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
      const parsed = JSON.parse(raw);
      const token = parsed?.state?.token;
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
  (error) => {
    if (error.response?.status === 401) {
      const url = window.location.pathname;
      if (url.startsWith('/admin') && url !== '/admin/login') {
        localStorage.removeItem('admin-store');
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(error);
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
  totalUsers: number;
  recentSignups: number;
  subscriptionBreakdown: Record<string, number>;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  status: string;
  phone: string;
  email: string;
  address: string;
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

// --- API Functions ---

function extract<T>(res: AxiosResponse<T>): T {
  return res.data;
}

export const adminService = {
  // Auth
  login: (email: string, password: string) =>
    adminApi.post<AdminLoginResponse>('/auth/login', { email, password }).then(extract),

  // Dashboard
  getDashboardStats: () =>
    adminApi.get<DashboardStats>('/dashboard/stats').then(extract),

  // Restaurants
  listRestaurants: (params: { page?: number; pageSize?: number; status?: string; search?: string }) =>
    adminApi.get<PaginatedResponse<Restaurant>>('/restaurants', { params }).then(extract),

  getRestaurant: (id: string) =>
    adminApi.get<Restaurant>(`/restaurants/${id}`).then(extract),

  suspendRestaurant: (id: string, reason: string) =>
    adminApi.post(`/restaurants/${id}/suspend`, { reason }),

  activateRestaurant: (id: string) =>
    adminApi.post(`/restaurants/${id}/activate`),

  deleteRestaurant: (id: string) =>
    adminApi.delete(`/restaurants/${id}`),

  // Subscription
  getSubscriptionPlans: () =>
    adminApi.get<SubscriptionPlan[]>('/subscriptions/plans').then(extract),

  updateSubscription: (restaurantId: string, planId: string) =>
    adminApi.put(`/restaurants/${restaurantId}/subscription`, { planId }),

  // Staff
  listStaff: (restaurantId: string) =>
    adminApi.get<StaffMember[]>(`/restaurants/${restaurantId}/staff`).then(extract),

  addStaff: (restaurantId: string, data: { email: string; firstName: string; lastName: string; role: string; password: string }) =>
    adminApi.post(`/restaurants/${restaurantId}/staff`, data),

  removeStaff: (restaurantId: string, userId: string) =>
    adminApi.delete(`/restaurants/${restaurantId}/staff/${userId}`),

  changeStaffRole: (restaurantId: string, userId: string, role: string) =>
    adminApi.put(`/restaurants/${restaurantId}/staff/${userId}/role`, { role }),

  // Access scheduling
  setAccessSchedule: (restaurantId: string, data: { activeFrom?: string | null; activeUntil?: string | null; notes?: string }) =>
    adminApi.put(`/restaurants/${restaurantId}/access-schedule`, data),

  getAccessStatus: (restaurantId: string) =>
    adminApi.get<AccessStatusResponse>(`/restaurants/${restaurantId}/access-status`).then(extract),

  // Impersonation
  createImpersonationToken: (restaurantId: string, targetUserId: string) =>
    adminApi.post<{ token: string; expiresAt: string }>(`/impersonation/create`, { restaurantId, targetUserId }).then(extract),

  // Audit
  getAuditLogs: (params: { page?: number; pageSize?: number; action?: string; targetType?: string }) =>
    adminApi.get<PaginatedResponse<AuditLog>>('/audit-logs', { params }).then(extract),
};

export default adminService;
