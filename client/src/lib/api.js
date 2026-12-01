import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'),
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('pulsechat_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 && !String(error.config?.url || '').includes('/auth/login')) {
      window.dispatchEvent(new Event('pulsechat:unauthorized'));
    }
    return Promise.reject(error);
  },
);

export default api;
