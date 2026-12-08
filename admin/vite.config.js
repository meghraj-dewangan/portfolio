import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** The web app manifest, built from env so the installed app carries your name. */
function webManifest(manifest) {
  const source = JSON.stringify(
    {
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      ...manifest,
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  );
  return {
    name: 'web-manifest',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(source);
      });
    },
    generateBundle(_options, bundle) {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source });
      // read by the service worker, which saves these files for offline use
      const code = Object.keys(bundle).filter((file) => /\.(js|css)$|-latin-wght-normal.*\.woff2$/.test(file));
      this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(code.map((file) => `/${file}`)) });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // a live build must not fall back to localhost defaults
  const missing = ['VITE_APP_NAME', 'VITE_SITE_URL'].filter((key) => !env[key]);
  if (env.VERCEL && missing.length) throw new Error(`Set these Environment Variables on Vercel: ${missing.join(', ')}`);
  const server = {
    port: Number(env.VITE_PORT) || 5174,
    strictPort: true,
    // same-origin API calls in development, so cookies just work
    proxy: { '/api': { target: env.BACKEND_URL || 'http://localhost:5000', changeOrigin: true } },
  };

  // the tab title comes from env too, with a fallback when it is not set
  const appName = (env.VITE_APP_NAME || 'Portfolio').replace(/[<>&"]/g, '');
  const title = { name: 'app-title', transformIndexHtml: (html) => html.replaceAll('__APP_NAME__', appName) };

  const manifest = webManifest({
    name: `${appName} Admin`,
    short_name: 'Admin',
    description: 'Manage your portfolio',
    background_color: '#fafafa',
    theme_color: '#ffffff',
    shortcuts: [
      { name: 'Messages', url: '/messages' },
      { name: 'New project', url: '/projects/new' },
    ],
  });

  return { plugins: [react(), tailwindcss(), title, manifest], server, preview: server };
});
