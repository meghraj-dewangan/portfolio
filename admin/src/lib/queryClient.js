import { QueryClient } from '@tanstack/react-query';

/** Signs the app out and drops everything cached, so the next person sees none of it. */
export function endSession(client) {
  client.setQueryData(['me'], null);
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // client errors will not fix themselves
      retry: (count, error) => !(error?.response?.status < 500) && count < 2,
    },
  },
});
