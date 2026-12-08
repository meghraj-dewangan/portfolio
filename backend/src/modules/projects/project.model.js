import mongoose from 'mongoose';

const { Schema } = mongoose;

const schema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    summary: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'Web', trim: true },
    techStack: [String],
    features: [String],
    cover: { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null },
    gallery: [{ type: Schema.Types.ObjectId, ref: 'FileAsset' }],
    liveUrl: String,
    githubUrl: String,
    client: String,
    role: String,
    completedAt: Date,
    featured: { type: Boolean, default: false },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    order: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true },
);

schema.index({ status: 1, order: 1 });

export const Project = mongoose.model('Project', schema);
