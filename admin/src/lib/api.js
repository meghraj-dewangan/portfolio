import axios from 'axios';
import { env } from '../config/env.js';
import { endSession, queryClient } from './queryClient.js';

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: env.apiTimeout,
  withCredentials: true,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

let refreshing = null;

// An expired access token is renewed once, then the failed request is repeated.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (response?.status === 401 && response.data?.code === 'UNAUTHENTICATED' && config && !config.retried) {
      config.retried = true;
      try {
        refreshing ??= api.post('/auth/refresh').finally(() => {
          refreshing = null;
        });
        await refreshing;
        return api(config);
      } catch (refreshError) {
        // only a rejected session logs you out, not a dropped connection
        if (refreshError.response?.status === 401) endSession(queryClient);
        else return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export const unwrap = (response) => response.data.data;
export const get = (url, config) => api.get(url, config).then(unwrap);

export function errorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (error?.request && !error.response) return 'Cannot reach the server. Check your connection.';
  if (error?.response?.status >= 500) return 'The server is unavailable right now. Please try again.';
  return error?.message || 'Something went wrong';
}

export const fieldErrors = (error) => error?.response?.data?.errors ?? {};
