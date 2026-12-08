import { next, rewrite } from '@vercel/functions';

/** Sends API requests to the backend named in the BACKEND_URL environment variable. */
const backend = () => {
  const value = (process.env.BACKEND_URL ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+$/.test(value) ? value : null;
};

const notConfigured = () =>
  Response.json(
    { success: false, message: 'Set BACKEND_URL in Vercel (for example https://my-api.onrender.com), then redeploy.' },
    { status: 500 },
  );

const forward = (target, url) => rewrite(new URL(target + url.pathname + url.search));

export const config = { matcher: ['/api/:path*'] };

export default function middleware(request) {
  const target = backend();
  return target ? forward(target, new URL(request.url)) : notConfigured();
}
