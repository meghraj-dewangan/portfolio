import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // free hosting can take a while to wake up, so keep trying for server errors
      retry: (count, error) => !(error?.response?.status < 500) && count < 4,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
  },
});
