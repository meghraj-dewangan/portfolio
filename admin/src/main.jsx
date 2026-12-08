import '@fontsource-variable/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from 'sonner';
import { router } from './app/router.jsx';
import { ThemeProvider, useTheme } from './app/theme.jsx';
import { ConfirmProvider } from './components/ui/Confirm.jsx';
import { setupApp } from './lib/pwa.js';
import { queryClient } from './lib/queryClient.js';
import './styles/index.css';

function Toasts() {
  const { isDark } = useTheme();
  // the toast library sets its own font size, so match it to the panel
  return <Toaster theme={isDark ? 'dark' : 'light'} position="bottom-right" richColors closeButton toastOptions={{ style: { fontSize: 'var(--text-sm)' } }} />;
}

setupApp();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <ConfirmProvider>
          <RouterProvider router={router} />
        </ConfirmProvider>
        <Toasts />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
