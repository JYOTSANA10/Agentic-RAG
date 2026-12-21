import axios from 'axios';
import { useAuthStore } from '../store/auth';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const config = err.config;

    if (!config?.url?.startsWith('/auth/') && [401, 403].includes(err.response?.status)) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
      return Promise.reject(err);
    }

    // Auto-retry once on 502/503/504 (Render cold-start gateway wakeups)
    if (
      config?.method === 'get' &&
      !config._retry &&
      [502, 503, 504].includes(err.response?.status)
    ) {
      config._retry = true;
      await new Promise((resolve) => setTimeout(resolve, 3500));
      return api(config);
    }

    return Promise.reject(err);
  }
);

export default api;
