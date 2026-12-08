import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { saveRuntime } from '../src/config/runtime.js';
import { Admin } from '../src/modules/auth/admin.model.js';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { outbox } from '../src/services/mail.service.js';
import { API, OWNER, XHR, browser, loggedIn, startApp } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await startApp();
  // reset by email is only offered once email is set up
  await saveRuntime({ RESEND_API_KEY: 're_test_key_for_reset_flow' });
});
afterAll(() => ctx.stop());

const unlockOwner = () =>
  Admin.updateOne({ email: OWNER.identifier }, { failedAttempts: 0, $unset: { lockUntil: 1 } });

describe('login', () => {
  it('accepts the email and sets httpOnly cookies', async () => {
    const user = browser(ctx.app);
    const res = await user.post('/auth/login').send(OWNER).expect(200);
    expect(res.body.data).toMatchObject({ email: OWNER.identifier, role: 'owner', phone: '+919876543210' });
    expect(res.body.data.passwordHash).toBeUndefined();
    const cookies = res.headers['set-cookie'].join(';');
    expect(cookies).toMatch(/pf_at=/);
    expect(cookies).toMatch(/pf_rt=/);
    expect(cookies).toMatch(/HttpOnly/);
    await user.get('/auth/me').expect(200);
  });

  it.each(['9876543210', '98765 43210', '+91-9876543210', '09876543210', 'OWNER@Example.com'])(
    'accepts the identifier written as %s',
    async (identifier) => {
      await browser(ctx.app).post('/auth/login').send({ identifier, password: OWNER.password }).expect(200);
    },
  );

  it('gives the same answer for a wrong password and an unknown account', async () => {
    const wrong = await browser(ctx.app).post('/auth/login').send({ ...OWNER, password: 'Nope@12345' }).expect(401);
    const unknown = await browser(ctx.app)
      .post('/auth/login')
      .send({ identifier: 'ghost@example.com', password: 'Nope@12345' })
      .expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
    await unlockOwner();
  });

  it('rejects objects where strings are expected', async () => {
    await browser(ctx.app).post('/auth/login').send({ identifier: { $ne: null }, password: 'x' }).expect(422);
  });

  it('locks after five wrong passwords and raises a security notification', async () => {
    const user = browser(ctx.app);
    const bad = { ...OWNER, password: 'Wrong@12345' };
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await user.post('/auth/login').send(bad).expect(401);
    }
    await user.post('/auth/login').send(bad).expect(423);
    await user.post('/auth/login').send(OWNER).expect(423);
    expect(await Notification.countDocuments({ type: 'security' })).toBe(1);
    await unlockOwner();
    await user.post('/auth/login').send(OWNER).expect(200);
  });

  it('refreshes a session and ends it on logout', async () => {
    const user = await loggedIn(ctx.app);
    await user.post('/auth/refresh').expect(200);
    await user.post('/auth/logout').expect(200);
    await user.get('/auth/me').expect(401);
    await user.post('/auth/refresh').expect(401);
  });
});

describe('request protection', () => {
  it('blocks writes without the app header or from another origin', async () => {
    await request(ctx.app).post(`${API}/auth/login`).send(OWNER).expect(403);
    await request(ctx.app)
      .post(`${API}/auth/login`)
      .set(XHR)
      .set('Origin', 'https://evil.example')
      .send(OWNER)
      .expect(403);
    await request(ctx.app)
      .post(`${API}/auth/login`)
      .set(XHR)
      .set('Origin', 'http://localhost:5174')
      .send(OWNER)
      .expect(200);
  });

  it('requires a session for admin routes', async () => {
    await browser(ctx.app).get('/admin/dashboard').expect(401);
    await browser(ctx.app).get('/admin/skills').expect(401);
    await browser(ctx.app).post('/admin/uploads').expect(401);
  });
});

describe('admin accounts', () => {
  const second = { name: 'Second', email: 'second@example.com', phone: '9123456780', password: 'Second@123' };

  it('lets the owner add an admin', async () => {
    const owner = await loggedIn(ctx.app);
    await owner.post('/admin/users').send(second).expect(201);
  });

  it('refuses duplicate email and mobile number', async () => {
    const owner = await loggedIn(ctx.app);
    const sameEmail = await owner
      .post('/admin/users')
      .send({ ...second, email: 'SECOND@Example.com', phone: '9000000001' })
      .expect(409);
    expect(sameEmail.body.message).toBe('This email is already registered');

    const samePhone = await owner
      .post('/admin/users')
      .send({ ...second, email: 'third@example.com', phone: '+91 91234 56780' })
      .expect(409);
    expect(samePhone.body.message).toBe('This mobile number is already registered');
  });

  it('allows several admins without a number', async () => {
    const owner = await loggedIn(ctx.app);
    for (const email of ['a@example.com', 'b@example.com']) {
      await owner.post('/admin/users').send({ name: 'N', email, phone: '', password: 'Strong@123' }).expect(201);
    }
  });

  it('enforces the password rules', async () => {
    const owner = await loggedIn(ctx.app);
    const res = await owner
      .post('/admin/users')
      .send({ ...second, email: 'weak@example.com', phone: '', password: 'password' })
      .expect(422);
    expect(res.body.errors.password).toBeDefined();
  });

  it('keeps user management to the owner', async () => {
    const other = await loggedIn(ctx.app, { identifier: second.email, password: second.password });
    await other.get('/admin/users').expect(403);
    await other.get('/admin/dashboard').expect(200);
  });

  it('signs a disabled admin out immediately', async () => {
    const owner = await loggedIn(ctx.app);
    const other = await loggedIn(ctx.app, { identifier: second.email, password: second.password });
    const { body } = await owner.get('/admin/users').expect(200);
    const target = body.data.find((item) => item.email === second.email);
    await owner.patch(`/admin/users/${target.id}`).send({ isActive: false }).expect(200);
    await other.get('/auth/me').expect(401);
    await other.post('/auth/refresh').expect(401);
  });

  it('asks for the password before changing the login email', async () => {
    const owner = await loggedIn(ctx.app);
    const change = { name: 'Owner', email: 'owner@example.com', phone: '9999999999' };
    await owner.patch('/auth/account').send(change).expect(422);
    const taken = await owner
      .patch('/auth/account')
      .send({ ...change, phone: '9123456780', currentPassword: OWNER.password })
      .expect(409);
    expect(taken.body.message).toBe('This mobile number is already registered');
    await owner.patch('/auth/account').send({ ...change, phone: '9876543210', name: 'Renamed' }).expect(200);
  });
});

describe('forgot password', () => {
  const tokenFrom = (mail) => new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');

  it('does not reveal whether an account exists', async () => {
    outbox.length = 0;
    const res = await browser(ctx.app).post('/auth/forgot-password').send({ identifier: 'ghost@example.com' }).expect(200);
    expect(res.body.message).toMatch(/If an account matches/);
    expect(outbox).toHaveLength(0);
  });

  it('emails a single-use link that signs out other sessions', async () => {
    outbox.length = 0;
    const oldSession = await loggedIn(ctx.app);
    // asking with the mobile number still mails the registered address
    await browser(ctx.app).post('/auth/forgot-password').send({ identifier: '9876543210' }).expect(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe(OWNER.identifier);
    expect(outbox[0].text).toContain('http://localhost:5174/reset-password?token=');
    const token = tokenFrom(outbox[0]);

    const user = browser(ctx.app);
    await user.post('/auth/reset-password').send({ token, password: 'short' }).expect(422);
    await user.post('/auth/reset-password').send({ token, password: 'Brand@New123' }).expect(200);
    await user.post('/auth/reset-password').send({ token, password: 'Another@123' }).expect(400);

    await oldSession.get('/auth/me').expect(401);
    await user.post('/auth/login').send(OWNER).expect(401);
    await user.post('/auth/login').send({ ...OWNER, password: 'Brand@New123' }).expect(200);
  });

  it('rejects an expired link', async () => {
    outbox.length = 0;
    await browser(ctx.app).post('/auth/forgot-password').send({ identifier: OWNER.identifier }).expect(200);
    await Admin.updateOne({ email: OWNER.identifier }, { resetTokenExpires: new Date(Date.now() - 1000) });
    await browser(ctx.app)
      .post('/auth/reset-password')
      .send({ token: tokenFrom(outbox[0]), password: 'Later@12345' })
      .expect(400);
  });

  it('changes the password from the account page and keeps that browser signed in', async () => {
    const here = await loggedIn(ctx.app, { ...OWNER, password: 'Brand@New123' });
    const elsewhere = await loggedIn(ctx.app, { ...OWNER, password: 'Brand@New123' });
    await here.patch('/auth/password').send({ currentPassword: 'wrong', newPassword: OWNER.password }).expect(422);
    await here.patch('/auth/password').send({ currentPassword: 'Brand@New123', newPassword: OWNER.password }).expect(200);
    await here.get('/auth/me').expect(200);
    await elsewhere.get('/auth/me').expect(401);
  });
});
