import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { ENV, IS_PRODUCTION } from './config/constants.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import remedyRoutes from './routes/remedy.routes.js';
import consultRoutes from './routes/consult.routes.js';
import aiAdminRoutes from './routes/aiAdmin.routes.js';
import searchRoutes from './routes/search.routes.js';
import patientRoutes from './routes/patient.routes.js';
import doctorPanelRoutes from './routes/doctorPanel.routes.js';
import marketAdminRoutes from './routes/marketAdmin.routes.js';
import { cronRouter, marketRouter } from './routes/market.routes.js';
import settingsRoutes from './routes/settings.routes.js';
import { adminContentRouter, appContentRouter } from './routes/content.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import adsRoutes from './routes/ads.routes.js';
import { serverTiming } from './middleware/cache.middleware.js';
import { trackAppUse } from './services/stats.js';
import compression from 'compression';

// Load environment configuration
dotenv.config();

// Initialize Express application
const app = express();

// Vercel / proxies: trust the first proxy hop so req.ip is the real client
app.set('trust proxy', 1);
app.use(serverTiming);
app.disable('x-powered-by');

/* -------------------------------------------------------------------------- */
/* DATABASE CONNECTION                                                        */
/* -------------------------------------------------------------------------- */
// Warm up the connection on startup; failures are retried per request below
connectDB().catch(() => {});

/* -------------------------------------------------------------------------- */
/* GLOBAL MIDDLEWARES                                                         */
/* -------------------------------------------------------------------------- */
// Security headers (API only: no HTML is served)
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));

// gzip: much smaller answers over slow phone networks (a remedies list shrinks about 10x).
// The live-updates stream is never compressed, so each event arrives at once.
app.use(
  compression({
    filter: (req, res) => (req.path === '/api/app/events' ? false : compression.filter(req, res)),
  })
);

// CORS: only the admin panel may call the API from a browser. The mobile app is
// not a browser (it sends no Origin header) and is unaffected by CORS.
const allowedOrigins = new Set(
  [
    ...ENV.CLIENT_URL.split(','),
    'https://admin-vaidyacure.doktek.in',
    ...(IS_PRODUCTION ? [] : ['http://localhost:3000', 'http://localhost:3003', 'http://localhost:8081', 'http://localhost:19006']),
  ]
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Device-Id'],
    maxAge: 600,
  })
);

// Body parsers with small limits (largest legitimate body is a few KB)
const smallJson = express.json({ limit: '50kb' });
// The photo search route parses its own (larger) body
app.use((req, res, next) => (req.path === '/api/search/image' ? next() : smallJson(req, res, next)));
app.use(express.urlencoded({ extended: false, limit: '50kb' }));

// HTTP request logger (method, path, status, time - no bodies)
if (ENV.NODE_ENV !== 'test') {
  app.use(morgan(IS_PRODUCTION ? 'tiny' : 'dev'));
}

/* -------------------------------------------------------------------------- */
/* API ROUTES                                                                 */
/* -------------------------------------------------------------------------- */
// Root status endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'success',
    service: 'VaidyaCure Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB is connected before any API route runs (needed on serverless cold starts)
app.use('/api', async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await connectDB();
    next();
  } catch {
    next({ status: 503, message: 'Database unavailable. Please try again shortly.' });
  }
});

// Admin dashboard: app use per hour and active installs per month (requests from the mobile app)
app.use('/api', trackAppUse);

// System health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'vaidyacure-backend',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptime: `${Math.floor(process.uptime())}s`,
  });
});

// Authentication routes
app.use('/api/auth', authRoutes);

// Users tracking & onboarding routes
app.use('/api/users', userRoutes);

// Remedies & Medicines catalog routes (shared across SuperAdmin, Moderator, App)
app.use('/api/remedies', remedyRoutes);

// Doctor consultations for the mobile app
app.use('/api/consult', consultRoutes);

// AdMob server-side verification callbacks (rewarded ads that unlock free AI doctors)
app.use('/api/ads', adsRoutes);

// AI Doctor configuration (admin panel, super admin only)
app.use('/api/admin/ai', aiAdminRoutes);

// Mobile app content: feedback, home ads, daily tip, notifications
app.use('/api/app', appContentRouter);

// Admin panel: feedback, marketing ads, wellness tips
app.use('/api/admin/content', adminContentRouter);

// Health search (text + medicine photo)
app.use('/api/search', searchRoutes);

// Patient accounts (email OTP), wallet, bookings and real-doctor chat
app.use('/api/patient', patientRoutes);

// Real doctors patients can book, and booking rules
app.use('/api/market', marketRouter);

// Real doctors' own panel (doctor login only)
app.use('/api/doctor', doctorPanelRoutes);

// Admin: real doctors, payments, refunds, payouts, email, chat safety log
app.use('/api/admin/market', marketAdminRoutes);

// Time-based work (reminders, no-shows) for an external cron service
app.use('/api/cron', cronRouter);

// Admin panel > Settings: SMTP, reminder URL and email texts
app.use('/api/admin/settings', settingsRoutes);

// Admin panel > Dashboard: cards and charts
app.use('/api/admin/dashboard', dashboardRoutes);

/* -------------------------------------------------------------------------- */
/* ERROR HANDLING MIDDLEWARES                                                 */
/* -------------------------------------------------------------------------- */
// 404 Route Not Found
app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: 'error',
    message: `Route not found: ${req.method} ${req.path}`,
  });
});

// Global Exception Handler: client errors keep their message, server errors stay generic
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = Number(err?.status || err?.statusCode) || 500;
  if (status >= 500) console.error('Unhandled Server Error:', err);
  res.status(status).json({
    status: 'error',
    message:
      status === 413
        ? 'Request is too large.'
        : status < 500 && err?.type === 'entity.parse.failed'
        ? 'Invalid JSON body.'
        : status < 500
        ? err.message || 'Bad request.'
        : !(err instanceof Error) && typeof err?.message === 'string'
        ? err.message // deliberate errors like { status: 503, message } are safe to show
        : 'Internal Server Error',
  });
});

/* -------------------------------------------------------------------------- */
/* SERVER STARTUP                                                             */
/* -------------------------------------------------------------------------- */
// Tests import the app without opening a port
if (ENV.NODE_ENV !== 'test') {
  app.listen(ENV.PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 VaidyaCure Server running on http://localhost:${ENV.PORT}`);
    console.log(`📡 Auth Endpoints: http://localhost:${ENV.PORT}/api/auth`);
    console.log(`📡 Health Check:    http://localhost:${ENV.PORT}/api/health`);
    console.log(`====================================================`);
  });
}

export default app;
