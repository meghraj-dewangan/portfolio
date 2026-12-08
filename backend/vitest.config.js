import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const temp = path.join(os.tmpdir(), 'portfolio-tests');

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://unused/test',
      JWT_ACCESS_SECRET: 'a'.repeat(40),
      JWT_REFRESH_SECRET: 'b'.repeat(40),
      ADMIN_NAME: 'Owner',
      ADMIN_EMAIL: 'owner@example.com',
      ADMIN_PHONE: '9876543210',
      ADMIN_PASSWORD: 'Owner@12345',
      STORAGE_DRIVER: 'local',
      UPLOAD_DIR: path.join(temp, 'uploads'),
      CACHE_DIR: path.join(temp, 'cache'),
      MAX_FILE_SIZE_MB: '5',
      APP_TIMEZONE: 'Asia/Kolkata',
    },
  },
});
