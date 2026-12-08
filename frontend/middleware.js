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

// link-preview bots do not run JavaScript, so the backend answers them
const BOTS = /WhatsApp|facebookexternalhit|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Discordbot/;

export const config = { matcher: ['/api/:path*', '/sitemap.xml', '/projects/:slug'] };

export default function middleware(request) {
  const url = new URL(request.url);
  const project = url.pathname.startsWith('/projects/');
  // ordinary visitors get the normal page
  if (project && !BOTS.test(request.headers.get('user-agent') ?? '')) return next();

  const target = backend();
  if (!target) return project ? next() : notConfigured();
  return project ? rewrite(new URL(`${target}/share${url.pathname}`)) : forward(target, url);
}
