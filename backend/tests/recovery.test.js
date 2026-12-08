import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveRuntime } from '../src/config/runtime.js';
import { Admin, Session } from '../src/modules/auth/admin.model.js';
import { ensureOwner } from '../src/seed/bootstrap.js';
import { mailProvider, outbox } from '../src/services/mail.service.js';
import { OWNER, browser, loggedIn, startApp } from './helpers.js';

let ctx;
let codes;
beforeAll(async () => {
  ctx = await startApp();
});
afterAll(() => ctx.stop());

const visitor = () => browser(ctx.app);
const NEW_PASSWORD = 'Fresh@12345';
const reset = (code, extra = {}) =>
  visitor()
    .post('/auth/reset-with-code')
    .send({ identifier: OWNER.identifier, code, password: NEW_PASSWORD, ...extra });
const options = async () => (await visitor().get('/auth/reset-options').expect(200)).body.data;

describe('reset by email is offered only when email is set up', () => {
  it('is off with no SMTP and no Resend key', async () => {
    expect(await options()).toEqual({ email: false, recoveryCode: true });
    outbox.length = 0;
    const res = await visitor().post('/auth/forgot-password').send({ identifier: OWNER.identifier }).expect(409);
    expect(res.body.code).toBe('MAIL_OFF');
    expect(outbox).toHaveLength(0);
  });

  it.each([
    ['SMTP without login', { SMTP_HOST: 'mail.example.test' }, 'smtp'],
    ['SMTP with login', { SMTP_HOST: 'mail.example.test', SMTP_USER: 'a@b.com', SMTP_PASSWORD: 'secret pass' }, 'smtp'],
    ['SMTP username but no password', { SMTP_HOST: 'mail.example.test', SMTP_USER: 'a@b.com' }, null],
    ['Resend key', { RESEND_API_KEY: 're_abcdefghijkl' }, 'resend'],
    ['both set', { SMTP_HOST: 'mail.example.test', RESEND_API_KEY: 're_abcdefghijkl' }, 'smtp'],
    ['both set, Resend chosen', { SMTP_HOST: 'mail.example.test', RESEND_API_KEY: 're_abcdefghijkl', MAIL_PROVIDER: 'resend' }, 'resend'],
    ['SMTP chosen but not set', { RESEND_API_KEY: 're_abcdefghijkl', MAIL_PROVIDER: 'smtp' }, null],
  ])('%s', async (_name, values, expected) => {
    const empty = {
      SMTP_HOST: null, SMTP_USER: null, SMTP_PASSWORD: null, RESEND_API_KEY: null, MAIL_PROVIDER: null,
    };
    await saveRuntime({ ...empty, ...values });
    expect(mailProvider()).toBe(expected);
    expect((await options()).email).toBe(expected !== null);
    await saveRuntime(empty);
  });

  it('uses the SMTP login as sender when only the Resend trial sender is set', async () => {
    await saveRuntime({ SMTP_HOST: 'mail.example.test', SMTP_USER: 'me@gmail.test', SMTP_PASSWORD: 'app password' });
    outbox.length = 0;
    await visitor().post('/auth/forgot-password').send({ identifier: OWNER.identifier }).expect(200);
    expect(outbox[0].from).toBe('me@gmail.test');
    await saveRuntime({ SMTP_HOST: null, SMTP_USER: null, SMTP_PASSWORD: null });
  });
});

describe('an earlier reset link', () => {
  const requestLink = async () => {
    await saveRuntime({ RESEND_API_KEY: 're_abcdefghijkl' });
    outbox.length = 0;
    await visitor().post('/auth/forgot-password').send({ identifier: OWNER.identifier }).expect(200);
    return new URL(outbox[0].text.match(/http\S+token=\w+/)[0]).searchParams.get('token');
  };
  const use = (token) => visitor().post('/auth/reset-password').send({ token, password: 'Other@12345' });

  it('stops working once the password is changed', async () => {
    const owner = await loggedIn(ctx.app);
    const token = await requestLink();
    await owner
      .patch('/auth/password')
      .send({ currentPassword: OWNER.password, newPassword: 'Changed@12345' })
      .expect(200);
    await use(token).expect(400);
    await owner
      .patch('/auth/password')
      .send({ currentPassword: 'Changed@12345', newPassword: OWNER.password })
      .expect(200);
  });

  it('stops working once the sign-in details change', async () => {
    const owner = await loggedIn(ctx.app);
    const token = await requestLink();
    await owner
      .patch('/auth/account')
      .send({ name: 'Owner', email: OWNER.identifier, phone: '9123456780', currentPassword: OWNER.password })
      .expect(200);
    await use(token).expect(400);
    await owner
      .patch('/auth/account')
      .send({ name: 'Owner', email: OWNER.identifier, phone: '9876543210', currentPassword: OWNER.password })
      .expect(200);
    await saveRuntime({ RESEND_API_KEY: null });
  });
});

describe('bad requests', () => {
  it('are not reported as server errors', async () => {
    await visitor()
      .post('/auth/login')
      .set('Content-Type', 'application/json; charset=latin1')
      .send('{}')
      .expect(415);
  });
});

describe('recovery codes', () => {
  it('needs the password to create them', async () => {
    const owner = await loggedIn(ctx.app);
    expect((await owner.get('/auth/recovery-codes').expect(200)).body.data.remaining).toBe(0);
    await owner.post('/auth/recovery-codes').send({ currentPassword: 'Wrong@12345' }).expect(422);
    await visitor().post('/auth/recovery-codes').send({ currentPassword: OWNER.password }).expect(401);

    const res = await owner.post('/auth/recovery-codes').send({ currentPassword: OWNER.password }).expect(201);
    codes = res.body.data.codes;
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    expect(codes[0]).toMatch(/^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    expect((await owner.get('/auth/recovery-codes').expect(200)).body.data.remaining).toBe(10);
  });

  it('stores only hashes and never returns them with the account', async () => {
    const stored = await Admin.findOne({ role: 'owner' }).select('+recoveryCodes').lean();
    expect(JSON.stringify(stored)).not.toContain(codes[0].replaceAll('-', ''));
    const owner = await loggedIn(ctx.app);
    expect(JSON.stringify((await owner.get('/auth/me')).body)).not.toContain('recovery');
  });

  it('gives one answer for a wrong code and an unknown account', async () => {
    const wrong = await reset('AAAA-BBBB-CCCC-DDDD').expect(400);
    const unknown = await reset(codes[0], { identifier: 'ghost@example.com' }).expect(400);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('still applies the password rules, without using up the code', async () => {
    await reset(codes[0], { password: 'weak' }).expect(422);
    expect((await Admin.findOne({ role: 'owner' }).select('+recoveryCodes')).recoveryCodes).toHaveLength(10);
  });

  it('sets a new password once, signs out everywhere and unlocks the account', async () => {
    const before = await loggedIn(ctx.app);
    await Admin.updateOne({ role: 'owner' }, { lockUntil: new Date(Date.now() + 60000), failedAttempts: 3 });

    // typed in lower case, with spaces, and signed in by mobile number
    const typed = codes[0].toLowerCase().replaceAll('-', ' ');
    const res = await reset(typed, { identifier: '98765 43210' }).expect(200);
    expect(res.body.data.remaining).toBe(9);

    await before.get('/auth/me').expect(401);
    expect(await Session.countDocuments()).toBe(0);
    await visitor().post('/auth/login').send(OWNER).expect(401);
    await visitor().post('/auth/login').send({ ...OWNER, password: NEW_PASSWORD }).expect(200);
    await reset(codes[0]).expect(400);
  });

  it('lets a code win only once when sent twice at the same moment', async () => {
    const results = await Promise.all([reset(codes[1]), reset(codes[1])]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 400]);
  });

  it('does not work for a disabled account', async () => {
    await Admin.updateOne({ role: 'owner' }, { isActive: false });
    await reset(codes[2]).expect(400);
    await Admin.updateOne({ role: 'owner' }, { isActive: true });
  });

  it('replaces old codes when new ones are made, and admin:reset withdraws them', async () => {
    const owner = await loggedIn(ctx.app, { ...OWNER, password: NEW_PASSWORD });
    await owner.post('/auth/recovery-codes').send({ currentPassword: NEW_PASSWORD }).expect(201);
    await reset(codes[3]).expect(400);

    await ensureOwner({ reset: true });
    const stored = await Admin.findOne({ role: 'owner' }).select('+recoveryCodes');
    expect(stored.recoveryCodes?.length ?? 0).toBe(0);
  });
});
