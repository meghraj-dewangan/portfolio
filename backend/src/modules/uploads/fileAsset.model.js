import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  {
    variant: { type: String, required: true },
    key: { type: String, required: true }, // path (local) or file id (Drive)
    filename: String,
    width: Number,
    height: Number,
    size: Number,
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['image', 'document'], required: true },
    category: { type: String, required: true },
    originalName: String,
    mimeType: String,
    size: Number,
    driver: { type: String, enum: ['local', 'drive'], required: true },
    folder: [String],
    files: [fileSchema],
    blur: String,
    // false until a saved record points at the file; stale ones get cleaned up
    attached: { type: Boolean, default: false, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true },
);

export const FileAsset = mongoose.model('FileAsset', schema);
