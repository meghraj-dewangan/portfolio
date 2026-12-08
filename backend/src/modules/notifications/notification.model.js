import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../../config/constants.js';

const schema = new mongoose.Schema(
  {
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, default: '' },
    body: { type: String, default: '' },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    // events with the same key are merged into one notification with a count
    groupKey: { type: String, unique: true, sparse: true },
    count: { type: Number, default: 1 },
  },
  { timestamps: true },
);

schema.index({ updatedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const Notification = mongoose.model('Notification', schema);
