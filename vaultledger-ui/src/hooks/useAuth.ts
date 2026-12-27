import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, api } from '@/services/api';

interface User {
  id: number;
  type: 'Customer' | 'Staff';
  fullName: string;
  role?: string;
  email?: string;
  username?: string;
  customerCode?: string;
  kycStatus?: string;
  permissions?: string[];
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
}

export function useAuth() {
  const [state, setState] = useState<{
    user: User | null;
    accessToken: string | null;
    refreshToken: string | null;
    isAuthenticated: boolean;
    loading: boolean;
  }>({
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    loading: true,
  });
  const navigate = useNavigate();

  // Initialize auth state from localStorage
  useEffect(() => {
    const initAuth = async () => {
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      const userStr = localStorage.getItem('user');

      if (accessToken && userStr) {
        try {
          const user = JSON.parse(userStr);
          
          // Set axios default header
          api.setAuthHeader(accessToken);
          
          setState({
            user,
            accessToken,
            refreshToken: refreshToken || null,
            isAuthenticated: true,
            loading: false,
          });

          // Verify token is still valid
          const response = await authApi.getCurrentUser();
          if (response) {
            setState(prev => ({ ...prev, user: response }));
          } else {
            await logout();
          }
        } catch (err) {
          // Token might be expired, try refresh
          const refreshed = await tryRefreshToken();
          if (!refreshed) {
            await logout();
          }
        }
      } else {
        setState(prev => ({ ...prev, loading: false }));
      }
    };

    initAuth();
  }, []);

  const tryRefreshToken = async (): Promise<boolean> => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return false;

    try {
      const response = await authApi.refreshToken(refreshToken);
      if (response?.accessToken) {
        localStorage.setItem('accessToken', response.accessToken);
        localStorage.setItem('refreshToken', response.refreshToken);
        localStorage.setItem('user', JSON.stringify(response.user));
        
        // Update axios default header
        api.setAuthHeader(response.accessToken);
        
        setState({
          user: response.user,
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          isAuthenticated: true,
          loading: false,
        });
        return true;
      }
    } catch (err) {
      // Refresh failed
    }
    return false;
  };

  const login = useCallback(async (email: string, password: string, isStaff: boolean) => {
    try {
      const response = isStaff
        ? await authApi.loginStaff(email, password)
        : await authApi.loginCustomer(email, password);

      const { accessToken, refreshToken, user } = response;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(user));

      // Set axios default header immediately
      api.setAuthHeader(accessToken);

      setState({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        loading: false,
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.response?.data?.error || 'Login failed' };
    }
  }, []);

  const register = useCallback(async (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    panNumber: string;
    aadhaarNumber?: string;
    phoneNumber?: string;
  }) => {
    try {
      const response = await authApi.registerCustomer(data);
      return { success: true, userId: (response as any).userId };
    } catch (err: any) {
      return { success: false, error: err.response?.data?.error || 'Registration failed' };
    }
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch (err) {
        // Ignore logout errors
      }
    }

    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    
    // Clear axios default header
    api.setAuthHeader(null);

    setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      loading: false,
    });

    // Navigate to login page after logout
    window.location.href = '/login';
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      await authApi.changePassword(currentPassword, newPassword);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.response?.data?.error || 'Failed to change password' };
    }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await authApi.requestPasswordReset(email);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.response?.data?.error || 'Failed to send reset email' };
    }
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    try {
      await authApi.resetPassword(token, newPassword);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.response?.data?.error || 'Failed to reset password' };
    }
  }, []);

  const hasPermission = useCallback((permission: string) => {
    if (!state.user?.permissions) return false;
    return state.user.permissions.includes(permission);
  }, [state.user?.permissions]);

  const getCurrentCustomer = useCallback(async () => {
    try {
      const response = await authApi.getCurrentUser();
      if (response) {
        setState(prev => ({ ...prev, user: response }));
        return response;
      }
      return null;
    } catch (err) {
      return null;
    }
  }, []);

  return {
    ...state,
    login,
    register,
    logout,
    changePassword,
    requestPasswordReset,
    resetPassword,
    getCurrentCustomer,
    hasPermission,
  };
}