import axios from 'axios';
import { env } from '../config/env.js';

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: env.apiTimeout,
  // the backend refuses writes that lack this header (protects against cross-site posts)
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
});

export async function get(url) {
  const response = await api.get(url);
  // a wrong VITE_API_URL often returns an HTML page with status 200
  if (!response.data?.success) throw new Error('Unexpected response from the server');
  return response.data.data;
}

export function errorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  return 'Cannot reach the server right now. Please try again in a moment.';
}
