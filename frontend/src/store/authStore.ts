import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { authService } from '@/services/authService';
import type { User, LoginCredentials, RegisterData, UpdateProfileData } from '@/types';

// Token expiry buffer (refresh 1 minute before expiry)
const TOKEN_REFRESH_BUFFER = 60 * 1000;

interface TokenData {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  expiresAt: number; // Timestamp when access token expires
}

interface AuthState {
  // State
  user: User | null;
  tokens: TokenData | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  // Token refresh timer
  refreshTimer: ReturnType<typeof setTimeout> | null;

  // Actions
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<boolean>;
  fetchUser: () => Promise<void>;
  updateProfile: (data: UpdateProfileData) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  verifyEmail: (token: string) => Promise<void>;

  // Internal actions
  setUser: (user: User | null) => void;
  setTokens: (tokens: TokenData | null) => void;
  setError: (error: string | null) => void;
  setLoading: (loading: boolean) => void;
  initialize: () => Promise<void>;
  clearAuth: () => void;
  scheduleTokenRefresh: () => void;
  cancelTokenRefresh: () => void;
}

// Decode JWT to get expiry (without validation - that's server side)
function decodeTokenExpiry(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const payload = JSON.parse(atob(parts[1] ?? '')) as { exp?: number };
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,
      error: null,
      refreshTimer: null,

      // Set user
      setUser: (user) => {
        set({ user, isAuthenticated: !!user });
      },

      // Set tokens
      setTokens: (tokens) => {
        set({ tokens });
        if (tokens) {
          get().scheduleTokenRefresh();
        } else {
          get().cancelTokenRefresh();
        }
      },

      // Set error
      setError: (error) => {
        set({ error });
      },

      // Set loading
      setLoading: (loading) => {
        set({ isLoading: loading });
      },

      // Clear all auth state
      clearAuth: () => {
        get().cancelTokenRefresh();
        set({
          user: null,
          tokens: null,
          isAuthenticated: false,
          error: null,
        });
      },

      // Schedule token refresh
      scheduleTokenRefresh: () => {
        const { tokens, refreshTimer } = get();

        // Clear existing timer
        if (refreshTimer) {
          clearTimeout(refreshTimer);
        }

        if (!tokens) {
          return;
        }

        const now = Date.now();
        const refreshTime = tokens.expiresAt - TOKEN_REFRESH_BUFFER;
        const delay = Math.max(0, refreshTime - now);

        if (delay <= 0) {
          // Token already expired or about to expire, refresh immediately
          void get().refreshToken();
          return;
        }

        const timer = setTimeout(() => {
          void get().refreshToken();
        }, delay);

        set({ refreshTimer: timer });
      },

      // Cancel token refresh
      cancelTokenRefresh: () => {
        const { refreshTimer } = get();
        if (refreshTimer) {
          clearTimeout(refreshTimer);
          set({ refreshTimer: null });
        }
      },

      // Initialize auth state
      initialize: async () => {
        const { tokens, isInitialized } = get();

        if (isInitialized) {
          return;
        }

        set({ isLoading: true });

        try {
          if (tokens?.accessToken) {
            // Check if access token is still valid
            const expiry = tokens.expiresAt;
            const now = Date.now();

            if (expiry && expiry > now) {
              // Token is valid, fetch user
              await get().fetchUser();
              get().scheduleTokenRefresh();
            } else if (tokens.refreshToken) {
              // Access token expired, try to refresh
              const success = await get().refreshToken();
              if (success) {
                await get().fetchUser();
              }
            }
          }
        } catch (error) {
          console.error('Auth initialization failed:', error);
          get().clearAuth();
        } finally {
          set({ isLoading: false, isInitialized: true });
        }
      },

      // Login
      login: async (credentials) => {
        set({ isLoading: true, error: null });

        try {
          const response = await authService.login(credentials);

          const expiresAt =
            decodeTokenExpiry(response.tokens.accessToken) ??
            Date.now() + response.tokens.expiresIn * 1000;

          const tokens: TokenData = {
            accessToken: response.tokens.accessToken,
            refreshToken: response.tokens.refreshToken,
            expiresIn: response.tokens.expiresIn,
            expiresAt,
          };

          set({
            user: response.user,
            tokens,
            isAuthenticated: true,
            error: null,
          });

          get().scheduleTokenRefresh();
        } catch (error: unknown) {
          // Extract structured error message from API response
          const axiosErr = error as { response?: { data?: { error?: { message?: string } } } };
          const apiMessage = axiosErr.response?.data?.error?.message;
          const message = apiMessage ?? (error instanceof Error ? error.message : 'Login failed');
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Register
      register: async (data) => {
        set({ isLoading: true, error: null });

        try {
          const response = await authService.register(data);

          const expiresAt =
            decodeTokenExpiry(response.tokens.accessToken) ??
            Date.now() + response.tokens.expiresIn * 1000;

          const tokens: TokenData = {
            accessToken: response.tokens.accessToken,
            refreshToken: response.tokens.refreshToken,
            expiresIn: response.tokens.expiresIn,
            expiresAt,
          };

          set({
            user: response.user,
            tokens,
            isAuthenticated: true,
            error: null,
          });

          get().scheduleTokenRefresh();
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Registration failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Logout
      logout: async () => {
        const { tokens } = get();

        try {
          if (tokens?.refreshToken) {
            await authService.logout(tokens.refreshToken);
          }
        } catch (error) {
          // Ignore logout errors - we're logging out anyway
          console.error('Logout error:', error);
        } finally {
          get().clearAuth();
        }
      },

      // Refresh token
      refreshToken: async () => {
        const { tokens } = get();

        if (!tokens?.refreshToken) {
          get().clearAuth();
          return false;
        }

        try {
          const response = await authService.refreshToken(tokens.refreshToken);

          const expiresAt =
            decodeTokenExpiry(response.accessToken) ?? Date.now() + response.expiresIn * 1000;

          const newTokens: TokenData = {
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
            expiresIn: response.expiresIn,
            expiresAt,
          };

          set({ tokens: newTokens });
          get().scheduleTokenRefresh();

          return true;
        } catch (error) {
          console.error('Token refresh failed:', error);
          get().clearAuth();
          return false;
        }
      },

      // Fetch current user
      fetchUser: async () => {
        try {
          const response = await authService.getMe();
          set({ user: response.user, isAuthenticated: true });
        } catch (error) {
          console.error('Failed to fetch user:', error);
          throw error;
        }
      },

      // Update profile
      updateProfile: async (data) => {
        set({ isLoading: true, error: null });

        try {
          const response = await authService.updateProfile(data);
          set({ user: response.user });
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Profile update failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Change password
      changePassword: async (currentPassword, newPassword) => {
        set({ isLoading: true, error: null });

        try {
          await authService.changePassword(currentPassword, newPassword);
          // After password change, tokens are invalidated
          get().clearAuth();
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Password change failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Request password reset
      requestPasswordReset: async (email) => {
        set({ isLoading: true, error: null });

        try {
          await authService.forgotPassword(email);
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Password reset request failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Reset password
      resetPassword: async (token, newPassword) => {
        set({ isLoading: true, error: null });

        try {
          await authService.resetPassword(token, newPassword);
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Password reset failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      // Verify email
      verifyEmail: async (token) => {
        set({ isLoading: true, error: null });

        try {
          await authService.verifyEmail(token);
          // Update user to reflect verified status
          const { user } = get();
          if (user) {
            set({ user: { ...user, isEmailVerified: true } });
          }
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : 'Email verification failed';
          set({ error: message });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        tokens: state.tokens,
        user: state.user,
      }),
    }
  )
);

// Selector hooks for common use cases
export const useUser = () => useAuthStore((state) => state.user);
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);
export const useAuthLoading = () => useAuthStore((state) => state.isLoading);
export const useAuthError = () => useAuthStore((state) => state.error);

// Check if user has specific role
export const useHasRole = (roles: string | string[]) => {
  const user = useAuthStore((state) => state.user);
  if (!user) {
    return false;
  }

  const roleArray = Array.isArray(roles) ? roles : [roles];
  return roleArray.includes(user.role) || user.role === 'SUPER_ADMIN';
};

// Check if user can access a restaurant
export const useCanAccessRestaurant = (restaurantId: string) => {
  const user = useAuthStore((state) => state.user);
  if (!user) {
    return false;
  }
  if (user.role === 'SUPER_ADMIN') {
    return true;
  }
  return user.restaurantId === restaurantId;
};

// Get access token for API calls
export const getAccessToken = () => {
  return useAuthStore.getState().tokens?.accessToken ?? null;
};
