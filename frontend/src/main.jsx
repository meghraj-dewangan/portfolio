import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './app/router.jsx';
import { SmoothScroll } from './app/smoothScroll.jsx';
import { ThemeProvider } from './app/theme.jsx';
import { setupApp } from './lib/pwa.js';
import { queryClient } from './lib/queryClient.js';
import './styles/index.css';

setupApp();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SmoothScroll>
          <RouterProvider router={router} />
        </SmoothScroll>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
