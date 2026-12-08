import { useQuery } from '@tanstack/react-query';
import { env } from '../config/env.js';
import { api } from '../lib/api.js';

/** The upload limit in force on the server; the env value covers the moment before it arrives. */
export function useMaxFileSizeMb() {
  const { data } = useQuery({
    queryKey: ['limits'],
    queryFn: async () => (await api.get('/admin/settings')).data.meta.maxFileSizeMb,
  });
  return data ?? env.maxFileSizeMb;
}
