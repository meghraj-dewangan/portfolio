import fs from 'node:fs/promises';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import sharp from 'sharp';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { bootstrap } from '../src/seed/bootstrap.js';

export const XHR = { 'X-Requested-With': 'XMLHttpRequest' };
export const OWNER = { identifier: 'owner@example.com', password: 'Owner@12345' };
export const API = '/api/v1';

export async function startApp() {
  await fs.rm(env.uploadDir, { recursive: true, force: true });
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('test'));
  await bootstrap();

  return {
    app: createApp(),
    async stop() {
      await mongoose.disconnect();
      await mongod.stop();
    },
  };
}

/** A browser-like client that keeps cookies and sends the app's request header. */
export function browser(app) {
  const agent = request.agent(app);
  const wrap = (method) => (url) => agent[method](`${API}${url}`).set(XHR);
  return {
    get: wrap('get'),
    post: wrap('post'),
    patch: wrap('patch'),
    delete: wrap('delete'),
  };
}

export async function loggedIn(app, credentials = OWNER) {
  const user = browser(app);
  await user.post('/auth/login').send(credentials).expect(200);
  return user;
}

export const pngImage = (width = 1200, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: '#0f766e' } })
    .png()
    .toBuffer();

export function upload(user, buffer, { category, itemName, role = 'image', filename = 'photo.png' }) {
  const req = user.post('/admin/uploads').field('category', category).field('role', role);
  if (itemName) req.field('itemName', itemName);
  return req.attach('file', buffer, filename);
}
