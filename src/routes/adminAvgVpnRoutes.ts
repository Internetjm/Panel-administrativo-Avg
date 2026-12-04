import { Router, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { getDb } from '../config/db';
import { env } from '../config/env';
import { AuthenticatedRequest, requireAdminAuth } from '../middlewares/authMiddleware';
import { adminAvgRateLimiter } from '../middlewares/rateLimit';
import { encryptSecret, maskApiKey, validateVpsUrl } from '../services/avgSecretCrypto';
import {
  AvgVpnProfile,
  AvgVpnProfileRow,
  DEFAULT_AVG_CATALOG_SEED,
  GenerationHistoryRow,
  VpsServerRecord,
  rowToProfile,
  rowToVpsPublic,
  slugifyProfileId,
  validateAndNormalizeProfile,
} from '../services/avgCatalogTypes';
import {
  VpsRequestError,
  fetchVpsInfo,
  fetchVpsPreview,
  generateForSingleProfile,
  lookupUserRemainingTime,
} from '../services/vpsClientService';

export const adminAvgVpnRouter = Router();

// Protect all admin AVG VPN endpoints with admin auth + rate limit
adminAvgVpnRouter.use(adminAvgRateLimiter, requireAdminAuth);

// ============================================================================
// META & STATUS (Never exposes PANEL_API_KEY or VPS API keys)
// ============================================================================
adminAvgVpnRouter.get('/meta', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const vpsTotal = (db.prepare('SELECT COUNT(*) as c FROM avg_vps_servers').get() as any)?.c || 0;
    const vpsActive = (db.prepare('SELECT COUNT(*) as c FROM avg_vps_servers WHERE enabled = 1').get() as any)?.c || 0;
    const profilesTotal = (db.prepare('SELECT COUNT(*) as c FROM avg_vpn_profiles').get() as any)?.c || 0;
    const profilesActive = (db.prepare('SELECT COUNT(*) as c FROM avg_vpn_profiles WHERE enabled = 1').get() as any)?.c || 0;
    const historyToday = (
      db
        .prepare("SELECT COUNT(*) as c FROM avg_generation_history WHERE date(created_at) = date('now', 'localtime')")
        .get() as any
    )?.c || 0;

    const seedFileOnDisk = findSeedFilePath();

    return res.json({
      ok: true,
      stats: {
        vps_total: vpsTotal,
        vps_active: vpsActive,
        profiles_total: profilesTotal,
        profiles_active: profilesActive,
        generations_today: historyToday,
      },
      public_api: {
        configured: Boolean(env.PANEL_API_KEY && env.PANEL_API_KEY.trim().length > 0),
        api_key_masked: env.PANEL_API_KEY ? maskApiKey(env.PANEL_API_KEY) : '',
        endpoints: {
          profiles: '/api/public/profiles',
          generate: '/api/public/generate',
          generate_many: '/api/public/generate-many',
        },
      },
      seed_file_available: Boolean(seedFileOnDisk),
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al obtener resumen.' });
  }
});

// ============================================================================
// VPS SERVERS CRUD + TEST CONNECTION + BATCH MIGRATE PROFILES
// ============================================================================
adminAvgVpnRouter.get('/vps', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const vpsRows = db
      .prepare('SELECT * FROM avg_vps_servers ORDER BY enabled DESC, name ASC')
      .all() as VpsServerRecord[];
    const profileRows = db
      .prepare('SELECT vps_ids_json FROM avg_vpn_profiles')
      .all() as Array<{ vps_ids_json: string }>;

    const countByVps = new Map<string, number>();
    for (const p of profileRows) {
      try {
        const ids = JSON.parse(p.vps_ids_json || '[]');
        if (Array.isArray(ids)) {
          for (const id of ids) {
            countByVps.set(id, (countByVps.get(id) || 0) + 1);
          }
        }
      } catch {
        // ignore malformed json
      }
    }

    return res.json({
      ok: true,
      vps: vpsRows.map(r => rowToVpsPublic(r, countByVps.get(r.id) || 0)),
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al listar servidores VPS.' });
  }
});

adminAvgVpnRouter.post('/vps', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { id: rawId, name, url, api_key, enabled = true, weight = 1, notes = '' } = req.body || {};

    const cleanName = String(name || '').trim();
    if (!cleanName || cleanName.length > 80) {
      return res.status(400).json({ ok: false, error: 'El nombre del VPS es obligatorio (máx. 80 caracteres).' });
    }

    const cleanId = slugifyProfileId(String(rawId || cleanName)).slice(0, 48);
    if (!/^[a-z0-9_-]{2,48}$/.test(cleanId)) {
      return res.status(400).json({
        ok: false,
        error: 'El ID del VPS debe tener 2-48 caracteres (a-z, 0-9, _ o -).',
      });
    }

    const urlCheck = validateVpsUrl(String(url || ''));
    if (!urlCheck.valid || !urlCheck.normalized) {
      return res.status(400).json({ ok: false, error: urlCheck.error || 'URL de VPS inválida.' });
    }

    const cleanKey = String(api_key || '').trim();
    if (!cleanKey) {
      return res.status(400).json({ ok: false, error: 'La API key del VPS es obligatoria al crear.' });
    }

    const numWeight = Math.max(1, Math.min(100, parseInt(String(weight), 10) || 1));

    const existing = db.prepare('SELECT id FROM avg_vps_servers WHERE id = ?').get(cleanId);
    if (existing) {
      return res.status(409).json({ ok: false, error: `Ya existe un VPS con el ID "${cleanId}".` });
    }

    const encryptedKey = encryptSecret(cleanKey);
    const hint = maskApiKey(cleanKey);

    db.prepare(`
      INSERT INTO avg_vps_servers (id, name, url, api_key_enc, api_key_hint, enabled, weight, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cleanId,
      cleanName,
      urlCheck.normalized,
      encryptedKey,
      hint,
      enabled ? 1 : 0,
      numWeight,
      String(notes || '').trim()
    );

    const created = db.prepare('SELECT * FROM avg_vps_servers WHERE id = ?').get(cleanId) as VpsServerRecord;
    return res.status(201).json({ ok: true, vps: rowToVpsPublic(created, 0) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al crear VPS.' });
  }
});

adminAvgVpnRouter.put('/vps/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM avg_vps_servers WHERE id = ?').get(id) as VpsServerRecord | undefined;
    if (!existing) {
      return res.status(404).json({ ok: false, error: `VPS "${id}" no encontrado.` });
    }

    const { name, url, api_key, enabled, weight, notes } = req.body || {};

    const cleanName = name !== undefined ? String(name).trim() : existing.name;
    if (!cleanName || cleanName.length > 80) {
      return res.status(400).json({ ok: false, error: 'El nombre del VPS es obligatorio (máx. 80 caracteres).' });
    }

    let finalUrl = existing.url;
    if (url !== undefined) {
      const urlCheck = validateVpsUrl(String(url));
      if (!urlCheck.valid || !urlCheck.normalized) {
        return res.status(400).json({ ok: false, error: urlCheck.error || 'URL de VPS inválida.' });
      }
      finalUrl = urlCheck.normalized;
    }

    let finalEncKey = existing.api_key_enc;
    let finalHint = existing.api_key_hint;
    if (typeof api_key === 'string' && api_key.trim().length > 0) {
      finalEncKey = encryptSecret(api_key.trim());
      finalHint = maskApiKey(api_key.trim());
    }

    const finalEnabled = enabled !== undefined ? (enabled ? 1 : 0) : existing.enabled;
    const finalWeight =
      weight !== undefined
        ? Math.max(1, Math.min(100, parseInt(String(weight), 10) || 1))
        : existing.weight;
    const finalNotes = notes !== undefined ? String(notes).trim() : existing.notes;

    db.prepare(`
      UPDATE avg_vps_servers
      SET name = ?, url = ?, api_key_enc = ?, api_key_hint = ?, enabled = ?, weight = ?, notes = ?,
          updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(cleanName, finalUrl, finalEncKey, finalHint, finalEnabled, finalWeight, finalNotes, id);

    const updated = db.prepare('SELECT * FROM avg_vps_servers WHERE id = ?').get(id) as VpsServerRecord;
    return res.json({ ok: true, vps: rowToVpsPublic(updated) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al actualizar VPS.' });
  }
});

adminAvgVpnRouter.delete('/vps/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM avg_vps_servers WHERE id = ?').get(id) as VpsServerRecord | undefined;
    if (!existing) {
      return res.status(404).json({ ok: false, error: `VPS "${id}" no encontrado.` });
    }

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM avg_vps_servers WHERE id = ?').run(id);
      // Clean references from profiles
      const profiles = db.prepare('SELECT id, vps_ids_json FROM avg_vpn_profiles').all() as Array<{
        id: string;
        vps_ids_json: string;
      }>;
      const updateStmt = db.prepare(
        "UPDATE avg_vpn_profiles SET vps_ids_json = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
      );
      for (const p of profiles) {
        try {
          const ids = JSON.parse(p.vps_ids_json || '[]');
          if (Array.isArray(ids) && ids.includes(id)) {
            const filtered = ids.filter((v: string) => v !== id);
            updateStmt.run(JSON.stringify(filtered), p.id);
          }
        } catch {
          // ignore
        }
      }
    });
    tx();

    return res.json({ ok: true, deleted_id: id });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al eliminar VPS.' });
  }
});

adminAvgVpnRouter.post('/vps/:id/test', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    const vps = db.prepare('SELECT * FROM avg_vps_servers WHERE id = ?').get(id) as VpsServerRecord | undefined;
    if (!vps) {
      return res.status(404).json({ ok: false, error: `VPS "${id}" no encontrado.` });
    }

    const start = Date.now();
    const info = await fetchVpsInfo(vps);
    const latency_ms = Date.now() - start;

    db.prepare(`
      UPDATE avg_vps_servers
      SET last_info_json = ?, last_checked_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(JSON.stringify(info), id);

    return res.json({
      ok: true,
      vps_id: id,
      latency_ms,
      info,
    });
  } catch (err: any) {
    const status = err instanceof VpsRequestError ? (err.status >= 400 && err.status < 600 ? err.status : 502) : 502;
    return res.status(status).json({
      ok: false,
      error: err?.message || 'Error al probar conexión con el VPS.',
    });
  }
});

/**
 * Batch action: Move profiles from one VPS to another (replaces from_vps_id with to_vps_id).
 */
adminAvgVpnRouter.post('/vps/migrate-profiles', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { from_vps_id, to_vps_id, profile_ids } = req.body || {};

    const fromId = String(from_vps_id || '').trim();
    const toId = String(to_vps_id || '').trim();

    if (!fromId || !toId) {
      return res.status(400).json({ ok: false, error: 'Debes indicar el VPS origen y el VPS destino.' });
    }
    if (fromId === toId) {
      return res.status(400).json({ ok: false, error: 'El VPS origen y destino deben ser diferentes.' });
    }

    const targetVps = db.prepare('SELECT id, name FROM avg_vps_servers WHERE id = ?').get(toId) as
      | { id: string; name: string }
      | undefined;
    if (!targetVps) {
      return res.status(404).json({ ok: false, error: `VPS destino "${toId}" no existe.` });
    }

    const filterIds = Array.isArray(profile_ids) && profile_ids.length > 0 ? new Set(profile_ids.map(String)) : null;

    const allProfiles = db.prepare('SELECT id, vps_ids_json FROM avg_vpn_profiles').all() as Array<{
      id: string;
      vps_ids_json: string;
    }>;

    let updatedCount = 0;
    const updateStmt = db.prepare(
      "UPDATE avg_vpn_profiles SET vps_ids_json = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
    );

    const tx = db.transaction(() => {
      for (const p of allProfiles) {
        if (filterIds && !filterIds.has(p.id)) continue;
        let ids: string[] = [];
        try {
          ids = JSON.parse(p.vps_ids_json || '[]');
        } catch {
          ids = [];
        }
        if (ids.includes(fromId)) {
          const nextIds = Array.from(new Set(ids.map(v => (v === fromId ? toId : v))));
          updateStmt.run(JSON.stringify(nextIds), p.id);
          updatedCount++;
        }
      }
    });
    tx();

    return res.json({
      ok: true,
      updated_count: updatedCount,
      from_vps_id: fromId,
      to_vps_id: toId,
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al migrar perfiles.' });
  }
});

// ============================================================================
// PROFILES CATALOG CRUD + DUPLICATE + BULK ACTIONS + XML PREVIEW
// ============================================================================
adminAvgVpnRouter.get('/profiles', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const country = String(req.query.country || '').trim().toUpperCase();
    const carrier = String(req.query.carrier || '').trim();
    const method = String(req.query.method || '').trim().toLowerCase();
    const vpsId = String(req.query.vps_id || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    let sql = 'SELECT * FROM avg_vpn_profiles WHERE 1=1';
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

    const rows = db.prepare(sql).all(...params) as AvgVpnProfileRow[];
    const linkedWalls = db
      .prepare('SELECT cod_wallpaper, nombre, avg_profile_id FROM wallpapers WHERE avg_profile_id IS NOT NULL')
      .all() as Array<{ cod_wallpaper: number; nombre: string; avg_profile_id: string }>;
    const wallByProfile = new Map(linkedWalls.map(w => [w.avg_profile_id, w]));

    let profiles = rows.map(row => {
      const p = rowToProfile(row);
      const linked = wallByProfile.get(p.id);
      return {
        ...p,
        wallpaper_id: linked ? linked.cod_wallpaper : null,
        wallpaper_nombre: linked ? linked.nombre : null,
      };
    });

    if (vpsId) {
      profiles = profiles.filter(p => p.vps_ids.includes(vpsId));
    }
    if (q) {
      profiles = profiles.filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.carrier.toLowerCase().includes(q) ||
          p.country.toLowerCase().includes(q) ||
          p.front.toLowerCase().includes(q) ||
          p.sni.toLowerCase().includes(q) ||
          p.notes.toLowerCase().includes(q)
      );
    }

    return res.json({ ok: true, profiles });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al listar perfiles.' });
  }
});

adminAvgVpnRouter.post('/profiles', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const validation = validateAndNormalizeProfile(req.body);
    if (!validation.valid || !validation.profile) {
      return res.status(400).json({
        ok: false,
        error: validation.errors.join(' '),
        details: { errors: validation.errors },
      });
    }

    const p = validation.profile;
    const existing = db.prepare('SELECT id FROM avg_vpn_profiles WHERE id = ?').get(p.id);
    if (existing) {
      return res.status(409).json({ ok: false, error: `Ya existe un perfil con ID "${p.id}".` });
    }

    const requestedWallId =
      req.body?.wallpaper_id !== undefined && req.body?.wallpaper_id !== null && req.body?.wallpaper_id !== ''
        ? Number(req.body.wallpaper_id)
        : null;

    if (requestedWallId !== null) {
      const wall = db
        .prepare('SELECT cod_wallpaper, nombre, avg_profile_id FROM wallpapers WHERE cod_wallpaper = ?')
        .get(requestedWallId) as { cod_wallpaper: number; nombre: string; avg_profile_id: string | null } | undefined;
      if (!wall) {
        return res.status(404).json({ ok: false, error: `Wallpaper #${requestedWallId} no encontrado.` });
      }
      if (wall.avg_profile_id && wall.avg_profile_id !== p.id) {
        return res.status(409).json({
          ok: false,
          error: `El wallpaper #${wall.cod_wallpaper} ("${wall.nombre}") ya está asociado al perfil "${wall.avg_profile_id}".`,
        });
      }
    }

    db.transaction(() => {
      upsertProfileRow(db, p);
      if (requestedWallId !== null) {
        db.prepare('UPDATE wallpapers SET avg_profile_id = NULL WHERE avg_profile_id = ?').run(p.id);
        db.prepare('UPDATE wallpapers SET avg_profile_id = ? WHERE cod_wallpaper = ?').run(p.id, requestedWallId);
      }
    })();

    const created = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(p.id) as AvgVpnProfileRow;
    const linked = db
      .prepare('SELECT cod_wallpaper, nombre FROM wallpapers WHERE avg_profile_id = ?')
      .get(p.id) as { cod_wallpaper: number; nombre: string } | undefined;
    return res.status(201).json({
      ok: true,
      profile: {
        ...rowToProfile(created),
        wallpaper_id: linked ? linked.cod_wallpaper : null,
        wallpaper_nombre: linked ? linked.nombre : null,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al crear perfil.' });
  }
});

adminAvgVpnRouter.put('/profiles/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const currentId = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(currentId) as
      | AvgVpnProfileRow
      | undefined;
    if (!existing) {
      return res.status(404).json({ ok: false, error: `Perfil "${currentId}" no encontrado.` });
    }

    const merged = { ...rowToProfile(existing), ...(req.body || {}) };
    const validation = validateAndNormalizeProfile(merged);
    if (!validation.valid || !validation.profile) {
      return res.status(400).json({
        ok: false,
        error: validation.errors.join(' '),
        details: { errors: validation.errors },
      });
    }

    const p = validation.profile;
    const hasWallpaperField = Object.prototype.hasOwnProperty.call(req.body || {}, 'wallpaper_id');
    const requestedWallId =
      hasWallpaperField && req.body.wallpaper_id !== null && req.body.wallpaper_id !== ''
        ? Number(req.body.wallpaper_id)
        : null;

    if (hasWallpaperField && requestedWallId !== null) {
      const wall = db
        .prepare('SELECT cod_wallpaper, nombre, avg_profile_id FROM wallpapers WHERE cod_wallpaper = ?')
        .get(requestedWallId) as { cod_wallpaper: number; nombre: string; avg_profile_id: string | null } | undefined;
      if (!wall) {
        return res.status(404).json({ ok: false, error: `Wallpaper #${requestedWallId} no encontrado.` });
      }
      if (wall.avg_profile_id && wall.avg_profile_id !== currentId && wall.avg_profile_id !== p.id) {
        return res.status(409).json({
          ok: false,
          error: `El wallpaper #${wall.cod_wallpaper} ("${wall.nombre}") ya está asociado al perfil "${wall.avg_profile_id}".`,
        });
      }
    }

    if (p.id !== currentId) {
      const collision = db.prepare('SELECT id FROM avg_vpn_profiles WHERE id = ?').get(p.id);
      if (collision) {
        return res.status(409).json({ ok: false, error: `El nuevo ID "${p.id}" ya está en uso.` });
      }
    }

    db.transaction(() => {
      if (p.id !== currentId) {
        db.prepare('DELETE FROM avg_vpn_profiles WHERE id = ?').run(currentId);
        upsertProfileRow(db, p);
        db.prepare('UPDATE wallpapers SET avg_profile_id = ? WHERE avg_profile_id = ?').run(p.id, currentId);
      } else {
        upsertProfileRow(db, p);
      }

      if (hasWallpaperField) {
        db.prepare('UPDATE wallpapers SET avg_profile_id = NULL WHERE avg_profile_id = ?').run(p.id);
        if (requestedWallId !== null) {
          db.prepare('UPDATE wallpapers SET avg_profile_id = ? WHERE cod_wallpaper = ?').run(p.id, requestedWallId);
        }
      }
    })();

    const updated = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(p.id) as AvgVpnProfileRow;
    const linked = db
      .prepare('SELECT cod_wallpaper, nombre FROM wallpapers WHERE avg_profile_id = ?')
      .get(p.id) as { cod_wallpaper: number; nombre: string } | undefined;
    return res.json({
      ok: true,
      profile: {
        ...rowToProfile(updated),
        wallpaper_id: linked ? linked.cod_wallpaper : null,
        wallpaper_nombre: linked ? linked.nombre : null,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al actualizar perfil.' });
  }
});

adminAvgVpnRouter.post('/profiles/:id/duplicate', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const sourceId = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(sourceId) as
      | AvgVpnProfileRow
      | undefined;
    if (!existing) {
      return res.status(404).json({ ok: false, error: `Perfil "${sourceId}" no encontrado.` });
    }

    const base = rowToProfile(existing);
    let candidateId = `${base.id.slice(0, 56)}-copia`;
    let suffix = 2;
    while (db.prepare('SELECT id FROM avg_vpn_profiles WHERE id = ?').get(candidateId)) {
      candidateId = `${base.id.slice(0, 54)}-copia-${suffix}`;
      suffix++;
    }

    const cloned: AvgVpnProfile = {
      ...base,
      id: candidateId,
      name: `${base.name} (Copia)`,
    };

    upsertProfileRow(db, cloned);
    const created = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(candidateId) as AvgVpnProfileRow;
    return res.status(201).json({ ok: true, profile: rowToProfile(created) });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al duplicar perfil.' });
  }
});

adminAvgVpnRouter.delete('/profiles/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const id = String(req.params.id || '').trim();
    let changes = 0;
    db.transaction(() => {
      db.prepare('UPDATE wallpapers SET avg_profile_id = NULL WHERE avg_profile_id = ?').run(id);
      changes = db.prepare('DELETE FROM avg_vpn_profiles WHERE id = ?').run(id).changes;
    })();
    if (changes === 0) {
      return res.status(404).json({ ok: false, error: `Perfil "${id}" no encontrado.` });
    }
    return res.json({ ok: true, deleted_id: id });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al eliminar perfil.' });
  }
});

adminAvgVpnRouter.post('/profiles/bulk', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { action, profile_ids, vps_ids, assign_mode } = req.body || {};
    if (!Array.isArray(profile_ids) || profile_ids.length === 0) {
      return res.status(400).json({ ok: false, error: 'Selecciona al menos un perfil.' });
    }
    const cleanIds = Array.from(new Set(profile_ids.map(String).filter(Boolean)));
    let affected = 0;

    const tx = db.transaction(() => {
      if (action === 'enable' || action === 'disable') {
        const val = action === 'enable' ? 1 : 0;
        const stmt = db.prepare(
          "UPDATE avg_vpn_profiles SET enabled = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
        );
        for (const id of cleanIds) {
          affected += stmt.run(val, id).changes;
        }
      } else if (action === 'delete') {
        const clearWall = db.prepare('UPDATE wallpapers SET avg_profile_id = NULL WHERE avg_profile_id = ?');
        const stmt = db.prepare('DELETE FROM avg_vpn_profiles WHERE id = ?');
        for (const id of cleanIds) {
          clearWall.run(id);
          affected += stmt.run(id).changes;
        }
      } else if (action === 'assign_vps') {
        const nextVpsIds = Array.isArray(vps_ids) ? Array.from(new Set(vps_ids.map(String).filter(Boolean))) : [];
        const getStmt = db.prepare('SELECT vps_ids_json FROM avg_vpn_profiles WHERE id = ?');
        const updStmt = db.prepare(
          "UPDATE avg_vpn_profiles SET vps_ids_json = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
        );
        for (const id of cleanIds) {
          const row = getStmt.get(id) as { vps_ids_json: string } | undefined;
          if (!row) continue;
          let finalList = nextVpsIds;
          if (assign_mode === 'add') {
            try {
              const current = JSON.parse(row.vps_ids_json || '[]');
              finalList = Array.from(new Set([...(Array.isArray(current) ? current : []), ...nextVpsIds]));
            } catch {
              finalList = nextVpsIds;
            }
          }
          affected += updStmt.run(JSON.stringify(finalList), id).changes;
        }
      } else {
        throw new Error('Acción en lote no válida.');
      }
    });
    tx();

    return res.json({ ok: true, action, affected });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Error en acción masiva.' });
  }
});

/**
 * POST /api/admin/avg-vpn/profiles/preview
 * Calls POST {first_active_vps}/api/v1/preview with the profile JSON (even unsaved drafts).
 */
adminAvgVpnRouter.post('/profiles/preview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rawProfile = req.body?.profile || req.body;
    const validation = validateAndNormalizeProfile(rawProfile);
    if (!validation.valid || !validation.profile) {
      return res.status(400).json({
        ok: false,
        error: validation.errors.join(' '),
        details: { errors: validation.errors },
      });
    }

    const profile = validation.profile;
    const preferredVpsId = req.body?.vps_id ? String(req.body.vps_id).trim() : null;

    let chosenVps: VpsServerRecord | undefined;
    if (preferredVpsId) {
      chosenVps = db
        .prepare('SELECT * FROM avg_vps_servers WHERE id = ? AND enabled = 1')
        .get(preferredVpsId) as VpsServerRecord | undefined;
    }

    if (!chosenVps) {
      const enabledVps = db
        .prepare('SELECT * FROM avg_vps_servers WHERE enabled = 1')
        .all() as VpsServerRecord[];
      const byId = new Map(enabledVps.map(v => [v.id, v]));
      for (const vid of profile.vps_ids) {
        if (byId.has(vid)) {
          chosenVps = byId.get(vid);
          break;
        }
      }
    }

    if (!chosenVps) {
      return res.status(422).json({
        ok: false,
        error: 'Asigna al menos un servidor VPS activo a este perfil para generar la vista previa XML.',
      });
    }

    const preview = await fetchVpsPreview(chosenVps, profile);
    return res.json({
      ok: true,
      preview: true,
      vps: { id: chosenVps.id, name: chosenVps.name },
      name: preview.name || profile.name,
      filename: preview.filename || `${profile.id}_preview.avg`,
      link: preview.link || '',
      avg: preview.avg || '',
      warnings: Array.isArray(preview.warnings) ? preview.warnings : [],
    });
  } catch (err: any) {
    const status = err instanceof VpsRequestError ? (err.status >= 400 && err.status < 600 ? err.status : 502) : 502;
    return res.status(status).json({
      ok: false,
      error: err?.message || 'Error al obtener vista previa desde el VPS.',
    });
  }
});

// ============================================================================
// BULK HOST REPLACEMENT (Cambio masivo)
// ============================================================================
function computeBulkReplaceMatches(body: any) {
  const db = getDb();
  const carrier = String(body?.carrier || '').trim();
  const country = String(body?.country || '').trim().toUpperCase();
  const method = String(body?.method || '').trim().toLowerCase();
  const field = String(body?.field || '').trim();
  const oldValue = String(body?.old_value ?? '').trim();
  const newValue = String(body?.new_value ?? '').trim();
  const matchMode = body?.match_mode === 'contains' ? 'contains' : 'exact';

  if (!carrier) {
    throw new Error('Debes seleccionar una compañía (carrier).');
  }
  if (!['front', 'sni', 'v2.host'].includes(field)) {
    throw new Error('Campo inválido. Solo se permite front, sni o v2.host.');
  }
  if (!oldValue) {
    throw new Error('Debes ingresar el valor viejo a buscar.');
  }
  if (!newValue) {
    throw new Error('Debes ingresar el valor nuevo.');
  }

  let sql = 'SELECT * FROM avg_vpn_profiles WHERE LOWER(carrier) = LOWER(?)';
  const params: any[] = [carrier];
  if (country) {
    sql += ' AND UPPER(country) = ?';
    params.push(country);
  }
  if (method) {
    sql += ' AND LOWER(method) = ?';
    params.push(method);
  }
  sql += ' ORDER BY country ASC, name ASC';

  const rows = db.prepare(sql).all(...params) as AvgVpnProfileRow[];
  const affected: Array<{
    id: string;
    name: string;
    country: string;
    carrier: string;
    method: string;
    before: string;
    after: string;
    updatedProfile: AvgVpnProfile;
  }> = [];

  for (const row of rows) {
    const profile = rowToProfile(row);
    let currentVal = '';
    if (field === 'front') currentVal = profile.front;
    else if (field === 'sni') currentVal = profile.sni;
    else if (field === 'v2.host') {
      if (profile.method !== 'v2ray') continue;
      currentVal = profile.v2.host;
    }

    const matches =
      matchMode === 'contains'
        ? currentVal.includes(oldValue)
        : currentVal.trim() === oldValue;

    if (!matches) continue;

    const nextVal =
      matchMode === 'contains' ? currentVal.split(oldValue).join(newValue) : newValue;

    if (nextVal === currentVal) continue;

    const updatedProfile: AvgVpnProfile = {
      ...profile,
      v2: { ...profile.v2 },
    };
    if (field === 'front') updatedProfile.front = nextVal;
    else if (field === 'sni') updatedProfile.sni = nextVal;
    else if (field === 'v2.host') updatedProfile.v2.host = nextVal;

    affected.push({
      id: profile.id,
      name: profile.name,
      country: profile.country,
      carrier: profile.carrier,
      method: profile.method,
      before: currentVal,
      after: nextVal,
      updatedProfile,
    });
  }

  return { affected, field, oldValue, newValue };
}

adminAvgVpnRouter.post('/bulk-replace/preview', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { affected, field } = computeBulkReplaceMatches(req.body);
    return res.json({
      ok: true,
      field,
      affected_count: affected.length,
      preview: affected.map(({ updatedProfile: _u, ...item }) => item),
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Error en previsualización.' });
  }
});

adminAvgVpnRouter.post('/bulk-replace/apply', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { affected, field } = computeBulkReplaceMatches(req.body);

    const tx = db.transaction(() => {
      for (const item of affected) {
        upsertProfileRow(db, item.updatedProfile);
      }
    });
    tx();

    return res.json({
      ok: true,
      field,
      updated_count: affected.length,
    });
  } catch (err: any) {
    return res.status(400).json({ ok: false, error: err?.message || 'Error al aplicar cambio masivo.' });
  }
});

// ============================================================================
// EXPORT / IMPORT / IMPORT SEED
// ============================================================================
adminAvgVpnRouter.get('/export', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const vpsRows = db.prepare('SELECT * FROM avg_vps_servers ORDER BY name ASC').all() as VpsServerRecord[];
    const profRows = db
      .prepare('SELECT * FROM avg_vpn_profiles ORDER BY country ASC, carrier ASC, name ASC')
      .all() as AvgVpnProfileRow[];

    const payload = {
      exported_at: new Date().toISOString(),
      version: 1,
      vps: vpsRows.map(v => ({
        id: v.id,
        name: v.name,
        url: v.url,
        enabled: v.enabled === 1,
        weight: Number(v.weight) || 1,
        notes: v.notes || '',
      })),
      profiles: profRows.map(rowToProfile).map(({ created_at: _c, updated_at: _u, ...rest }) => rest),
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="avg_catalog_export.json"');
    return res.send(JSON.stringify(payload, null, 2));
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al exportar catálogo.' });
  }
});

function runProfileImport(rawList: any[], replaceAll: boolean) {
  const db = getDb();
  const validProfiles: AvgVpnProfile[] = [];
  const errors: Array<{ index: number; id: string; error: string }> = [];

  rawList.forEach((item, index) => {
    const check = validateAndNormalizeProfile(item);
    if (!check.valid || !check.profile) {
      errors.push({
        index,
        id: String(item?.id || `#${index + 1}`),
        error: check.errors.join(' '),
      });
    } else {
      validProfiles.push(check.profile);
    }
  });

  if (replaceAll && validProfiles.length === 0 && rawList.length > 0) {
    return { added: 0, updated: 0, errors };
  }

  let added = 0;
  let updated = 0;

  const tx = db.transaction(() => {
    if (replaceAll) {
      db.prepare('DELETE FROM avg_vpn_profiles').run();
    }

    const existsStmt = db.prepare('SELECT id FROM avg_vpn_profiles WHERE id = ?');
    for (const p of validProfiles) {
      const exists = Boolean(existsStmt.get(p.id));
      upsertProfileRow(db, p);
      if (exists) updated++;
      else added++;
    }
  });
  tx();

  return { added, updated, errors };
}

adminAvgVpnRouter.post('/import', (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body;
    const replaceAll = Boolean(body?.replace_all);
    let rawProfiles: any[] = [];

    if (Array.isArray(body)) {
      rawProfiles = body;
    } else if (Array.isArray(body?.profiles)) {
      rawProfiles = body.profiles;
    } else {
      return res.status(400).json({
        ok: false,
        error: 'El JSON debe ser un arreglo de perfiles o un objeto con la propiedad "profiles".',
      });
    }

    const result = runProfileImport(rawProfiles, replaceAll);
    return res.json({
      ok: true,
      replace_all: replaceAll,
      total_received: rawProfiles.length,
      added: result.added,
      updated: result.updated,
      errors: result.errors,
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al importar perfiles.' });
  }
});

function findSeedFilePath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'avg_catalog_seed.json'),
    path.resolve(process.cwd(), 'data', 'avg_catalog_seed.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

adminAvgVpnRouter.post('/import-seed', (req: AuthenticatedRequest, res: Response) => {
  try {
    const replaceAll = Boolean(req.body?.replace_all);
    let rawProfiles: any[] = [];
    let source = 'built_in_seed';

    // Allow passing a custom uploaded seed JSON or reading avg_catalog_seed.json from disk
    if (Array.isArray(req.body?.profiles)) {
      rawProfiles = req.body.profiles;
      source = 'uploaded_seed_file';
    } else {
      const seedPath = findSeedFilePath();
      if (seedPath) {
        const parsed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
        rawProfiles = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.profiles) ? parsed.profiles : [];
        source = path.basename(seedPath);
      } else {
        rawProfiles = DEFAULT_AVG_CATALOG_SEED;
        source = 'plantilla_semilla_incluida';
      }
    }

    const result = runProfileImport(rawProfiles, replaceAll);
    return res.json({
      ok: true,
      source,
      replace_all: replaceAll,
      added: result.added,
      updated: result.updated,
      errors: result.errors,
    });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al importar catálogo semilla.' });
  }
});

// ============================================================================
// TEST GENERATION (Probar generación — proxies the exact public API engine)
// ============================================================================
adminAvgVpnRouter.post('/test-generate', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { profile_id, username, password, ip_limit } = req.body || {};
    const id = String(profile_id || '').trim();
    if (!id) {
      return res.status(400).json({ ok: false, error: 'Selecciona un perfil para probar la generación.' });
    }

    const row = db.prepare('SELECT * FROM avg_vpn_profiles WHERE id = ?').get(id) as AvgVpnProfileRow | undefined;
    if (!row) {
      return res.status(404).json({ ok: false, error: `Perfil "${id}" no encontrado.` });
    }

    const profile = rowToProfile(row);
    const result = await generateForSingleProfile(profile, {
      username: typeof username === 'string' ? username : undefined,
      password: typeof password === 'string' ? password : undefined,
      ip_limit: ip_limit ? Number(ip_limit) : undefined,
      source: 'panel_test',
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
    return res.status(500).json({ ok: false, error: err?.message || 'Error al probar generación.' });
  }
});

// ============================================================================
// GENERATION HISTORY (Date, profile, VPS, username — NEVER passwords)
// ============================================================================
adminAvgVpnRouter.get('/history', (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const limit = Math.max(1, Math.min(300, parseInt(String(req.query.limit || '100'), 10) || 100));
    const q = String(req.query.q || '').trim().toLowerCase();

    let sql = 'SELECT * FROM avg_generation_history';
    const params: any[] = [];
    if (q) {
      sql += `
        WHERE LOWER(profile_name) LIKE ?
           OR LOWER(profile_id) LIKE ?
           OR LOWER(vps_name) LIKE ?
           OR LOWER(username) LIKE ?
           OR LOWER(carrier) LIKE ?
      `;
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }
    sql += ' ORDER BY id DESC LIMIT ?';
    params.push(limit);

    const rows = db.prepare(sql).all(...params) as GenerationHistoryRow[];
    return res.json({ ok: true, history: rows });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al cargar historial.' });
  }
});

// ============================================================================
// WALLPAPERS LIST FOR 1-TO-1 ASSOCIATION PICKER
// ============================================================================
adminAvgVpnRouter.get('/wallpapers-options', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const wallpapers = db
      .prepare(`
        SELECT cod_wallpaper, nombre, categoria, es_premium, activo, avg_profile_id as profile_id
        FROM wallpapers
        ORDER BY cod_wallpaper DESC
      `)
      .all();
    return res.json({ ok: true, wallpapers });
  } catch (err: any) {
    return res.status(500).json({ ok: false, error: err?.message || 'Error al listar wallpapers.' });
  }
});

// ============================================================================
// ADMIN TEST: CHECK USER REMAINING TIME ON VPS (/api/v1/users/{user}/remaining)
// ============================================================================
adminAvgVpnRouter.get('/users/:username/remaining', async (req: AuthenticatedRequest, res: Response) => {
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
    return res.status(500).json({ ok: false, error: err?.message || 'Error al consultar tiempo restante.' });
  }
});

// ============================================================================
// Helper: Upsert a validated AvgVpnProfile row into SQLite
// ============================================================================
function upsertProfileRow(db: ReturnType<typeof getDb>, p: AvgVpnProfile) {
  db.prepare(`
    INSERT INTO avg_vpn_profiles (
      id, name, country, carrier, method, enabled, vps_ids_json, strategy,
      front, port, sni, payload, proxy_host, proxy_port, dns_resolver,
      udp_up, udp_down, v2_json, notes, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, datetime('now', 'localtime')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      country = excluded.country,
      carrier = excluded.carrier,
      method = excluded.method,
      enabled = excluded.enabled,
      vps_ids_json = excluded.vps_ids_json,
      strategy = excluded.strategy,
      front = excluded.front,
      port = excluded.port,
      sni = excluded.sni,
      payload = excluded.payload,
      proxy_host = excluded.proxy_host,
      proxy_port = excluded.proxy_port,
      dns_resolver = excluded.dns_resolver,
      udp_up = excluded.udp_up,
      udp_down = excluded.udp_down,
      v2_json = excluded.v2_json,
      notes = excluded.notes,
      updated_at = datetime('now', 'localtime')
  `).run(
    p.id,
    p.name,
    p.country,
    p.carrier,
    p.method,
    p.enabled ? 1 : 0,
    JSON.stringify(p.vps_ids),
    p.strategy,
    p.front,
    p.port,
    p.sni,
    p.payload,
    p.proxy_host,
    p.proxy_port,
    p.dns_resolver,
    p.udp_up,
    p.udp_down,
    JSON.stringify(p.v2),
    p.notes
  );
}

export default adminAvgVpnRouter;
