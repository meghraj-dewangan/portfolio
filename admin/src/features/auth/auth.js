import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get } from '../../lib/api.js';
import { endSession } from '../../lib/queryClient.js';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await get('/auth/me');
      } catch (error) {
        if (error.response?.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
  });
}

export function useLogout() {
  const client = useQueryClient();
  return async () => {
    await api.post('/auth/logout').catch(() => {});
    endSession(client);
  };
}

export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'A capital letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'A small letter', test: (value) => /[a-z]/.test(value) },
  { label: 'A number', test: (value) => /\d/.test(value) },
  { label: 'A symbol', test: (value) => /[^A-Za-z0-9]/.test(value) },
];

export const isStrongPassword = (value) => PASSWORD_RULES.every((rule) => rule.test(value));
