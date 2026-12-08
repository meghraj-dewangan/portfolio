import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    subject: String,
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

schema.index({ createdAt: -1 });

export const Message = mongoose.model('Message', schema);

export const serializeMessage = (doc) => ({
  id: String(doc._id),
  name: doc.name,
  email: doc.email,
  phone: doc.phone ?? '',
  subject: doc.subject ?? '',
  message: doc.message,
  isRead: doc.isRead,
  createdAt: doc.createdAt,
});
