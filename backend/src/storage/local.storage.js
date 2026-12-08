import fs from 'node:fs/promises';
import path from 'node:path';

/** Stores files on disk with the same folder layout that Google Drive uses. */
export function createLocalStorage(rootDir) {
  const root = path.resolve(rootDir);

  const resolve = (...parts) => {
    const target = path.resolve(root, ...parts);
    if (target !== root && !target.startsWith(root + path.sep)) {
      throw new Error('Path escapes the upload folder');
    }
    return target;
  };

  const ignoreMissing = (error) => {
    if (error.code !== 'ENOENT') throw error;
  };

  return {
    name: 'local',

    async save(segments, filename, buffer) {
      await fs.mkdir(resolve(...segments), { recursive: true });
      await fs.writeFile(resolve(...segments, filename), buffer);
      return [...segments, filename].join('/');
    },

    read: (key) => fs.readFile(resolve(key)),

    async move(key, segments) {
      const filename = path.basename(key);
      const nextKey = [...segments, filename].join('/');
      if (nextKey === key) return key;
      await fs.mkdir(resolve(...segments), { recursive: true });
      await fs.rename(resolve(key), resolve(nextKey));
      return nextKey;
    },

    async trash(key) {
      const bin = resolve('.trash');
      await fs.mkdir(bin, { recursive: true });
      await fs
        .rename(resolve(key), path.join(bin, `${Date.now()}-${path.basename(key)}`))
        .catch(ignoreMissing);
    },

    async removeFolderIfEmpty(segments) {
      // rmdir fails on a folder that still has files, which is what we want
      await fs.rmdir(resolve(...segments)).catch(() => {});
    },

    async health() {
      return { ok: true, usage: 0, limit: 0 };
    },
  };
}
