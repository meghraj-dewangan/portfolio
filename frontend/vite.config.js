import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Puts env values into index.html and writes robots.txt for the configured domain. */
function siteMeta(env) {
  const name = env.VITE_APP_NAME || 'My Portfolio';
  const description = env.VITE_APP_DESCRIPTION || 'Projects, skills and experience.';
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/+$/, '');

  return {
    name: 'site-meta',
    transformIndexHtml: (html) =>
      html.replaceAll('__APP_NAME__', escapeHtml(name)).replaceAll('__APP_DESCRIPTION__', escapeHtml(description)),
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
      });
    },
  };
}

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
  const target = env.BACKEND_URL || 'http://localhost:5000';
  const server = {
    port: Number(env.VITE_PORT) || 5173,
    strictPort: true,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/sitemap.xml': { target, changeOrigin: true },
    },
  };

  const appName = env.VITE_APP_NAME || 'My Portfolio';
  const manifest = webManifest({
    name: appName,
    short_name: appName,
    description: env.VITE_APP_DESCRIPTION || 'Projects, skills and experience.',
    background_color: '#fafafc',
    theme_color: '#fafafc',
  });

  return {
    plugins: [react(), tailwindcss(), siteMeta(env), manifest],
    server,
    preview: server,
    build: {
      rolldownOptions: {
        output: {
          // libraries change less often than the app, so browsers keep them cached
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
            ],
          },
        },
      },
    },
  };
});
