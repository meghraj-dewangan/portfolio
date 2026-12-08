import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { API_PREFIX } from './config/constants.js';
import { env } from './config/env.js';
import { requireAuth, requireOwner } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { apiLimiter, csrfGuard } from './middlewares/security.js';
import adminsRouter from './modules/admins/admins.routes.js';
import authRouter from './modules/auth/auth.routes.js';
import { RESOURCES } from './modules/content/content.resources.js';
import { createCrudRouter } from './modules/content/crud.router.js';
import dashboardRouter from './modules/dashboard/dashboard.routes.js';
import { CALLBACK_PATH, googleCallbackRouter } from './modules/integrations/google.oauth.js';
import integrationsRouter from './modules/integrations/integrations.routes.js';
import aiAccessRouter from './modules/mcp/access.routes.js';
import mcpRouter from './modules/mcp/mcp.routes.js';
import messagesRouter from './modules/messages/message.routes.js';
import notificationsRouter from './modules/notifications/notification.routes.js';
import profileRouter from './modules/profile/profile.routes.js';
import resumesRouter from './modules/profile/resume.routes.js';
import projectsRouter from './modules/projects/project.routes.js';
import publicRouter from './modules/public/public.routes.js';
import seoRouter from './modules/seo/seo.routes.js';
import settingsRouter from './modules/settings/settings.routes.js';
import filesRouter from './modules/uploads/files.routes.js';
import uploadsRouter from './modules/uploads/uploads.routes.js';

function adminRouter() {
  const router = Router();
  router.use(requireAuth);
  router.use('/dashboard', dashboardRouter);
  router.use('/notifications', notificationsRouter);
  router.use('/uploads', uploadsRouter);
  router.use('/projects', projectsRouter);
  router.use('/messages', messagesRouter);
  router.use('/profile', profileRouter);
  router.use('/resumes', resumesRouter);
  router.use('/settings', settingsRouter);
  router.use('/users', requireOwner, adminsRouter);
  router.use('/integrations', requireOwner, integrationsRouter);
  router.use('/ai', requireOwner, aiAccessRouter);
  for (const [path, config] of Object.entries(RESOURCES)) {
    router.use(`/${path}`, createCrudRouter(config));
  }
  return router;
}

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  // before the site's CORS, compression and body rules: AI apps have their own, and replies stream
  app.use(mcpRouter);
  app.use(
    cors({
      origin: (origin, done) => done(null, !origin || env.allowedOrigins.includes(origin)),
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (!env.isTest) {
    // the Google sign-in code in this URL does not belong in logs
    const skip = (req) => req.originalUrl.startsWith(CALLBACK_PATH);
    app.use(morgan(env.isProduction ? 'combined' : 'dev', { skip }));
  }

  app.get('/health', (_req, res) => {
    const database = mongoose.connection.readyState === 1;
    res.status(database ? 200 : 503).json({ success: database, data: { app: env.APP_NAME, database } });
  });
  app.use(seoRouter);
  // images are mounted before the rate limiter: one page loads many of them
  app.use(`${API_PREFIX}/files`, filesRouter);

  const api = Router();
  api.use('/auth', authRouter);
  api.use('/integrations/google', googleCallbackRouter);
  api.use(publicRouter);
  api.use('/admin', adminRouter());
  app.use(API_PREFIX, apiLimiter, csrfGuard, api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
