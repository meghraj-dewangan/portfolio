import { useQuery } from '@tanstack/react-query';
import { get } from '../../lib/api.js';

/** How many unused recovery codes the signed-in admin has. */
export const useRecoveryStatus = () =>
  useQuery({ queryKey: ['recovery-codes'], queryFn: () => get('/auth/recovery-codes') });
