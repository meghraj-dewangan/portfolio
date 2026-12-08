import { Readable } from 'node:stream';

const FOLDER_MIME = 'application/vnd.google-apps.folder';

const quote = (value) => value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const statusOf = (error) => Number(error?.status ?? error?.response?.status ?? error?.code);

/**
 * Google Drive driver.
 * @param drive    an authorised Drive v3 client
 * @param rootName top folder created in "My Drive"
 * @param cache    { get(path), set(path, id), delete(path) } for folder ids
 */
export function createDriveStorage({ drive, rootName, cache }) {
  const pending = new Map();

  /** Runs one lookup per folder at a time so parallel uploads cannot create duplicates. */
  function once(key, task) {
    if (!pending.has(key)) {
      pending.set(key, task().finally(() => pending.delete(key)));
    }
    return pending.get(key);
  }

  async function isAlive(id) {
    try {
      const { data } = await drive.files.get({ fileId: id, fields: 'id,trashed' });
      return !data.trashed;
    } catch (error) {
      if (statusOf(error) === 404) return false;
      throw error;
    }
  }

  async function resolveChild(pathKey, name, parentId) {
    const cached = await cache.get(pathKey);
    if (cached && (await isAlive(cached))) return cached;

    const { data } = await drive.files.list({
      q: `name = '${quote(name)}' and '${parentId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
      fields: 'files(id)',
      pageSize: 1,
      spaces: 'drive',
    });
    let id = data.files?.[0]?.id;
    if (!id) {
      const created = await drive.files.create({
        requestBody: { name, mimeType: FOLDER_MIME, parents: [parentId] },
        fields: 'id',
      });
      id = created.data.id;
    }
    await cache.set(pathKey, id);
    return id;
  }

  async function ensureFolder(segments) {
    let parentId = 'root';
    let pathKey = '';
    for (const name of [rootName, ...segments]) {
      pathKey = pathKey ? `${pathKey}/${name}` : name;
      const parent = parentId;
      const key = pathKey;
      parentId = await once(key, () => resolveChild(key, name, parent));
    }
    return parentId;
  }

  return {
    name: 'drive',
    ensureFolder,

    async save(segments, filename, buffer, mimeType) {
      const folderId = await ensureFolder(segments);
      const { data } = await drive.files.create({
        requestBody: { name: filename, parents: [folderId] },
        media: { mimeType, body: Readable.from(buffer) },
        fields: 'id',
      });
      return data.id;
    },

    async read(key) {
      const { data } = await drive.files.get({ fileId: key, alt: 'media' }, { responseType: 'arraybuffer' });
      return Buffer.from(data);
    },

    async move(key, segments) {
      const folderId = await ensureFolder(segments);
      const { data } = await drive.files.get({ fileId: key, fields: 'parents' });
      const parents = data.parents ?? [];
      if (parents.includes(folderId)) return key;
      await drive.files.update({
        fileId: key,
        addParents: folderId,
        removeParents: parents.join(','),
        fields: 'id',
      });
      return key;
    },

    async trash(key) {
      try {
        await drive.files.update({ fileId: key, requestBody: { trashed: true } });
      } catch (error) {
        if (statusOf(error) !== 404) throw error;
      }
    },

    async removeFolderIfEmpty(segments) {
      const pathKey = [rootName, ...segments].join('/');
      const id = await cache.get(pathKey);
      if (!id) return;
      const { data } = await drive.files.list({
        q: `'${id}' in parents and trashed = false`,
        fields: 'files(id)',
        pageSize: 1,
      });
      if (data.files?.length) return;
      await drive.files.update({ fileId: id, requestBody: { trashed: true } });
      await cache.delete(pathKey);
    },

    async health() {
      const { data } = await drive.about.get({ fields: 'storageQuota' });
      return {
        ok: true,
        usage: Number(data.storageQuota?.usage ?? 0),
        limit: Number(data.storageQuota?.limit ?? 0),
      };
    },
  };
}
