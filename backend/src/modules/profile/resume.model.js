import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    file: { type: Schema.Types.ObjectId, ref: 'FileAsset', required: true },
    active: { type: Boolean, default: false, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

schema.index({ order: 1, createdAt: -1 });

export const Resume = mongoose.model('Resume', schema);
