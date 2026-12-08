// Makes the app installable and lets it open on a poor connection.
// Only the app's own files are kept. API replies are never stored, so no private data stays behind.
const PREFIX = 'pf-admin-';
const CACHE = `${PREFIX}v1`;
const SHELL = '/';
const LIMIT = 120;

// the page and the code of every screen, so an installed app can open any of them offline
async function saveFiles(cache) {
  const files = await fetch('/precache.json', { cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : []))
    .catch(() => []);
  await Promise.all(files.map((name) => cache.add(name).catch(() => {})));
  await trim(cache);
}

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.add(SHELL);
  await saveFiles(cache);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const isPage = (response) => (response.headers.get('content-type') || '').includes('text/html');

// new deploys add new file names, so the oldest ones are dropped
async function trim(cache) {
  const keys = (await cache.keys()).filter((request) => new URL(request.url).pathname !== SHELL);
  await Promise.all(keys.slice(0, Math.max(0, keys.length - LIMIT)).map((request) => cache.delete(request)));
}

// the page itself: always the newest from the network, the saved copy only when offline
async function page(event) {
  let response;
  try {
    response = await fetch(event.request);
  } catch (error) {
    const saved = await caches.match(SHELL);
    if (saved) return saved;
    throw error;
  }
  // saved in the background: a full or blocked storage must never stop the page
  if (response.ok && isPage(response)) event.waitUntil(remember(response.clone()).catch(() => {}));
  return response;
}

// a changed page means a new deploy, so the new screens are saved as well
async function remember(response) {
  const cache = await caches.open(CACHE);
  const previous = await cache.match(SHELL);
  const [before, after] = await Promise.all([previous?.text(), response.clone().text()]);
  await cache.put(SHELL, response);
  if (before !== after) await saveFiles(cache);
}

// built files carry a hash in their name and never change
async function file(event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  // the server may add "Vary: Origin", which would hide the copy saved at install
  const saved = await cache.match(request, { ignoreVary: true });
  if (saved) return saved;
  const response = await fetch(request);
  // a missing file is answered with the page, which must not be saved under the file's name
  if (response.ok && !isPage(response)) {
    event.waitUntil(cache.put(request, response.clone()).then(() => trim(cache)).catch(() => {}));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin || /^\/(api|share)(\/|$)/.test(pathname)) return;

  if (/^\/(assets|icons)\//.test(pathname)) event.respondWith(file(event));
  // addresses with a dot are real files such as sitemap.xml, not app pages
  else if (request.mode === 'navigate' && !pathname.includes('.')) event.respondWith(page(event));
});
