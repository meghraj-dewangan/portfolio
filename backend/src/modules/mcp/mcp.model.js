import mongoose from 'mongoose';

const { Schema } = mongoose;
// MongoDB removes a document once this moment has passed
const expiring = { type: Date, expires: 0 };

const settingsSchema = new Schema({
  key: { type: String, default: 'main', unique: true },
  // off until the owner switches it on
  enabled: { type: Boolean, default: false },
  readOnly: { type: Boolean, default: false },
});

/** An application that registered itself. Unused registrations disappear on their own. */
const clientSchema = new Schema(
  {
    clientId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    redirectUris: { type: [String], required: true },
    expiresAt: expiring,
  },
  { timestamps: true },
);

/** Short-lived, single-use values: a pending approval or an authorisation code. */
const ticketSchema = new Schema({
  hash: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['request', 'code'], required: true },
  data: { type: Schema.Types.Mixed, required: true },
  expiresAt: { ...expiring, required: true },
});

/** One approved connection. Only hashes of its tokens are stored. */
const grantSchema = new Schema(
  {
    admin: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
    clientId: { type: String, required: true },
    clientName: String,
    redirectHost: String,
    access: { type: String, enum: ['read', 'write'], required: true },
    tokenVersion: { type: Number, required: true },
    accessHash: { type: String, index: true },
    accessExpiresAt: Date,
    refreshHash: { type: String, index: true },
    // every refresh token already exchanged, so an old copy is recognised however old it is
    usedRefreshHashes: { type: [String], index: true },
    expiresAt: { ...expiring, required: true },
    lastUsedAt: Date,
  },
  { timestamps: true },
);

/** A temporary address for downloading one file, or uploading one. */
const linkSchema = new Schema({
  hash: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['download', 'upload'], required: true },
  grant: { type: Schema.Types.ObjectId, ref: 'McpGrant', required: true },
  data: { type: Schema.Types.Mixed, required: true },
  expiresAt: { ...expiring, required: true },
});

/** What connected apps have changed, kept for 90 days. */
const activitySchema = new Schema(
  {
    clientName: String,
    tool: { type: String, required: true },
    detail: String,
    ok: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
activitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const McpSettings = mongoose.model('McpSettings', settingsSchema);
export const OAuthClient = mongoose.model('OAuthClient', clientSchema);
export const OAuthTicket = mongoose.model('OAuthTicket', ticketSchema);
export const McpGrant = mongoose.model('McpGrant', grantSchema);
export const McpLink = mongoose.model('McpLink', linkSchema);
export const McpActivity = mongoose.model('McpActivity', activitySchema);

export const getMcpSettings = () =>
  McpSettings.findOneAndUpdate({ key: 'main' }, {}, { upsert: true, returnDocument: 'after' });
