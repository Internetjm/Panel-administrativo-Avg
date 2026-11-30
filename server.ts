import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import path from 'path';
import crypto from 'crypto';

// Configuration & DB
import { env } from './src/config/env';
import { getDb } from './src/config/db';

// Route Imports
import adminAuthRoutes from './src/routes/adminAuthRoutes';
import adminWallpaperRoutes from './src/routes/adminWallpaperRoutes';
import adminCategoryRoutes from './src/routes/adminCategoryRoutes';
import adminStatsRoutes from './src/routes/adminStatsRoutes';
import adminUserRoutes from './src/routes/adminUserRoutes';
import adminTelegramRoutes from './src/routes/adminTelegramRoutes';
import adminAiRoutes from './src/routes/adminAiRoutes';
import adminConfigRoutes from './src/routes/adminConfigRoutes';
import adminAccountsRoutes from './src/routes/adminAccountsRoutes';
import adminFilesRoutes from './src/routes/adminFilesRoutes';
import adminAvgRouter from './src/routes/adminAvgRoutes';
import publicAvgRouter from './src/routes/publicAvgRoutes';
import adminAvgVpnRouter from './src/routes/adminAvgVpnRoutes';
import publicVpnRouter from './src/routes/publicVpnRoutes';
import { iniciarCronCuentasVencidas } from './src/services/provisionService';
import publicWallpaperRoutes from './src/routes/publicWallpaperRoutes';
import { publicManualRouter, adminManualRouter } from './src/routes/manualRequestsRoutes';

// Preserved mobile service routes
import loginRoutes from './src/routes/loginRoutes';
import registroRoutes from './src/routes/registroRoutes';
import { soporteRoutes, adminSoporteRouter } from './src/routes/soporteRoutes';
import wallpaperRoutes from './src/routes/wallpaperRoutes';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Trust Cloud Run / Reverse Proxy headers (X-Forwarded-For)
  app.set('trust proxy', 1);

  // Initialize DB on startup
  try {
    getDb();
    console.log('[AVG WALLPAPERS] SQLite Database initialized successfully.');
    // Start background account expiration cleaner (every 5 minutes)
    iniciarCronCuentasVencidas(5);
  } catch (err) {
    console.error('[AVG WALLPAPERS] Database initialization error:', err);
  }

  // 1. Assign traceId & security headers to every request
  app.use((req, res, next) => {
    const traceId = crypto.randomUUID();
    (req as any).traceId = traceId;
    res.setHeader('X-Trace-Id', traceId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
  });

  // 2. Sanitized Request Logging (no passwords, tokens or secrets)
  app.use((req, res, next) => {
    const start = Date.now();
    const traceId = (req as any).traceId;

    res.on('finish', () => {
      const duration = Date.now() - start;
      const status = res.statusCode;
      // Filter out static asset noise in logs
      if (!req.path.startsWith('/@') && !req.path.startsWith('/node_modules') && !req.path.endsWith('.css') && !req.path.endsWith('.js')) {
        console.log(`[${traceId}] ${req.method} ${req.originalUrl} - ${status} (${duration}ms)`);
      }
    });
    next();
  });

  // 3. Body Parsers
  const maxBodyLimit = `${env.MAX_FILE_SIZE_MB}mb`;
  app.use(express.json({ limit: maxBodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: maxBodyLimit }));

  // 4. CORS Whitelist Policy
  app.use((req, res, next) => {
    const origin = req.headers.origin as string | undefined;
    const allowedOrigins = env.CORS_ORIGINS;

    if (allowedOrigins.length > 0 && origin) {
      if (allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
      }
    } else {
      // In development or when no strict origins specified
      res.setHeader('Access-Control-Allow-Origin', origin || '*');
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-API-Key, X-Device-Id, device-id');
    res.setHeader('Access-Control-Allow-Credentials', 'true');

    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // 5. Health Check Endpoints
  const healthHandler = (req: express.Request, res: express.Response) => {
    try {
      const db = getDb();
      const check = db.prepare('SELECT 1 as alive').get() as { alive: number };
      const memoryUsage = process.memoryUsage();

      return res.json({
        status: 'ok',
        app: 'AVG WALLPAPERS Production API',
        timestamp: new Date().toISOString(),
        uptime_seconds: Math.floor(process.uptime()),
        database: check.alive === 1 ? 'connected' : 'unhealthy',
        memory_mb: {
          rss: Math.round(memoryUsage.rss / 1024 / 1024),
          heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024)
        }
      });
    } catch (err: any) {
      return res.status(503).json({
        status: 'error',
        message: 'Base de datos no disponible.',
        timestamp: new Date().toISOString()
      });
    }
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // 6. --- PUBLIC FLUTTER API ROUTES ---
  app.use('/api/wallpapers', publicWallpaperRoutes);

  // Direct alias for Flutter favorites
  app.get('/api/me/favorites', (req, res, next) => {
    req.url = '/user/favorites';
    publicWallpaperRoutes(req, res, next);
  });

  // Direct aliases for Account Delivery (/api/cuentas/obtener, /api/cuentas/claim, etc.)
  app.all(['/api/cuentas/obtener', '/api/cuentas/reclamar', '/api/cuentas/claim', '/api/cuentas'], (req, res, next) => {
    req.url = '/obtener-cuenta';
    publicWallpaperRoutes(req, res, next);
  });

  // Direct aliases for Dark File Delivery (/api/archivos/obtener, /api/archivos/claim, /api/dark/obtener, etc.)
  app.all(['/api/archivos/obtener', '/api/archivos/reclamar', '/api/archivos/claim', '/api/archivos/descargar', '/api/archivos', '/api/dark/obtener'], (req, res, next) => {
    req.url = '/obtener-archivo';
    publicWallpaperRoutes(req, res, next);
  });

  // Public Manual Requests & Telegram Topics Chat (/api/public/files/manual-requests, /api/archivos/solicitudes)
  app.use('/api/public/files/manual-requests', publicManualRouter);
  app.use('/api/archivos/solicitudes', publicManualRouter);
  app.use('/api/wallpapers/manual-requests', publicManualRouter);

  // Public AVG VPN Multi-VPS API (/api/public/profiles, /api/public/generate, /api/public/generate-many)
  app.use('/api/public', publicVpnRouter);

  // Public .AVG File & Account Generation Routes (/api/archivos-avg/generar, /api/bot/cuentas/confirmacion)
  app.use('/api/archivos-avg', publicAvgRouter);
  app.use('/api/public/archivos-avg', publicAvgRouter);
  app.use('/api', publicAvgRouter);

  // 7. --- ADMIN MANAGEMENT API ROUTES (Protected) ---
  app.use('/api/admin/auth', adminAuthRoutes);
  app.use('/api/admin/wallpapers', adminWallpaperRoutes);
  app.use('/api/admin/categories', adminCategoryRoutes);
  app.use('/api/admin/statistics', adminStatsRoutes);
  app.use('/api/admin/users', adminUserRoutes);
  app.use('/api/admin/telegram', adminTelegramRoutes);
  app.use('/api/admin/ai', adminAiRoutes);
  app.use('/api/admin/config', adminConfigRoutes);
  app.use('/api/admin/accounts', adminAccountsRoutes);
  app.use('/api/admin/files/manual-requests', adminManualRouter);
  app.use('/api/admin/archivos/solicitudes', adminManualRouter);
  app.use('/api/admin/files/telegram-settings', (req, res, next) => {
    req.url = '/telegram-settings' + (req.url === '/' ? '' : req.url);
    adminManualRouter(req, res, next);
  });
  // Multi-VPS AVG VPN Catalog & Orchestrator routes
  app.use('/api/admin/avg-vpn', adminAvgVpnRouter);
  // Archivos AVG routes for admin panel (also keep /api/admin/files and /api/admin/archivos for seamless compatibility)
  app.use('/api/admin/archivos-avg', adminAvgRouter);
  app.use('/api/admin/files', adminAvgRouter);
  app.use('/api/admin/archivos', adminAvgRouter);
  app.use('/api/admin/soporte', adminSoporteRouter);

  // 8. --- PRESERVED USER / CLIENT SERVICE ROUTES ---
  app.use('/api/Login', loginRoutes);
  app.use('/api/Registro', registroRoutes);
  app.use('/api/Soporte', soporteRoutes);
  app.use('/api/soporte', soporteRoutes);
  app.use('/api/public/soporte', soporteRoutes);
  app.use('/api/public/support', soporteRoutes);
  app.use('/api/support', soporteRoutes);
  app.use('/api/reportes', soporteRoutes);
  app.use('/api/public/reportes', soporteRoutes);
  app.use('/api/Wallpapers', wallpaperRoutes);

  // Fallback 404 for unmapped /api/* routes (prevents Vite SPA from serving index.html for API requests)
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      codigo: 1,
      mensaje: `Ruta de API no encontrada: ${req.method} ${req.path}`
    });
  });

  // 9. Centralized Error Handler (No stack traces in client response!)
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    const traceId = (req as any).traceId || 'N/A';
    console.error(`[${traceId}] Uncaught Exception:`, err.message || err);

    res.status(err.status || 500).json({
      codigo: 1,
      mensaje: 'Ha ocurrido un error en el servidor. Por favor intente más tarde.',
      traceId
    });
  });

  // 10. Vite Middleware / Frontend SPA Handler
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AVG WALLPAPERS] Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[AVG WALLPAPERS] Fatal server startup error:', err);
  process.exit(1);
});
