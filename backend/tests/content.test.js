import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { browser, loggedIn, startApp } from './helpers.js';

let ctx;
let owner;
let visitor;

beforeAll(async () => {
  ctx = await startApp();
  owner = await loggedIn(ctx.app);
  visitor = browser(ctx.app);
});
afterAll(() => ctx.stop());

describe('content CRUD', () => {
  it('keeps skill names unique regardless of case', async () => {
    await owner.post('/admin/skills').send({ name: 'React', category: 'Frontend' }).expect(201);
    const res = await owner.post('/admin/skills').send({ name: 'react' }).expect(409);
    expect(res.body.message).toBe('An entry with this name already exists');
  });

  it('works out the education percentage from the marks', async () => {
    const send = (extra) => owner.post('/admin/education').send({ degree: 'BCA', institute: 'Uni', ...extra });

    const created = await send({ marksObtained: '425', totalMarks: '600', cgpa: '8.4' }).expect(201);
    expect(created.body.data).toMatchObject({ marksObtained: 425, totalMarks: 600, percentage: 70.83, cgpa: 8.4 });
    const { id } = created.body.data;

    const shown = await visitor.get('/portfolio').expect(200);
    expect(shown.body.data.education.find((item) => item.id === id)).toMatchObject({ percentage: 70.83, cgpa: 8.4 });

    // one mark on its own would leave the pair broken
    await owner.patch(`/admin/education/${id}`).send({ totalMarks: '' }).expect(422);
    const blank = await send({ cgpa: '  ' }).expect(201);
    expect(blank.body.data.cgpa).toBeNull();

    // hiding it must not wipe the marks
    const hidden = await owner.patch(`/admin/education/${id}`).send({ visible: false }).expect(200);
    expect(hidden.body.data.percentage).toBe(70.83);

    const cleared = await owner
      .patch(`/admin/education/${id}`)
      .send({ marksObtained: '', totalMarks: '', cgpa: '' })
      .expect(200);
    expect(cleared.body.data).toMatchObject({ marksObtained: null, totalMarks: null, cgpa: null });
    expect(cleared.body.data.percentage).toBeUndefined();

    // a zero score is a real result, not an empty box
    const zero = await send({ marksObtained: '0', totalMarks: '50' }).expect(201);
    expect(zero.body.data.percentage).toBe(0);
  });

  it('rejects marks and CGPA that make no sense', async () => {
    const send = (extra) => owner.post('/admin/education').send({ degree: 'MCA', institute: 'Uni', ...extra });
    for (const [extra, field] of [
      [{ marksObtained: '600', totalMarks: '500' }, 'marksObtained'],
      [{ marksObtained: '400' }, 'totalMarks'],
      [{ marksObtained: '', totalMarks: '500' }, 'totalMarks'],
      [{ marksObtained: '0', totalMarks: '0' }, 'totalMarks'],
      [{ marksObtained: '   ', totalMarks: '500' }, 'totalMarks'],
      [{ cgpa: '11' }, 'cgpa'],
      [{ cgpa: 'eight' }, 'cgpa'],
    ]) {
      const res = await send(extra).expect(422);
      expect(res.body.errors).toHaveProperty(field);
    }
  });

  it('keeps untouched fields on a partial update', async () => {
    const created = await owner
      .post('/admin/experiences')
      .send({
        role: 'Developer',
        company: 'Acme',
        location: 'Pune',
        startDate: '2024-01-01',
        endDate: '2025-01-01',
        description: 'Built things',
        technologies: ['React', ''],
      })
      .expect(201);
    expect(created.body.data.technologies).toEqual(['React']);

    const updated = await owner.patch(`/admin/experiences/${created.body.data.id}`).send({ visible: false }).expect(200);
    expect(updated.body.data).toMatchObject({
      visible: false,
      role: 'Developer',
      location: 'Pune',
      description: 'Built things',
      technologies: ['React'],
    });
    expect(updated.body.data.endDate).toContain('2025-01-01');
  });

  it('rejects an end date before the start date', async () => {
    const res = await owner
      .post('/admin/education')
      .send({ degree: 'BCA', institute: 'Uni', startDate: '2025-01-01', endDate: '2024-01-01' })
      .expect(422);
    expect(res.body.errors.endDate).toBeDefined();
  });

  it('treats an empty date as "no date", never as 1970', async () => {
    // exactly what the form sends for a job you still have
    const job = { role: 'Lead', company: 'Now Inc', startDate: '2025-01-01', endDate: null, current: true };
    const created = await owner.post('/admin/experiences').send(job).expect(201);
    expect(created.body.data.endDate).toBeNull();
    const saved = await owner.patch(`/admin/experiences/${created.body.data.id}`).send(job).expect(200);
    expect(saved.body.data.endDate).toBeNull();

    const certificate = await owner.post('/admin/certificates').send({ title: 'Undated', issueDate: null }).expect(201);
    expect(certificate.body.data.issueDate).toBeNull();

    for (const startDate of [null, '']) {
      const res = await owner.post('/admin/experiences').send({ role: 'x', company: 'y', startDate }).expect(422);
      expect(res.body.errors.startDate).toBe('Start date is required');
    }

    // later tests count what is on the site
    await owner.delete(`/admin/experiences/${created.body.data.id}`).expect(200);
    await owner.delete(`/admin/certificates/${certificate.body.data.id}`).expect(200);
  });

  it('reorders entries', async () => {
    await owner.post('/admin/skills').send({ name: 'Node.js' }).expect(201);
    const before = (await owner.get('/admin/skills').expect(200)).body.data;
    const ids = before.map((item) => item.id).reverse();
    await owner.patch('/admin/skills/reorder').send({ ids }).expect(200);
    const after = (await owner.get('/admin/skills').expect(200)).body.data;
    expect(after.map((item) => item.id)).toEqual(ids);
  });

  it('refuses script links', async () => {
    await owner.post('/admin/social-links').send({ platform: 'github', url: 'javascript:alert(1)' }).expect(422);
    await owner.post('/admin/social-links').send({ platform: 'github', url: 'https://github.com/x' }).expect(201);
    await owner.post('/admin/social-links').send({ platform: 'github', url: 'https://github.com/y' }).expect(409);
    await owner.post('/admin/social-links').send({ platform: 'email', url: 'mailto:a@b.com' }).expect(201);
  });

  it('returns 404 for bad or unknown ids', async () => {
    await owner.delete('/admin/skills/not-an-id').expect(404);
    await owner.delete('/admin/skills/0123456789abcdef01234567').expect(404);
  });
});

describe('projects', () => {
  let first;
  let second;

  it('creates unique slugs', async () => {
    first = (await owner.post('/admin/projects').send({ title: 'My Shop', summary: 'A shop' }).expect(201)).body.data;
    second = (await owner.post('/admin/projects').send({ title: 'My Shop', summary: 'Again' }).expect(201)).body.data;
    expect(first.slug).toBe('my-shop');
    expect(second.slug).toBe('my-shop-2');
    expect(first.status).toBe('draft');
  });

  it('hides drafts from visitors', async () => {
    const list = await visitor.get('/projects').expect(200);
    expect(list.body.data).toHaveLength(0);
    await visitor.get('/projects/my-shop').expect(404);
  });

  it('shows published projects with neighbours', async () => {
    await owner.patch(`/admin/projects/${first.id}`).send({ status: 'published' }).expect(200);
    await owner.patch(`/admin/projects/${second.id}`).send({ status: 'published' }).expect(200);
    const res = await visitor.get('/projects/my-shop').expect(200);
    expect(res.body.data.next.slug).toBe('my-shop-2');
    expect(res.body.data.views).toBeUndefined();
    expect(res.body.data.status).toBeUndefined();
  });

  it('keeps the public link when only the title changes', async () => {
    const res = await owner.patch(`/admin/projects/${first.id}`).send({ title: 'Renamed Shop' }).expect(200);
    expect(res.body.data).toMatchObject({ title: 'Renamed Shop', slug: 'my-shop', summary: 'A shop', status: 'published' });
  });

  it('counts views and announces milestones', async () => {
    for (let view = 1; view <= 10; view += 1) {
      await visitor.post('/projects/my-shop/view').expect(200);
    }
    const res = await owner.get(`/admin/projects/${first.id}`).expect(200);
    expect(res.body.data.views).toBe(10);
    expect(await Notification.countDocuments({ type: 'views' })).toBe(1);
  });

  it('serves a social preview page and a sitemap', async () => {
    const share = await request(ctx.app).get('/share/projects/my-shop').expect(200);
    expect(share.text).toContain('og:title');
    expect(share.text).toContain('Renamed Shop');
    const sitemap = await request(ctx.app).get('/sitemap.xml').expect(200);
    expect(sitemap.text).toContain('http://localhost:5173/projects/my-shop');
  });
});

describe('site settings and public data', () => {
  it('returns everything for the home page', async () => {
    await owner.patch('/admin/profile').send({ name: 'Asha', roles: ['Developer'] }).expect(200);
    const { body, headers } = await visitor.get('/portfolio').expect(200);
    expect(headers['cache-control']).toBe('no-cache');
    expect(body.data.profile).toMatchObject({ name: 'Asha', hasResume: false });
    expect(body.data.profile.resume).toBeUndefined();
    expect(body.data.settings.siteName).toBe('My Portfolio');
    expect(body.data.skills.length).toBe(2);
    expect(body.data.skills[0].visible).toBeUndefined();
    expect(body.data.experiences).toHaveLength(0); // hidden entry
    expect(body.data.projects).toHaveLength(2);
  });

  it('sends no data for a hidden section and remembers the order', async () => {
    const current = (await owner.get('/admin/settings').expect(200)).body.data;
    const sections = current.sections.map((item) => (item.key === 'skills' ? { ...item, visible: false } : item));
    sections.reverse();
    await owner.patch('/admin/settings').send({ sections, siteName: 'Asha Dev', seo: { title: 'Hello' } }).expect(200);
    await owner.patch('/admin/settings').send({ seo: { description: 'About me' } }).expect(200);

    const { data } = (await visitor.get('/portfolio').expect(200)).body;
    expect(data.skills).toHaveLength(0);
    expect(data.settings.sections[0].key).toBe('contact');
    expect(data.settings.siteName).toBe('Asha Dev');
    expect(data.settings.seo).toMatchObject({ title: 'Hello', description: 'About me' });
  });

  it('validates the accent colour', async () => {
    await owner.patch('/admin/settings').send({ accentColor: 'red;}' }).expect(422);
  });
});
