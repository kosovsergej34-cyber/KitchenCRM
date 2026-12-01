import { create } from 'zustand';
import axios from 'axios';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem('accessToken'),
  setAuth: (user) => set({ user, isAuthenticated: true }),
  logout: () => {
    // Серверный отзыв refresh-токена (fire-and-forget)
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      void axios.post('/api/v1/auth/logout', { refreshToken }).catch(() => undefined);
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    set({ user: null, isAuthenticated: false });
  },
}));
