import { create } from 'zustand';
import api from '../lib/axios';
import { User, LoginRequest, LoginResponse } from '../../shared/types';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  loading: false,

  login: async (credentials: LoginRequest) => {
    set({ loading: true });
    try {
      const response = await api.post<{ success: boolean; data: LoginResponse }>('/auth/login', credentials);
      const { token, user } = response.data.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ token, user, loading: false });
    } catch (err: any) {
      set({ loading: false });
      throw new Error(err.response?.data?.message || '登录失败');
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, token: null });
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as User;
        set({ token, user });
        const response = await api.get<{ success: boolean; data: User }>('/auth/me');
        set({ user: response.data.data });
        localStorage.setItem('user', JSON.stringify(response.data.data));
      } catch {
        set({ token: null, user: null });
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  },
}));
