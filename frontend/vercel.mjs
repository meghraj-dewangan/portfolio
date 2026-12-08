// Vercel runs this at build time. Set BACKEND_URL in the project's Environment Variables.
const value = (process.env.BACKEND_URL ?? '').trim().replace(/\/+$/, '');

// stop the deploy with a clear message rather than publish a site whose API calls fail
if (!/^https?:\/\/[^/\s]+$/.test(value)) {
  throw new Error('Set BACKEND_URL to the backend address, for example https://my-api.onrender.com (no path).');
}

// link-preview bots do not run JavaScript, so the backend answers them
const BOTS = '.*(WhatsApp|facebookexternalhit|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot).*';

export const config = {
  rewrites: [
    {
      source: '/projects/:slug',
      has: [{ type: 'header', key: 'user-agent', value: BOTS }],
      destination: `${value}/share/projects/:slug`,
    },
    { source: '/api/:path*', destination: `${value}/api/:path*` },
    { source: '/sitemap.xml', destination: `${value}/sitemap.xml` },
    { source: '/(.*)', destination: '/index.html' },
  ],
  headers: [
    // browsers must always check for a newer service worker
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
    {
      source: '/assets/(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
};
