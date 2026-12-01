import axios, { type AxiosInstance, type AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * Staff API-клиент (внутренняя CRM).
 * - подставляет staff accessToken;
 * - при 401 один раз пытается обновить пару токенов через /auth/refresh
 *   и повторяет исходный запрос (пользователь не разлогинивается каждые 15 минут);
 * - при неудачном refresh — logout и редирект на /login.
 *
 * Для клиентского портала используйте отдельный portalApi (см. ./portal.ts):
 * staff-токен и portal-токен не взаимозаменяемы.
 */
const api: AxiosInstance = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Единый refresh для параллельных 401: все ждут один запрос
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;
  try {
    // Чистый axios: без интерсепторов, чтобы не зациклиться
    const { data } = await axios.post('/api/v1/auth/refresh', { refreshToken });
    const result = data.data as { accessToken: string; refreshToken: string };
    localStorage.setItem('accessToken', result.accessToken);
    localStorage.setItem('refreshToken', result.refreshToken);
    return result.accessToken;
  } catch {
    return null;
  }
}

function hardLogout() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  if (window.location.pathname !== '/login' && !window.location.pathname.startsWith('/portal')) {
    window.location.href = '/login';
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;

      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;

      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      hardLogout();
    }

    return Promise.reject(error);
  }
);

export default api;
