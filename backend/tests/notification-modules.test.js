import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { loggedIn, startApp } from './helpers.js';

let ctx;
let owner;

beforeAll(async () => {
  ctx = await startApp();
  owner = await loggedIn(ctx.app);
});
afterAll(() => ctx.stop());

const add = (link, type = 'security') => Notification.create({ type, title: 't', body: 'b', link });

describe('per-module notification dots', () => {
  it('counts unread notifications by module', async () => {
    await Notification.deleteMany({});
    await add('/messages?open=abc', 'message');
    await add('/messages?open=def', 'message');
    await add('/projects/64b7f0c2a1b2c3d4e5f60718', 'views');
    await add('/ai-access');
    await add('/');
    await Notification.create({ type: 'security', title: 'no link', body: 'b', isRead: true, link: '/account' });

    const { body } = await owner.get('/admin/notifications/summary').expect(200);
    expect(body.data).toEqual({
      total: 5,
      modules: { '/messages': 2, '/projects': 1, '/ai-access': 1, '/': 1 },
    });
  });

  it('marks only the opened module as read', async () => {
    const res = await owner.patch('/admin/notifications/read-module').send({ path: '/projects' }).expect(200);
    expect(res.body.data.updated).toBe(1);
    await owner.patch('/admin/notifications/read-module').send({ path: '/messages' }).expect(200);

    const { body } = await owner.get('/admin/notifications/summary');
    expect(body.data.modules).toEqual({ '/ai-access': 1, '/': 1 });
  });

  it('does not let a prefix match another module', async () => {
    await add('/projects-archive');
    await owner.patch('/admin/notifications/read-module').send({ path: '/projects' }).expect(200);
    expect((await owner.get('/admin/notifications/summary')).body.data.modules['/projects-archive']).toBe(1);
  });

  it('clears the dashboard dot only for dashboard links', async () => {
    await owner.patch('/admin/notifications/read-module').send({ path: '/' }).expect(200);
    const { modules } = (await owner.get('/admin/notifications/summary')).body.data;
    expect(modules['/']).toBeUndefined();
    expect(modules['/ai-access']).toBe(1);
  });

  it('rejects a malformed path', async () => {
    await owner.patch('/admin/notifications/read-module').send({ path: '/(a+)+' }).expect(400);
    await owner.patch('/admin/notifications/read-module').send({}).expect(400);
  });
});
