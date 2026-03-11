import type {
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig} from 'axios';
import axios, {
  AxiosError
} from 'axios';
import { useAuthStore } from '@/store/authStore';

// API error response structure
interface ApiErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

// Custom API error class with proper typing
export class ApiError extends Error {
  code?: string;
  details?: Record<string, unknown>;
  status?: number;

  constructor(message: string, code?: string, details?: Record<string, unknown>, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

// API base URL from environment or default
// Ensure the base URL always includes /api/v1
const getApiBaseUrl = (): string => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) {
    return '/api/v1';
  }
  // If the URL doesn't end with /api/v1, append it
  if (!envUrl.endsWith('/api/v1')) {
    return envUrl.replace(/\/$/, '') + '/api/v1';
  }
  return envUrl;
};

const API_BASE_URL = getApiBaseUrl();

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Flag to prevent multiple refresh attempts
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

// Subscribe to token refresh
function subscribeTokenRefresh(callback: (token: string) => void) {
  refreshSubscribers.push(callback);
}

// Notify all subscribers with new token
function onTokenRefreshed(token: string) {
  refreshSubscribers.forEach((callback) => { callback(token); });
  refreshSubscribers = [];
}

// Request interceptor - attach access token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
    const { tokens } = useAuthStore.getState();
    
    if (tokens?.accessToken) {
      config.headers.Authorization = `Bearer ${tokens.accessToken}`;
    }

    return config;
  },
  (error: AxiosError): never => {
    throw error;
  }
);

// Extended request config with retry flag
interface RetryableAxiosRequestConfig {
  _retry?: boolean;
  url?: string;
  headers?: Record<string, string>;
  method?: string;
  data?: unknown;
  params?: Record<string, unknown>;
  baseURL?: string;
  timeout?: number;
}

// Response interceptor - handle errors and token refresh
api.interceptors.response.use(
  (response: AxiosResponse): AxiosResponse => response,
  async (error: AxiosError<ApiErrorResponse>): Promise<AxiosResponse> => {
    const originalRequest = error.config as RetryableAxiosRequestConfig;

    // Handle 401 Unauthorized
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't retry refresh token requests
      if (originalRequest.url?.includes('/auth/refresh')) {
        useAuthStore.getState().clearAuth();
        throw transformError(error);
      }

      if (isRefreshing) {
        // Wait for the refresh to complete
        return new Promise((resolve) => {
          subscribeTokenRefresh((token: string) => {
            if (originalRequest.headers) {
              originalRequest.headers['Authorization'] = `Bearer ${token}`;
            }
            resolve(api(originalRequest as InternalAxiosRequestConfig));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const success = await useAuthStore.getState().refreshToken();
        
        if (success) {
          const newToken = useAuthStore.getState().tokens?.accessToken;
          if (newToken) {
            onTokenRefreshed(newToken);
            if (originalRequest.headers) {
              originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
            }
            return api(originalRequest as InternalAxiosRequestConfig);
          }
        }

        // Refresh failed - clear auth and redirect
        useAuthStore.getState().clearAuth();
        globalThis.location.href = '/login';
        throw transformError(error);
      } catch (refreshError) {
        useAuthStore.getState().clearAuth();
        globalThis.location.href = '/login';
        throw refreshError instanceof AxiosError ? transformError(refreshError as AxiosError<ApiErrorResponse>) : refreshError;
      } finally {
        isRefreshing = false;
      }
    }

    // Handle 403 Forbidden
    if (error.response?.status === 403) {
      const errorData = error.response.data;
      const errorCode = errorData.error?.code;

      if (errorCode === 'ACCOUNT_LOCKED') {
        // Handle locked account
        console.error('Account is locked');
      } else if (errorCode === 'EMAIL_NOT_VERIFIED') {
        // Handle unverified email
        console.error('Email not verified');
      }
    }

    // Handle 429 Too Many Requests
    if (error.response?.status === 429) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const retryAfter = error.response.headers['retry-after'];
      console.error(`Rate limited. Retry after ${retryAfter} seconds`);
    }

    // Transform error to consistent format and throw
    throw transformError(error);
  }
);

// Transform API error to consistent format
function transformError(error: AxiosError<ApiErrorResponse>): ApiError {
  if (error.response) {
    const data = error.response.data;
    const message = data.error?.message ?? 'An error occurred';
    return new ApiError(
      message,
      data.error?.code,
      data.error?.details,
      error.response.status
    );
  }

  if (error.request) {
    return new ApiError('Network error. Please check your connection.', 'NETWORK_ERROR');
  }

  return new ApiError(error.message || 'An unexpected error occurred', 'UNKNOWN_ERROR');
}

// Helper functions for common HTTP methods with proper typing
export const fetcher = <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
  api.get<T, AxiosResponse<T>>(url, config).then((res: AxiosResponse<T>): T => res.data);

export const poster = <T, D = Record<string, unknown>>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> =>
  api.post<T, AxiosResponse<T>, D>(url, data, config).then((res: AxiosResponse<T>): T => res.data);

export const putter = <T, D = Record<string, unknown>>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> =>
  api.put<T, AxiosResponse<T>, D>(url, data, config).then((res: AxiosResponse<T>): T => res.data);

export const patcher = <T, D = Record<string, unknown>>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig
): Promise<T> =>
  api.patch<T, AxiosResponse<T>, D>(url, data, config).then((res: AxiosResponse<T>): T => res.data);

export const deleter = <T>(url: string, config?: AxiosRequestConfig): Promise<T> =>
  api.delete<T, AxiosResponse<T>>(url, config).then((res: AxiosResponse<T>): T => res.data);

export default api;
