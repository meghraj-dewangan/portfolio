import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Message } from '../src/modules/messages/message.model.js';
import { closeStreams } from '../src/modules/notifications/notification.service.js';
import { outbox } from '../src/services/mail.service.js';
import { API, OWNER, XHR, browser, loggedIn, startApp } from './helpers.js';

let ctx;
let owner;

beforeAll(async () => {
  ctx = await startApp();
  owner = await loggedIn(ctx.app);
});
afterAll(() => ctx.stop());

const enquiry = {
  name: 'Neha',
  email: 'neha@example.com',
  subject: 'Project',
  message: 'I would like to discuss a project with you.',
};
const send = (data) => browser(ctx.app).post('/contact').send(data);

describe('contact form', () => {
  it('stores the message, notifies and emails', async () => {
    outbox.length = 0;
    await send(enquiry).expect(201);
    expect(await Message.countDocuments()).toBe(1);
    expect(outbox[0]).toMatchObject({ to: 'owner@example.com', replyTo: 'neha@example.com' });

    const { body } = await owner.get('/admin/notifications').expect(200);
    expect(body.meta.unread).toBe(1);
    expect(body.data[0]).toMatchObject({ type: 'message', title: 'New message from Neha' });
    expect(body.data[0].link).toMatch(/^\/messages\?open=/);
  });

  it('ignores a repeat submit and bot submissions', async () => {
    await send(enquiry).expect(201);
    await send({ ...enquiry, message: 'Buy cheap things now please', website: 'http://spam' }).expect(201);
    expect(await Message.countDocuments()).toBe(1);
  });

  it('explains invalid input', async () => {
    const res = await send({ name: '', email: 'nope', message: 'hi' }).expect(422);
    expect(Object.keys(res.body.errors).sort()).toEqual(['email', 'message', 'name']);
  });

  it('can be read, searched and deleted by the admin', async () => {
    const { body } = await owner.get('/admin/messages?search=neha').expect(200);
    expect(body.data).toHaveLength(1);
    expect(body.meta.unread).toBe(1);
    const { id } = body.data[0];
    await owner.patch(`/admin/messages/${id}`).send({ isRead: true }).expect(200);
    expect((await owner.get('/admin/messages?status=unread')).body.data).toHaveLength(0);
    await owner.delete(`/admin/messages/${id}`).expect(200);
    await owner.get(`/admin/messages/${id}`).expect(404);
  });

  it('marks notifications read and clears them', async () => {
    await owner.patch('/admin/notifications/read-all').expect(200);
    expect((await owner.get('/admin/notifications')).body.meta.unread).toBe(0);
    await owner.delete('/admin/notifications/read').expect(200);
    expect((await owner.get('/admin/notifications')).body.data).toHaveLength(0);
  });
});

describe('live notifications', () => {
  it('pushes a new notification over the event stream', async () => {
    const server = ctx.app.listen(0);
    const base = `http://127.0.0.1:${server.address().port}${API}`;

    const login = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { ...XHR, 'Content-Type': 'application/json' },
      body: JSON.stringify(OWNER),
    });
    const cookie = login.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');

    let received = '';
    const stream = await new Promise((resolve) => {
      const req = http.get(`${base}/admin/notifications/stream`, { headers: { cookie, 'accept-encoding': 'gzip' } }, resolve);
      req.on('error', () => {});
    });
    expect(stream.headers['content-type']).toBe('text/event-stream');
    expect(stream.headers['content-encoding']).toBeUndefined();

    const event = new Promise((resolve) => {
      stream.on('data', (chunk) => {
        received += chunk;
        if (received.includes('event: notification')) resolve(received);
      });
    });
    await send({ ...enquiry, message: 'A second, different enquiry message.' }).expect(201);
    expect(await event).toContain('New message from Neha');

    closeStreams();
    server.closeAllConnections();
    server.close();
  });
});
