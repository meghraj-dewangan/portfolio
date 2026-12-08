import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage } from '../lib/api.js';

/** Applies the new order on screen first and rolls back if the server refuses. */
export function useReorder(queryKey, endpoint) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (items) => api.patch(`${endpoint}/reorder`, { ids: items.map((item) => item.id) }),
    onMutate: (items) => {
      client.cancelQueries({ queryKey });
      const previous = client.getQueryData(queryKey);
      client.setQueryData(queryKey, items);
      return { previous };
    },
    onError: (error, _items, context) => {
      client.setQueryData(queryKey, context.previous);
      toast.error(errorMessage(error));
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
}
