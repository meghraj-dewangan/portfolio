import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { config } from './config/runtime.js';
import { closeStreams } from './modules/notifications/notification.service.js';
import { cleanupUnusedAssets } from './modules/uploads/asset.service.js';
import { bootstrap } from './seed/bootstrap.js';
import { startKeepalive } from './services/keepalive.js';
import { checkStorage } from './services/storageHealth.js';
import { logger } from './utils/logger.js';

const SIX_HOURS = 6 * 60 * 60 * 1000;

async function maintenance() {
  try {
    await cleanupUnusedAssets();
    await checkStorage();
  } catch (error) {
    logger.warn('Maintenance task failed:', error.message);
  }
}

async function main() {
  await connectDB();
  await bootstrap();

  const server = createApp().listen(env.PORT, (error) => {
    if (error) {
      logger.error(`Could not listen on port ${env.PORT}:`, error.message);
      process.exit(1);
    }
    logger.info(`${env.APP_NAME} API ready on http://localhost:${env.PORT} (storage: ${config('STORAGE_DRIVER')})`);
  });

  maintenance();
  const timer = setInterval(maintenance, SIX_HOURS);
  const stopKeepalive = startKeepalive();

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    logger.info(`${signal} received, shutting down`);
    clearInterval(timer);
    stopKeepalive();
    closeStreams();
    server.close();
    server.closeIdleConnections?.();
    await disconnectDB().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch(async (error) => {
  logger.error('Startup failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
