import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { config, loadRuntime, saveRuntime } from '../src/config/runtime.js';
import { open, seal } from '../src/config/secretBox.js';
import { Admin } from '../src/modules/auth/admin.model.js';
import { AppConfig } from '../src/modules/integrations/appConfig.model.js';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { FileAsset } from '../src/modules/uploads/fileAsset.model.js';
import { outbox } from '../src/services/mail.service.js';
import { resetStorage } from '../src/storage/index.js';
import { API, OWNER, browser, loggedIn, pngImage, startApp, upload } from './helpers.js';

vi.mock('@googleapis/drive', async () => (await import('./fakeGoogle.js')).fakeGoogle());

const STAFF = { identifier: 'staff@example.com', password: 'Staff@12345' };

let ctx;
let owner;
let staff;

beforeAll(async () => {
  ctx = await startApp();
  owner = await loggedIn(ctx.app);
  await owner
    .post('/admin/users')
    .send({ name: 'Staff', email: STAFF.identifier, password: STAFF.password })
    .expect(201);
  staff = await loggedIn(ctx.app, STAFF);
});
afterAll(() => ctx.stop());

const save = (values, currentPassword = OWNER.password) =>
  owner.patch('/admin/integrations').send({ currentPassword, values });
const read = async () => (await owner.get('/admin/integrations').expect(200)).body.data;
const stored = async () => (await AppConfig.findOne({ key: 'main' }).lean())?.values ?? {};

const GOOGLE = {
  GOOGLE_CLIENT_ID: 'client-id.apps.example.test',
  GOOGLE_CLIENT_SECRET: 'super-secret-client-value',
};

describe('secret encryption', () => {
  it('round trips, and rejects altered or moved values', () => {
    const sealed = seal('hello secret', 'A');
    expect(sealed).not.toContain('hello');
    expect(open(sealed, 'A')).toBe('hello secret');
    expect(open(sealed, 'B')).toBeNull();
    expect(open(`${sealed.slice(0, -2)}xx`, 'A')).toBeNull();
    expect(open('plain text', 'A')).toBeNull();
  });
});

describe('access', () => {
  it('is closed to visitors and to non-owner admins', async () => {
    await request(ctx.app).get(`${API}/admin/integrations`).expect(401);
    await staff.get('/admin/integrations').expect(403);
    await staff.patch('/admin/integrations').send({ currentPassword: STAFF.password, values: {} }).expect(403);
    await staff.post('/admin/integrations/google/connect').send({ currentPassword: STAFF.password }).expect(403);
  });

  it('asks for the password again before any change', async () => {
    const res = await save({ MAX_FILE_SIZE_MB: 2 }, 'Wrong@12345').expect(422);
    expect(res.body.errors.currentPassword).toBeDefined();
    await owner.patch('/admin/integrations').send({ values: { MAX_FILE_SIZE_MB: 2 } }).expect(422);
    expect(config('MAX_FILE_SIZE_MB')).toBe(5);
  });
});

describe('saved values and .env fallback', () => {
  it('reports where each value comes from', async () => {
    const { fields, receiver } = await read();
    expect(fields.MAX_FILE_SIZE_MB).toMatchObject({ source: 'env', value: 5 });
    expect(fields.LOGIN_MAX_ATTEMPTS).toMatchObject({ source: 'default', value: 5 });
    expect(fields.RESEND_API_KEY).toMatchObject({ source: 'none', configured: false });
    expect(receiver).toBe(OWNER.identifier);
  });

  it('stores secrets encrypted and never sends them back', async () => {
    const key = 're_live_abcdefgh12345678';
    const res = await save({ RESEND_API_KEY: key }).expect(200);

    expect(JSON.stringify(res.body)).not.toContain(key);
    expect(res.body.data.fields.RESEND_API_KEY).toEqual({
      source: 'admin',
      fallbackSource: 'none',
      configured: true,
      hint: '••••5678',
      unreadable: false,
    });
    expect((await stored()).RESEND_API_KEY).toMatch(/^v1\./);
    expect(JSON.stringify(await stored())).not.toContain(key);

    // as after a restart
    await loadRuntime();
    expect(config('RESEND_API_KEY')).toBe(key);
  });

  it('goes back to .env when a saved value is cleared', async () => {
    await save({ MAX_FILE_SIZE_MB: 12, RESEND_API_KEY: null }).expect(200);
    expect(config('MAX_FILE_SIZE_MB')).toBe(12);

    const res = await save({ MAX_FILE_SIZE_MB: null }).expect(200);
    expect(res.body.data.fields.MAX_FILE_SIZE_MB).toMatchObject({ source: 'env', value: 5 });
    expect(res.body.data.fields.RESEND_API_KEY.configured).toBe(false);
    expect(await stored()).toEqual({});
  });

  it.each([
    ['JWT_ACCESS_SECRET', 'x'.repeat(40)],
    ['MONGODB_URI', 'mongodb://elsewhere/db'],
    ['STORAGE_DRIVER', 'ftp'],
    ['MAIL_FROM', 'not an address'],
    ['CONTACT_RECEIVER_EMAIL', 'nobody'],
    ['MAX_FILE_SIZE_MB', 500],
    ['LOGIN_MAX_ATTEMPTS', 1],
    ['APP_TIMEZONE', 'Mars/Olympus'],
    ['DEFAULT_COUNTRY_CODE', 'abc'],
    ['GOOGLE_DRIVE_ROOT_FOLDER', 'a/b'],
  ])('refuses %s = %s', async (key, value) => {
    const res = await save({ [key]: value }).expect(422);
    expect(res.body.errors[key]).toBeDefined();
    expect(await stored()).toEqual({});
  });

  it('treats a secret it cannot decrypt as unset and lets it be cleared', async () => {
    await AppConfig.updateOne({ key: 'main' }, { 'values.RESEND_API_KEY': 'v1.aaaa.bbbb.cccc' }, { upsert: true });
    await loadRuntime();

    const { fields } = await read();
    expect(fields.RESEND_API_KEY).toMatchObject({ configured: false, unreadable: true });
    await save({ RESEND_API_KEY: null }).expect(200);
    expect(await stored()).toEqual({});
  });

  it('records a security notification without the values', async () => {
    await Notification.deleteMany({});
    await save({ RESEND_API_KEY: 're_notify_abcdefgh9999' }).expect(200);
    const [note] = await Notification.find({ type: 'security' });
    expect(note.body).toContain('Resend API key');
    expect(note.body).not.toContain('re_notify');
    await save({ RESEND_API_KEY: null }).expect(200);
  });
});

describe('settings take effect without a restart', () => {
  it('applies the upload size limit', async () => {
    await save({ MAX_FILE_SIZE_MB: 1 }).expect(200);
    const res = await upload(owner, Buffer.alloc(1.5 * 1024 * 1024), { category: 'profile' }).expect(413);
    expect(res.body.message).toContain('1MB');

    const settings = await staff.get('/admin/settings').expect(200);
    expect(settings.body.meta.maxFileSizeMb).toBe(1);
    await save({ MAX_FILE_SIZE_MB: null }).expect(200);
    await upload(owner, await pngImage(), { category: 'profile' }).expect(201);
  });

  it('applies the lock rules', async () => {
    await save({ LOGIN_MAX_ATTEMPTS: 3, LOGIN_LOCK_MINUTES: 45 }).expect(200);
    const attempt = () => browser(ctx.app).post('/auth/login').send({ ...STAFF, password: 'Nope@12345' });
    await attempt().expect(401);
    await attempt().expect(401);
    const res = await attempt().expect(423);
    expect(res.body.message).toContain('45 minute');

    await Admin.updateOne({ email: STAFF.identifier }, { failedAttempts: 0, $unset: { lockUntil: 1 } });
    await save({ LOGIN_MAX_ATTEMPTS: null, LOGIN_LOCK_MINUTES: null }).expect(200);
  });

  it('sends contact messages to the chosen address from the chosen sender', async () => {
    await save({ CONTACT_RECEIVER_EMAIL: 'inbox@example.com', MAIL_FROM: 'My Site <hello@example.com>' }).expect(200);
    outbox.length = 0;
    await browser(ctx.app)
      .post('/contact')
      .send({ name: 'Visitor', email: 'visitor@example.com', message: 'Hello from the integrations test' })
      .expect(201);

    expect(outbox.at(-1)).toMatchObject({ to: 'inbox@example.com', from: 'My Site <hello@example.com>' });
    await save({ CONTACT_RECEIVER_EMAIL: null, MAIL_FROM: null }).expect(200);
  });

  it('sends a test email only once a key exists', async () => {
    await owner.post('/admin/integrations/test-email').expect(422);
    await save({ RESEND_API_KEY: 're_test_abcdefgh12345678' }).expect(200);
    outbox.length = 0;
    const res = await owner.post('/admin/integrations/test-email').expect(200);
    expect(res.body.message).toContain(OWNER.identifier);
    expect(outbox).toHaveLength(1);
    await save({ RESEND_API_KEY: null }).expect(200);
  });
});

describe('Google Drive from the admin panel', () => {
  it('will not switch to a Drive that is not set up or does not work', async () => {
    const missing = await save({ STORAGE_DRIVER: 'drive' }).expect(422);
    expect(missing.body.message).toContain('not configured');

    const revoked = await save({ ...GOOGLE, GOOGLE_REFRESH_TOKEN: 'revoked-token', STORAGE_DRIVER: 'drive' }).expect(422);
    expect(revoked.body.message).toContain('Connect Google Drive again');
    expect(config('STORAGE_DRIVER')).toBe('local');
    expect(await stored()).toEqual({});
  });

  it('needs the client id and secret before connecting', async () => {
    await owner.post('/admin/integrations/google/connect').send({ currentPassword: OWNER.password }).expect(422);
    await save(GOOGLE).expect(200);
  });

  const connect = async () => {
    const res = await owner
      .post('/admin/integrations/google/connect')
      .send({ currentPassword: OWNER.password })
      .expect(200);
    return new URL(res.body.data.url);
  };
  // Google redirects a plain browser here: no cookies, no custom headers
  const callback = (query) => request(ctx.app).get(`${API}/integrations/google/callback`).query(query).expect(302);

  it('rejects a callback it did not start', async () => {
    const res = await callback({ code: 'abc', state: 'forged' });
    expect(res.headers.location).toBe('http://localhost:5174/integrations?google=expired');
    expect(config('GOOGLE_REFRESH_TOKEN')).toBeUndefined();
  });

  it('reports a refusal or a failed sign-in and changes nothing', async () => {
    let url = await connect();
    const denied = await callback({ error: 'access_denied', state: url.searchParams.get('state') });
    expect(denied.headers.location).toContain('google=denied');

    url = await connect();
    const failed = await callback({ code: 'broken', state: url.searchParams.get('state') });
    expect(failed.headers.location).toContain('google=failed');
    expect(config('STORAGE_DRIVER')).toBe('local');
  });

  it('connects once, switches uploads to Drive and keeps old files readable', async () => {
    const local = await upload(owner, await pngImage(), { category: 'profile' }).expect(201);

    const url = await connect();
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:5000/api/v1/integrations/google/callback');
    const state = url.searchParams.get('state');
    const res = await callback({ code: 'good', state });
    expect(res.headers.location).toContain('google=connected');
    expect(config('GOOGLE_REFRESH_TOKEN')).toBe('refresh-token-from-good');
    expect(config('STORAGE_DRIVER')).toBe('drive');
    expect((await stored()).GOOGLE_REFRESH_TOKEN).toMatch(/^v1\./);

    // the ticket works only once
    const again = await callback({ code: 'good', state });
    expect(again.headers.location).toContain('google=expired');

    const data = await read();
    expect(data.storage).toMatchObject({ driver: 'drive', ok: true });
    expect(JSON.stringify(data)).not.toContain('refresh-token-from-good');
    await owner.post('/admin/integrations/test-storage').expect(200);

    const remote = await upload(owner, await pngImage(), { category: 'profile' }).expect(201);
    expect((await FileAsset.findById(remote.body.data.id)).driver).toBe('drive');
    for (const asset of [local, remote]) {
      await request(ctx.app).get(new URL(asset.body.data.url).pathname).expect(200);
    }
    expect((await read()).filesInDrive).toBe(1);
  });

  it('does not let a working Drive be broken', async () => {
    const res = await save({ GOOGLE_REFRESH_TOKEN: 'revoked-token' }).expect(422);
    expect(res.body.message).toContain('switch uploads to the local folder first');
    expect(config('GOOGLE_REFRESH_TOKEN')).toBe('refresh-token-from-good');
  });

  it('lets a broken Drive be repaired', async () => {
    // as when .env says "drive" but no token has been added yet
    await saveRuntime({ GOOGLE_REFRESH_TOKEN: null });
    resetStorage(); // saveRuntime is the raw write, so drop the signed-in client by hand
    await save({ GOOGLE_CLIENT_SECRET: 'another-secret-value' }).expect(200);
    await save({ GOOGLE_REFRESH_TOKEN: 'refresh-token-pasted-by-hand' }).expect(200);
    await owner.post('/admin/integrations/test-storage').expect(200);
  });

  it('can be switched back to the local folder', async () => {
    await save({ STORAGE_DRIVER: null, GOOGLE_REFRESH_TOKEN: null }).expect(200);
    expect(config('STORAGE_DRIVER')).toBe('local');
    const res = await upload(owner, await pngImage(), { category: 'profile' }).expect(201);
    expect((await FileAsset.findById(res.body.data.id)).driver).toBe('local');
  });
});
