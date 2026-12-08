import mongoose from 'mongoose';

const { Schema } = mongoose;
const asset = { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null };

const schema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    name: { type: String, default: '' },
    headline: { type: String, default: '' },
    roles: [String],
    intro: { type: String, default: '' },
    about: { type: String, default: '' },
    avatar: asset,
    aboutImage: asset,
    resume: asset,
    location: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
    available: { type: Boolean, default: true },
    availabilityLabel: { type: String, default: 'Available for work' },
    stats: [{ _id: false, label: String, value: String }],
    resumeDownloads: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Profile = mongoose.model('Profile', schema);

export const getProfileDoc = () =>
  Profile.findOneAndUpdate({ key: 'main' }, {}, { upsert: true, returnDocument: 'after' });
