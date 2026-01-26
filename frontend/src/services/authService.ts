import api from './api';
import type {
  User,
  LoginCredentials,
  RegisterData,
  UpdateProfileData,
  AuthResponse,
  TokenResponse,
} from '@/types';

interface MeResponse {
  user: User;
}

interface MessageResponse {
  message: string;
}

interface ProfileUpdateResponse {
  user: User;
  message: string;
}

interface PasswordStrengthResponse {
  strength: 'weak' | 'medium' | 'strong' | 'very_strong';
  score: number;
  errors?: string[];
}

interface SessionResponse {
  id: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
}

export const authService = {
  /**
   * Register a new user
   */
  async register(data: RegisterData): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/register', data);
    return response.data;
  },

  /**
   * Login with email and password
   */
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/auth/login', credentials);
    return response.data;
  },

  /**
   * Logout the current user
   */
  async logout(refreshToken: string): Promise<void> {
    await api.post('/auth/logout', { refreshToken });
  },

  /**
   * Logout from all sessions
   */
  async logoutAll(): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/logout-all');
    return response.data;
  },

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string): Promise<TokenResponse> {
    const response = await api.post<TokenResponse>('/auth/refresh', { refreshToken });
    return response.data;
  },

  /**
   * Get current user
   */
  async getMe(): Promise<MeResponse> {
    const response = await api.get<MeResponse>('/auth/me');
    return response.data;
  },

  /**
   * Update user profile
   */
  async updateProfile(data: UpdateProfileData): Promise<ProfileUpdateResponse> {
    const response = await api.put<ProfileUpdateResponse>('/auth/profile', data);
    return response.data;
  },

  /**
   * Change password
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return response.data;
  },

  /**
   * Request password reset
   */
  async forgotPassword(email: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/request-password-reset', { email });
    return response.data;
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, newPassword: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/reset-password', {
      token,
      newPassword,
    });
    return response.data;
  },

  /**
   * Verify email with token
   */
  async verifyEmail(token: string): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/verify-email', { token });
    return response.data;
  },

  /**
   * Resend verification email
   */
  async resendVerificationEmail(): Promise<MessageResponse> {
    const response = await api.post<MessageResponse>('/auth/resend-verification');
    return response.data;
  },

  /**
   * Check password strength
   */
  async checkPasswordStrength(password: string): Promise<PasswordStrengthResponse> {
    const response = await api.post<PasswordStrengthResponse>('/auth/check-password-strength', {
      password,
    });
    return response.data;
  },

  /**
   * Get active sessions
   */
  async getSessions(): Promise<{ sessions: SessionResponse[] }> {
    const response = await api.get<{ sessions: SessionResponse[] }>('/auth/sessions');
    return response.data;
  },

  /**
   * Revoke a session
   */
  async revokeSession(sessionId: string): Promise<MessageResponse> {
    const response = await api.delete<MessageResponse>(`/auth/sessions/${sessionId}`);
    return response.data;
  },
};

export default authService;
