import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    // setting name -> value; secrets are stored encrypted
    values: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

export const AppConfig = mongoose.model('AppConfig', schema);

/** One-time ticket for the Google sign-in round trip. */
const stateSchema = new mongoose.Schema({
  stateHash: { type: String, required: true, unique: true },
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
  tokenVersion: { type: Number, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const OAuthState = mongoose.model('OAuthState', stateSchema);
