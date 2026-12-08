export const FOLDER = 'application/vnd.google-apps.folder';

/** In-memory stand-in for the parts of the Drive v3 API that the driver uses. */
export function fakeDrive() {
  const items = new Map();
  let counter = 0;
  const missing = () => Object.assign(new Error('not found'), { status: 404 });
  const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

  async function readAll(stream) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
  }

  const drive = {
    files: {
      async create({ requestBody, media }) {
        await tick();
        counter += 1;
        const id = `id${counter}`;
        items.set(id, { id, trashed: false, ...requestBody, content: media ? await readAll(media.body) : null });
        return { data: { id } };
      },
      async get({ fileId, alt }) {
        const item = items.get(fileId);
        if (!item) throw missing();
        return { data: alt === 'media' ? item.content : { ...item } };
      },
      async list({ q }) {
        await tick();
        const name = q.match(/name = '((?:\\'|[^'])*)'/)?.[1]?.replace(/\\'/g, "'");
        const parent = q.match(/'([^']+)' in parents/)[1];
        const files = [...items.values()].filter(
          (item) =>
            !item.trashed &&
            item.parents.includes(parent) &&
            (name === undefined || (item.name === name && item.mimeType === FOLDER)),
        );
        return { data: { files } };
      },
      async update({ fileId, requestBody, addParents, removeParents }) {
        const item = items.get(fileId);
        if (!item) throw missing();
        Object.assign(item, requestBody);
        if (addParents) {
          item.parents = [...item.parents.filter((id) => !removeParents.split(',').includes(id)), addParents];
        }
        return { data: item };
      },
    },
    about: { get: async () => ({ data: { storageQuota: { usage: '50', limit: '100' } } }) },
  };
  return { drive, items };
}
