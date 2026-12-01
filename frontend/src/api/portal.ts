import axios, { type AxiosInstance } from 'axios';

/**
 * Отдельный API-клиент клиентского портала.
 * Использует ТОЛЬКО portalToken (aud=portal) и никогда не подставляет
 * staff accessToken. Ошибки авторизации не редиректят на CRM /login —
 * клиент остаётся на странице портала.
 */
const portalApi: AxiosInstance = axios.create({
  baseURL: '/api/v1/portal',
  headers: { 'Content-Type': 'application/json' },
});

portalApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('portalToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

portalApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Токен портала истёк — чистим только его, без ухода с портала
      localStorage.removeItem('portalToken');
    }
    return Promise.reject(error);
  }
);

export default portalApi;
