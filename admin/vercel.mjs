// Vercel runs this at build time. Set BACKEND_URL in the project's Environment Variables.
const value = (process.env.BACKEND_URL ?? '').trim().replace(/\/+$/, '');

// stop the deploy with a clear message rather than publish a panel that cannot log in
if (!/^https?:\/\/[^/\s]+$/.test(value)) {
  throw new Error('Set BACKEND_URL to the backend address, for example https://my-api.onrender.com (no path).');
}

export const config = {
  rewrites: [
    { source: '/api/:path*', destination: `${value}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
  headers: [
    // browsers must always check for a newer service worker
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // must stay same-origin: "no-referrer" makes browsers send Origin: null, which the API rejects
        { key: 'Referrer-Policy', value: 'same-origin' },
      ],
    },
  ],
};
