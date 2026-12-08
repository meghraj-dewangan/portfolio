import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { Notification } from '../src/modules/notifications/notification.model.js';
import { cleanupUnusedAssets } from '../src/modules/uploads/asset.service.js';
import { FileAsset } from '../src/modules/uploads/fileAsset.model.js';
import { zonedDate } from '../src/utils/dates.js';
import { browser, loggedIn, pngImage, startApp, upload } from './helpers.js';

let ctx;
let owner;

beforeAll(async () => {
  ctx = await startApp();
  owner = await loggedIn(ctx.app);
});
afterAll(() => ctx.stop());

const today = () => {
  const { year, monthFolder, day } = zonedDate();
  return path.join(env.uploadDir, year, monthFolder, day);
};
const list = (folder) => fs.readdir(folder).catch(() => null);
const pathOf = (url) => new URL(url).pathname;

describe('image uploads', () => {
  it('stores resized WebP files under year/month/date/type/name', async () => {
    const res = await upload(owner, await pngImage(2400, 1600), {
      category: 'projects',
      itemName: 'E-Commerce Website',
      role: 'cover',
    }).expect(201);

    expect(res.body.data.width).toBe(1920);
    expect(res.body.data.srcSet).toContain('480w');
    expect(res.body.data.blur).toMatch(/^data:image\/webp/);

    const files = await list(path.join(today(), 'projects', 'e-commerce-website'));
    expect(files).toHaveLength(3);
    expect(files.every((name) => /^cover-[a-f\d]{8}-(sm|md|lg)\.webp$/.test(name))).toBe(true);
  });

  it('does not upscale or duplicate a small image', async () => {
    const res = await upload(owner, await pngImage(200, 200), { category: 'profile', role: 'avatar' }).expect(201);
    expect(res.body.data.width).toBe(200);
    const asset = await FileAsset.findById(res.body.data.id);
    expect(new Set(asset.files.map((file) => file.key)).size).toBe(1);
  });

  it('serves images with long cache headers', async () => {
    const { body } = await upload(owner, await pngImage(), { category: 'profile' }).expect(201);
    const res = await request(ctx.app).get(pathOf(body.data.url)).expect(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect(res.headers['cache-control']).toContain('immutable');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    await request(ctx.app).get(pathOf(body.data.url)).set('If-None-Match', res.headers.etag).expect(304);
    const og = await request(ctx.app).get(pathOf(body.data.url).replace(/lg$/, 'og.jpg')).expect(200);
    expect(og.headers['content-type']).toBe('image/jpeg');
    await request(ctx.app).get('/api/v1/files/0123456789abcdef01234567/lg').expect(404);
  });

  it('rejects files over 5MB', async () => {
    const res = await upload(owner, Buffer.alloc(5 * 1024 * 1024 + 1), { category: 'profile' }).expect(413);
    expect(res.body.message).toBe('File must be 5MB or smaller');
  });

  it('rejects files that are not really images', async () => {
    await upload(owner, Buffer.from('<svg onload="alert(1)"></svg>'), { category: 'profile' }).expect(415);
    await upload(owner, Buffer.from('just text'), { category: 'profile', filename: 'fake.png' }).expect(415);
    await upload(owner, await pngImage(), { category: '../../etc' }).expect(422);
  });

  it('cannot escape the upload folder through the item name', async () => {
    const { body } = await upload(owner, await pngImage(100, 100), {
      category: 'projects',
      itemName: '../../../outside',
    }).expect(201);
    const asset = await FileAsset.findById(body.data.id);
    expect([...asset.folder].at(-1)).toBe('outside');
  });
});

describe('files follow their record', () => {
  let project;
  let cover;
  let gallery;

  it('attaches uploads when the project is saved', async () => {
    cover = (await upload(owner, await pngImage(), { category: 'projects', itemName: 'Chat App', role: 'cover' })).body.data;
    gallery = (await upload(owner, await pngImage(), { category: 'projects', itemName: 'Chat App', role: 'gallery' })).body.data;
    const res = await owner
      .post('/admin/projects')
      .send({ title: 'Chat App', summary: 's', cover: cover.id, gallery: [gallery.id], status: 'published' })
      .expect(201);
    project = res.body.data;
    expect(project.cover.id).toBe(cover.id);
    expect(project.gallery).toHaveLength(1);
    expect((await FileAsset.findById(cover.id)).attached).toBe(true);
    await owner.delete(`/admin/uploads/${cover.id}`).expect(409);
  });

  it('renames the folder with the project and keeps links working', async () => {
    const res = await owner.patch(`/admin/projects/${project.id}`).send({ title: 'Video Chat' }).expect(200);
    expect(res.body.data.cover.url).toBe(project.cover.url);
    expect(await list(path.join(today(), 'projects', 'chat-app'))).toBeNull();
    expect((await list(path.join(today(), 'projects', 'video-chat'))).length).toBe(6);
    await request(ctx.app).get(pathOf(project.cover.url)).expect(200);
  });

  it('removes a dropped gallery image', async () => {
    await owner.patch(`/admin/projects/${project.id}`).send({ gallery: [] }).expect(200);
    expect(await FileAsset.findById(gallery.id)).toBeNull();
    expect((await list(path.join(today(), 'projects', 'video-chat'))).length).toBe(3);
  });

  it('trashes files when the project is deleted', async () => {
    await owner.delete(`/admin/projects/${project.id}`).expect(200);
    expect(await list(path.join(today(), 'projects', 'video-chat'))).toBeNull();
    expect((await list(path.join(env.uploadDir, '.trash'))).length).toBeGreaterThanOrEqual(6);
    await request(ctx.app).get(pathOf(project.cover.url)).expect(404);
  });

  it('refuses a reference to a missing upload', async () => {
    await owner
      .post('/admin/projects')
      .send({ title: 'X', summary: 's', cover: '0123456789abcdef01234567' })
      .expect(422);
  });

  it('replaces a testimonial photo and deletes the old one', async () => {
    const one = (await upload(owner, await pngImage(300, 300), { category: 'testimonials', itemName: 'Ravi' })).body.data;
    const two = (await upload(owner, await pngImage(300, 300), { category: 'testimonials', itemName: 'Ravi' })).body.data;
    const created = await owner
      .post('/admin/testimonials')
      .send({ name: 'Ravi', message: 'Great', avatar: one.id })
      .expect(201);
    const updated = await owner.patch(`/admin/testimonials/${created.body.data.id}`).send({ avatar: two.id }).expect(200);
    expect(updated.body.data.avatar.id).toBe(two.id);
    expect(await FileAsset.findById(one.id)).toBeNull();
  });

  it('cleans up uploads that were never saved', async () => {
    const { body } = await upload(owner, await pngImage(100, 100), { category: 'profile' }).expect(201);
    await FileAsset.collection.updateOne(
      { _id: (await FileAsset.findById(body.data.id))._id },
      { $set: { createdAt: new Date(Date.now() - 48 * 3600000) } },
    );
    await cleanupUnusedAssets();
    expect(await FileAsset.findById(body.data.id)).toBeNull();
  });
});

describe('resume', () => {
  const pdf = Buffer.from('%PDF-1.4\n%test resume\n%%EOF');

  it('only accepts PDF files', async () => {
    await upload(owner, await pngImage(), { category: 'resume' }).expect(415);
  });

  it('is 404 until one is uploaded', async () => {
    await browser(ctx.app).get('/resume/download').expect(404);
  });

  it('downloads as an attachment and counts once per request', async () => {
    const { body } = await upload(owner, pdf, { category: 'resume', filename: 'cv.pdf' }).expect(201);
    await owner.patch('/admin/profile').send({ name: 'Asha Rao', resume: body.data.id }).expect(200);

    for (let i = 0; i < 2; i += 1) {
      const res = await browser(ctx.app).get('/resume/download').buffer(true).expect(200);
      // set straight on the profile, so it takes the name of the uploaded file
      expect(res.headers['content-disposition']).toMatch(/^attachment; filename="?cv.pdf"?$/);
      expect(res.headers['content-type']).toBe('application/pdf');
    }
    const dashboard = await owner.get('/admin/dashboard').expect(200);
    expect(dashboard.body.data.totals.resumeDownloads).toBe(2);
    expect(dashboard.body.data.series.at(-1).resumeDownloads).toBe(2);

    const notifications = await Notification.find({ type: 'resume' });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].title).toBe('Your resume was downloaded 2 times today');
    // documents are not reachable through the image route
    await request(ctx.app).get(`/api/v1/files/${body.data.id}/original`).expect(404);
  });

  it('supports multiple resumes with only one active on frontend at a time', async () => {
    const secondAsset = (await upload(owner, Buffer.from('%PDF-1.4\n%second resume\n%%EOF'), { category: 'resume', filename: 'frontend-cv.pdf' }).expect(201)).body.data;
    const second = (await owner.post('/admin/resumes').send({ title: 'Frontend CV', file: secondAsset.id }).expect(201)).body.data;
    expect(second.active).toBe(false);

    const listBefore = (await owner.get('/admin/resumes').expect(200)).body.data;
    expect(listBefore).toHaveLength(2);
    expect(listBefore.filter((r) => r.active)).toHaveLength(1);

    // Turning second ON turns the first OFF automatically
    const activated = (await owner.patch(`/admin/resumes/${second.id}`).send({ active: true }).expect(200)).body.data;
    expect(activated.active).toBe(true);

    const listAfter = (await owner.get('/admin/resumes').expect(200)).body.data;
    expect(listAfter.filter((r) => r.active).map((r) => r.id)).toEqual([second.id]);

    const dl = await browser(ctx.app).get('/resume/download').buffer(true).expect(200);
    expect(dl.body.toString()).toContain('%second resume');
    expect(dl.headers['content-disposition']).toBe('attachment; filename="Frontend CV.pdf"');

    // renaming changes the file name on the site and in the admin panel alike
    for (const [title, name] of [
      ['Meghraj_Dewangan6', 'Meghraj_Dewangan6.pdf'],
      ['My CV (2026).PDF', 'My CV (2026).pdf'],
      ['a/b\\c: "d"?\n*e', 'a b c d e.pdf'],
      ['...', 'Resume.pdf'],
    ]) {
      const renamed = (await owner.patch(`/admin/resumes/${second.id}`).send({ title }).expect(200)).body.data;
      expect(renamed.downloadName).toBe(name);
      for (const res of [
        await browser(ctx.app).get('/resume/download?preview=1').expect(200),
        await owner.get(`/admin/resumes/${second.id}/download`).expect(200),
      ]) {
        // quotes are only added when the name needs them
        const sent = res.headers['content-disposition'].replace(/"/g, '');
        expect(sent).toBe(`attachment; filename=${name}`);
      }
    }

    // non-English names travel in the encoded form browsers read
    await owner.patch(`/admin/resumes/${second.id}`).send({ title: 'मेघराज रिज्यूमे' }).expect(200);
    const hindi = await browser(ctx.app).get('/resume/download?preview=1').expect(200);
    expect(hindi.headers['content-disposition']).toContain(`filename*=UTF-8''${encodeURIComponent('मेघराज रिज्यूमे.pdf')}`);

    // Turning active OFF hides resume on frontend
    await owner.patch(`/admin/resumes/${second.id}`).send({ active: false }).expect(200);
    const portfolio = (await browser(ctx.app).get('/portfolio').expect(200)).body.data;
    expect(portfolio.profile.hasResume).toBe(false);
    await browser(ctx.app).get('/resume/download').expect(404);

    await owner.delete(`/admin/resumes/${second.id}`).expect(200);
    expect(await FileAsset.findById(secondAsset.id)).toBeNull();
  });
});
