import { Router, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import { env } from '../config/env';

const router = Router();

// GET /api/admin/config
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT clave, valor, descripcion, actualizado_en FROM configuracion').all();

    const configMap: Record<string, string> = {};
    rows.forEach((r: any) => {
      configMap[r.clave] = r.valor;
    });

    return res.json({
      codigo: 0,
      mensaje: 'Configuración recuperada.',
      data: {
        dbConfig: configMap,
        rawRows: rows,
        system: {
          nodeEnv: env.NODE_ENV,
          port: env.PORT,
          dbPath: env.DB_PATH,
          jwtIssuer: env.JWT_ISSUER,
          jwtAccessMinutes: env.JWT_ACCESS_MINUTES,
          jwtRefreshDays: env.JWT_REFRESH_DAYS,
          maxFileSizeMb: env.MAX_FILE_SIZE_MB,
          telegramConfigured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_BOT_TOKEN !== '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN'),
          geminiConfigured: Boolean(env.GEMINI_API_KEY && !env.GEMINI_API_KEY.startsWith('AIzaSySample')),
          darktunnelConfigured: Boolean(configMap['darktunnel_api_url']),
          corsOrigins: env.CORS_ORIGINS
        }
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar configuración.' });
  }
});

// PUT /api/admin/config (SUPERADMIN ONLY)
router.put('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para modificar la configuración del sistema y claves de API.'
    });
  }

  const { settings } = req.body;
  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ codigo: 1, mensaje: 'Objeto de configuración requerido.' });
  }

  try {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO configuracion (clave, valor, actualizado_en)
      VALUES (?, ?, datetime('now', 'localtime'))
      ON CONFLICT(clave) DO UPDATE SET
        valor = excluded.valor,
        actualizado_en = datetime('now', 'localtime')
    `);

    db.transaction(() => {
      for (const [key, val] of Object.entries(settings)) {
        if (val !== undefined && val !== null) {
          stmt.run(key, String(val).trim());
        }
      }
    })();

    return res.json({
      codigo: 0,
      mensaje: 'Configuración actualizada exitosamente.'
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al guardar configuración: ${err.message}` });
  }
});

export default router;
