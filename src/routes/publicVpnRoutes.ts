import { Router, Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { getDb } from '../config/db';
import { publicVpnApiRateLimiter } from '../middlewares/rateLimit';
import { timingSafeKeyEquals } from '../services/avgSecretCrypto';
import { AvgVpnProfileRow, rowToProfile } from '../services/avgCatalogTypes';
import {
  VpsRequestError,
  generateForManyProfiles,
  generateForSingleProfile,
  lookupUserRemainingTime,
} from '../services/vpsClientService';

export const publicVpnRouter = Router();

/**
 * Middleware: Requires header X-API-Key matching env.PANEL_API_KEY (constant-time).
 * Never exposes VPS API keys or internal secrets.
 */
function requirePanelApiKey(req: Request, res: Response, next: NextFunction) {
  const configuredKey = (env.PANEL_API_KEY || '').trim();
  if (!configuredKey) {
    return res.status(503).json({
      ok: false,
      error: 'PANEL_API_KEY no está configurada en el servidor.',
    });
  }

  const providedKey = String(req.headers['x-api-key'] || '').trim();
  if (!providedKey || !timingSafeKeyEquals(providedKey, configuredKey)) {
    return res.status(401).json({
      ok: false,
      error: 'API key inválida o ausente en el header X-API-Key.',
    });
  }

  return next();
}

/**
 * GET /api/public/profiles?country=&carrier=&method=
 * Returns active profiles (id, name, country, carrier, method) for menu building.
 */
publicVpnRouter.get('/profiles', publicVpnApiRateLimiter, requirePanelApiKey, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const country = String(req.query.country || '').trim().toUpperCase();
    const carrier = String(req.query.carrier || '').trim();
    const method = String(req.query.method || '').trim().toLowerCase();

    let sql = `
      SELECT id, name, country, carrier, method
      FROM avg_vpn_profiles
      WHERE enabled = 1
    `;
    const params: any[] = [];

    if (country) {
      sql += ' AND UPPER(country) = ?';
      params.push(country);
    }
    if (carrier) {
      sql += ' AND LOWER(carrier) = LOWER(?)';
      params.push(carrier);
    }
    if (method) {
      sql += ' AND LOWER(method) = ?';
      params.push(method);
    }

    sql += ' ORDER BY country ASC, carrier ASC, name ASC';

    const rows = db.prepare(sql).all(...params) as Array<{
      id: string;
      name: string;
      country: string;
      carrier: string;
      method: string;
    }>;

    return res.json({
      ok: true,
      profiles: rows,
    });
  } catch (err: any) {
    console.error('[PublicVPN] Error listing profiles:', err?.message || err);
    return res.status(500).json({ ok: false, error: 'Error al consultar el catálogo de perfiles.' });
  }
});

/**
 * POST /api/public/generate
 * Body: { profile_id? | country?, carrier?, method?, username?, password?, ip_limit? }
 */
publicVpnRouter.post('/generate', publicVpnApiRateLimiter, requirePanelApiKey, async (req: Request, res: Response) => {
  try {
    const db = getDb();
    const {
      profile_id,
      country,
      carrier,
      method,
      username,
      password,
      ip_limit,
    } = req.body || {};

    let selectedRow: AvgVpnProfileRow | undefined;

    if (profile_id && String(profile_id).trim()) {
      const id = String(profile_id).trim();
      selectedRow = db
        .prepare('SELECT * FROM avg_vpn_profiles WHERE id = ? AND enabled = 1')
        .get(id) as AvgVpnProfileRow | undefined;

      if (!selectedRow) {
        return res.status(404).json({
          ok: false,
          error: `No se encontró un perfil activo con id "${id}".`,
        });
      }
    } else {
      const cCountry = String(country || '').trim().toUpperCase();
      const cCarrier = String(carrier || '').trim();
      const cMethod = String(method || '').trim().toLowerCase();

      if (!cCountry && !cCarrier && !cMethod) {
        return res.status(400).json({
          ok: false,
          error: 'Debes indicar profile_id o al menos un filtro (country, carrier, method).',
        });
      }

      let sql = 'SELECT * FROM avg_vpn_profiles WHERE enabled = 1';
      const params: any[] = [];
      if (cCountry) {
        sql += ' AND UPPER(country) = ?';
        params.push(cCountry);
      }
      if (cCarrier) {
        sql += ' AND LOWER(carrier) = LOWER(?)';
        params.push(cCarrier);
      }
      if (cMethod) {
        sql += ' AND LOWER(method) = ?';
        params.push(cMethod);
      }
      sql += ' ORDER BY name ASC';

      const matches = db.prepare(sql).all(...params) as AvgVpnProfileRow[];

      if (matches.length === 0) {
        return res.status(404).json({
          ok: false,
          error: 'No existe ningún perfil activo que coincida con los criterios enviados.',
        });
      }

      if (matches.length > 1) {
        return res.status(409).json({
          ok: false,
          error: `Se encontraron ${matches.length} perfiles que coinciden. Especifica profile_id.`,
          details: {
            matches: matches.map(m => ({
              id: m.id,
              name: m.name,
              country: m.country,
              carrier: m.carrier,
              method: m.method,
            })),
          },
        });
      }

      selectedRow = matches[0];
    }

    const parsedIpLimit =
      ip_limit !== undefined && ip_limit !== null && ip_limit !== ''
        ? Number(ip_limit)
        : undefined;
    if (parsedIpLimit !== undefined && (!Number.isInteger(parsedIpLimit) || parsedIpLimit < 1 || parsedIpLimit > 100)) {
      return res.status(400).json({
        ok: false,
        error: 'ip_limit debe ser un número entero entre 1 y 100.',
      });
    }

    const profile = rowToProfile(selectedRow);
    const result = await generateForSingleProfile(profile, {
      username: typeof username === 'string' ? username : undefined,
      password: typeof password === 'string' ? password : undefined,
      ip_limit: parsedIpLimit,
      source: 'public_api',
    });

    return res.json({
      ok: true,
      text: result.text,
      avg: result.avg,
      title: result.title,
      name: result.name,
      country: result.country,
      carrier: result.carrier,
      method: result.method,
      vps: result.vps,
      account: result.account,
      filename: result.filename,
      warnings: result.warnings,
    });
  } catch (err: any) {
    if (err instanceof VpsRequestError) {
      const httpStatus = [400, 401, 404, 409, 422, 502].includes(err.status) ? err.status : 502;
      return res.status(httpStatus).json({
        ok: false,
        error: err.message,
        ...(err.details ? { details: err.details } : {}),
      });
    }
    console.error('[PublicVPN] Error in /generate:', err?.message || err);
    return res.status(500).json({ ok: false, error: 'Error interno al generar la configuración.' });
  }
});

/**
 * POST /api/public/generate-many
 * Body: { profile_ids: string[], username?, password?, ip_limit? }
 */
publicVpnRouter.post('/generate-many', publicVpnApiRateLimiter, requirePanelApiKey, async (req: Request, res: Response) => {
  try {
    const { profile_ids, username, password, ip_limit } = req.body || {};

    if (!Array.isArray(profile_ids) || profile_ids.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'profile_ids debe ser un arreglo no vacío de IDs de perfil.',
      });
    }
    if (profile_ids.length > 50) {
      return res.status(400).json({
        ok: false,
        error: 'Máximo 50 perfiles por solicitud en generate-many.',
      });
    }

    const parsedIpLimit =
      ip_limit !== undefined && ip_limit !== null && ip_limit !== ''
        ? Number(ip_limit)
        : undefined;
    if (parsedIpLimit !== undefined && (!Number.isInteger(parsedIpLimit) || parsedIpLimit < 1 || parsedIpLimit > 100)) {
      return res.status(400).json({
        ok: false,
        error: 'ip_limit debe ser un número entero entre 1 y 100.',
      });
    }

    const result = await generateForManyProfiles(profile_ids.map(String), {
      username: typeof username === 'string' ? username : undefined,
      password: typeof password === 'string' ? password : undefined,
      ip_limit: parsedIpLimit,
      source: 'public_api',
    });

    return res.json(result);
  } catch (err: any) {
    if (err instanceof VpsRequestError) {
      const httpStatus = [400, 401, 404, 409, 422, 502].includes(err.status) ? err.status : 502;
      return res.status(httpStatus).json({
        ok: false,
        error: err.message,
        ...(err.details ? { details: err.details } : {}),
      });
    }
    console.error('[PublicVPN] Error in /generate-many:', err?.message || err);
    return res.status(500).json({ ok: false, error: 'Error interno en generación múltiple.' });
  }
});

/**
 * GET /api/public/users/:username/remaining?vps_id=&profile_id=
 * Queries GET {vps}/api/v1/users/{username}/remaining on jm_api.py and returns remaining_seconds.
 * Returns 404 if user does not exist; remaining_seconds: 0 if expired.
 */
publicVpnRouter.get(
  '/users/:username/remaining',
  publicVpnApiRateLimiter,
  requirePanelApiKey,
  async (req: Request, res: Response) => {
    try {
      const username = String(req.params.username || '').trim();
      const vpsId = typeof req.query.vps_id === 'string' ? req.query.vps_id.trim() : undefined;
      const profileId =
        typeof req.query.profile_id === 'string' ? req.query.profile_id.trim() : undefined;

      const result = await lookupUserRemainingTime(username, {
        vps_id: vpsId,
        profile_id: profileId,
      });

      return res.json(result);
    } catch (err: any) {
      if (err instanceof VpsRequestError) {
        const httpStatus = [400, 401, 404, 409, 422, 502].includes(err.status) ? err.status : 502;
        return res.status(httpStatus).json({
          ok: false,
          error: err.message,
          ...(err.details ? { details: err.details } : {}),
        });
      }
      console.error('[PublicVPN] Error in /users/:username/remaining:', err?.message || err);
      return res.status(500).json({ ok: false, error: 'Error al consultar tiempo restante.' });
    }
  }
);

export default publicVpnRouter;
