import { logger } from '../../utils/logger.js';
import { Notification } from './notification.model.js';

const streams = new Set();

export const serializeNotification = (doc) => ({
  id: String(doc._id),
  type: doc.type,
  title: doc.title,
  body: doc.body,
  link: doc.link,
  isRead: doc.isRead,
  count: doc.count,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

function broadcast(event, data) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of streams) res.write(frame);
}

/** Server-Sent Events connection for the admin bell. */
export function openStream(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    // no-transform also stops the compression middleware from buffering
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 5000\n: connected\n\n');
  streams.add(res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);
  // Close now and then so a revoked session cannot keep listening.
  const lifetime = setTimeout(() => res.end(), 10 * 60 * 1000);

  res.on('close', () => {
    clearInterval(heartbeat);
    clearTimeout(lifetime);
    streams.delete(res);
  });
}

export function closeStreams() {
  for (const res of streams) res.end();
  streams.clear();
}

/** A failed notification must never break the request that triggered it. */
export async function notify({ type, title, body = '', link = '' }) {
  try {
    const doc = await Notification.create({ type, title, body, link });
    broadcast('notification', serializeNotification(doc));
    return doc;
  } catch (error) {
    logger.error('Could not create notification:', error.message);
    return null;
  }
}

export async function notifyGrouped({ groupKey, type, title, body = '', link = '' }, retry = true) {
  try {
    const doc = await Notification.findOneAndUpdate(
      { groupKey },
      { $inc: { count: 1 }, $set: { type, body, link, isRead: false } },
      { upsert: true, returnDocument: 'after' },
    );
    doc.title = typeof title === 'function' ? title(doc.count) : title;
    await doc.save();
    broadcast('notification', serializeNotification(doc));
    return doc;
  } catch (error) {
    // two first-time events at once: the second upsert can lose the race
    if (error.code === 11000 && retry) {
      return notifyGrouped({ groupKey, type, title, body, link }, false);
    }
    logger.error('Could not create notification:', error.message);
    return null;
  }
}
