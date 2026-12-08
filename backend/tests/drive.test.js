import { beforeEach, describe, expect, it } from 'vitest';
import { createDriveStorage } from '../src/storage/drive.storage.js';
import { FOLDER, fakeDrive } from './fakeDrive.js';

const memoryCache = () => {
  const map = new Map();
  return {
    get: async (key) => map.get(key),
    set: async (key, value) => map.set(key, value),
    delete: async (key) => map.delete(key),
  };
};

const SEGMENTS = ['2026', '12-December', '07', 'projects', 'my-shop'];

describe('Google Drive storage', () => {
  let fake;
  let storage;

  beforeEach(() => {
    fake = fakeDrive();
    storage = createDriveStorage({ drive: fake.drive, rootName: 'Portfolio-Uploads', cache: memoryCache() });
  });

  const folders = () => [...fake.items.values()].filter((item) => item.mimeType === FOLDER && !item.trashed);
  const pathOf = (id) => {
    const item = fake.items.get(id);
    const parent = item.parents[0];
    return parent === 'root' ? item.name : `${pathOf(parent)}/${item.name}`;
  };

  it('creates the dated folder tree once, even for parallel uploads', async () => {
    const [a, b, c] = await Promise.all(
      ['a.webp', 'b.webp', 'c.webp'].map((name) => storage.save(SEGMENTS, name, Buffer.from(name), 'image/webp')),
    );
    expect(pathOf(a)).toBe('Portfolio-Uploads/2026/12-December/07/projects/my-shop/a.webp');
    expect(folders()).toHaveLength(6);
    expect(await storage.read(b)).toEqual(Buffer.from('b.webp'));
    expect(fake.items.get(c).parents).toEqual(fake.items.get(a).parents);
  });

  it('finds existing folders when the id cache is empty', async () => {
    await storage.save(SEGMENTS, 'a.webp', Buffer.from('a'), 'image/webp');
    const restarted = createDriveStorage({ drive: fake.drive, rootName: 'Portfolio-Uploads', cache: memoryCache() });
    await restarted.save(SEGMENTS, 'b.webp', Buffer.from('b'), 'image/webp');
    expect(folders()).toHaveLength(6);
  });

  it('recreates a folder that was removed by hand', async () => {
    const first = await storage.save(SEGMENTS, 'a.webp', Buffer.from('a'), 'image/webp');
    const leaf = fake.items.get(first).parents[0];
    fake.items.get(leaf).trashed = true;
    const second = await storage.save(SEGMENTS, 'b.webp', Buffer.from('b'), 'image/webp');
    expect(fake.items.get(second).parents[0]).not.toBe(leaf);
  });

  it('moves files, then removes the empty folder', async () => {
    const key = await storage.save(SEGMENTS, 'a.webp', Buffer.from('a'), 'image/webp');
    const oldFolder = fake.items.get(key).parents[0];
    const target = [...SEGMENTS.slice(0, 4), 'new-name'];
    expect(await storage.move(key, target)).toBe(key);
    expect(pathOf(key)).toBe('Portfolio-Uploads/2026/12-December/07/projects/new-name/a.webp');
    await storage.removeFolderIfEmpty(SEGMENTS);
    expect(fake.items.get(oldFolder).trashed).toBe(true);
    await storage.removeFolderIfEmpty(target);
    expect(fake.items.get(fake.items.get(key).parents[0]).trashed).toBe(false);
  });

  it('trashes files and ignores ones already gone', async () => {
    const key = await storage.save(SEGMENTS, 'a.webp', Buffer.from('a'), 'image/webp');
    await storage.trash(key);
    expect(fake.items.get(key).trashed).toBe(true);
    await expect(storage.trash('nope')).resolves.toBeUndefined();
  });

  it('reports quota', async () => {
    expect(await storage.health()).toEqual({ ok: true, usage: 50, limit: 100 });
  });
});
