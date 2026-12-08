import { notFound } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/text.js';
import { Message, serializeMessage } from './message.model.js';

export async function listMessages(query = {}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 15, 1), 100);
  const search = String(query.search ?? '').trim().slice(0, 80);

  const filter = {};
  if (query.status === 'unread') filter.isRead = false;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = ['name', 'email', 'subject', 'message'].map((field) => ({ [field]: pattern }));
  }

  const [items, total, unread] = await Promise.all([
    Message.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Message.countDocuments(filter),
    Message.countDocuments({ isRead: false }),
  ]);

  return {
    items: items.map(serializeMessage),
    meta: { page, limit, total, unread, pages: Math.ceil(total / limit) || 1 },
  };
}

const found = (message) => {
  if (!message) throw notFound('Message');
  return serializeMessage(message);
};

export const getMessage = async (id) => found(await Message.findById(id));
export const setMessageRead = async (id, isRead) =>
  found(await Message.findByIdAndUpdate(id, { isRead }, { returnDocument: 'after' }));
export const readAllMessages = () => Message.updateMany({ isRead: false }, { isRead: true });
export const deleteMessage = async (id) => found(await Message.findByIdAndDelete(id));
