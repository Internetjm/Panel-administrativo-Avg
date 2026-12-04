import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDb } from '../config/db';
import { fetchTelegramFileStream } from '../services/telegramService';
import { PlantillaAvgRow, generateAvgXmlForDevice } from '../services/avgService';
import { provisionarCuenta } from '../services/provisionService';
import { publicApiRateLimiter, imageStreamRateLimiter, searchAndAiRateLimiter } from '../middlewares/rateLimit';

const router = Router();
const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');

// Helper to hash client IP for privacy and anti-abuse verification
function getClientIpHash(req: Request): string {
  const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
  return crypto.createHash('sha256').update(ip).digest('hex').substring(0, 16);
}

function getClientDeviceId(req: Request): string {
  const devHeader = req.headers['x-device-id'] || req.headers['device-id'];
  if (devHeader && typeof devHeader === 'string') {
    return devHeader.trim();
  }
  return (req.query.device_id as string) || '';
}

interface PublicLinkedAccountSummary {
  cuenta_id: number;
  limite_entregas: number;
  cupos_restantes: number;
  disponible: boolean;
}

interface WallpaperAccountsPublicInfo {
  servicio: string | null;
  cuentas_asociadas: PublicLinkedAccountSummary[];
  total_cuentas_asociadas: number;
  cuentas_disponibles_count: number;
  cupos_totales_disponibles: number;
  tiene_multiples_cuentas: boolean;
}

/**
 * Fetches safe public metadata (NO credentials/passwords/emails/PINs) for all
 * active accounts linked to the given wallpaper IDs in a single query.
 * Each wallpaper belongs to a single service and may have N associated accounts.
 */
function fetchPublicAccountsByWallpaperIds(
  db: ReturnType<typeof getDb>,
  wallpaperIds: number[]
): Map<number, WallpaperAccountsPublicInfo> {
  const result = new Map<number, WallpaperAccountsPublicInfo>();
  const uniqueIds = Array.from(new Set(wallpaperIds.filter(id => Number.isInteger(id) && id > 0)));
  if (uniqueIds.length === 0) return result;

  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = db.prepare(`
    SELECT DISTINCT
      link.wallpaper_id,
      cr.id AS cuenta_id,
      COALESCE(cc.nombre, cr.categoria_nombre, 'Servicio Premium') AS servicio,
      COALESCE(cr.limite_entregas, 1) AS limite_entregas,
      COALESCE(cr.total_entregas, 0) AS total_entregas,
      COALESCE(cr.estado, 'DISPONIBLE') AS estado
    FROM (
      SELECT cw.wallpaper_id AS wallpaper_id, cw.cuenta_id AS cuenta_id
      FROM cuentas_wallpapers cw
      WHERE cw.wallpaper_id IN (${placeholders})
      UNION
      SELECT cr_dir.wallpaper_id AS wallpaper_id, cr_dir.id AS cuenta_id
      FROM cuentas_regalo cr_dir
      WHERE cr_dir.wallpaper_id IN (${placeholders})
      UNION
      SELECT w_dir.cod_wallpaper AS wallpaper_id, w_dir.cuenta_id AS cuenta_id
      FROM wallpapers w_dir
      WHERE w_dir.cod_wallpaper IN (${placeholders}) AND w_dir.cuenta_id IS NOT NULL
    ) link
    JOIN cuentas_regalo cr ON cr.id = link.cuenta_id AND cr.activo = 1
    LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
    ORDER BY cr.id ASC
  `).all(...uniqueIds, ...uniqueIds, ...uniqueIds) as Array<{
    wallpaper_id: number;
    cuenta_id: number;
    servicio: string;
    limite_entregas: number;
    total_entregas: number;
    estado: string;
  }>;

  const groupedByWall = new Map<number, Array<{ item: PublicLinkedAccountSummary; servicio: string }>>();
  for (const r of rows) {
    const limitVal = r.limite_entregas > 0 ? r.limite_entregas : 1;
    const cuposRestantes = Math.max(0, limitVal - (r.total_entregas || 0));
    const disponible = (r.estado === 'DISPONIBLE' || !r.estado) && cuposRestantes > 0;
    const list = groupedByWall.get(r.wallpaper_id) || [];
    list.push({
      servicio: r.servicio,
      item: {
        cuenta_id: r.cuenta_id,
        limite_entregas: limitVal,
        cupos_restantes: cuposRestantes,
        disponible
      }
    });
    groupedByWall.set(r.wallpaper_id, list);
  }

  for (const wid of uniqueIds) {
    const entries = groupedByWall.get(wid) || [];
    const cuentas = entries.map(e => e.item);
    const availableAccounts = cuentas.filter(c => c.disponible);
    const cuposTotales = availableAccounts.reduce((acc, c) => acc + c.cupos_restantes, 0);
    const singleService = entries[0]?.servicio || null;

    result.set(wid, {
      servicio: singleService,
      cuentas_asociadas: cuentas,
      total_cuentas_asociadas: cuentas.length,
      cuentas_disponibles_count: availableAccounts.length,
      cupos_totales_disponibles: cuposTotales,
      tiene_multiples_cuentas: cuentas.length > 1
    });
  }

  return result;
}

function formatWallpaperItem(w: any, accountsInfo?: WallpaperAccountsPublicInfo) {
  const id = w.cod_wallpaper || w.id;
  const isPremium = w.es_premium === 1 || w.es_premium === '1';
  // Exclusivo para wallpapers Premium: a los free no les corresponde regalo
  const hasReward = isPremium;
  const cuentasAsociadas = isPremium ? (accountsInfo?.cuentas_asociadas || []) : [];
  const totalCuentas = isPremium ? (accountsInfo?.total_cuentas_asociadas || 0) : 0;
  const cuentasDisponibles = isPremium ? (accountsInfo?.cuentas_disponibles_count || 0) : 0;
  const cuposTotales = isPremium ? (accountsInfo?.cupos_totales_disponibles || 0) : 0;
  const tieneMultiples = isPremium ? Boolean(accountsInfo?.tiene_multiples_cuentas) : false;

  const primaryService =
    accountsInfo?.servicio ||
    w.regalo_servicio ||
    'Cuenta Premium de Regalo';

  return {
    ...w,
    id,
    cod_wallpaper: id,
    profile_id: w.avg_profile_id || null,
    avg_profile_id: w.avg_profile_id || null,
    tags: typeof w.tags === 'string' && w.tags ? w.tags.split(',').map((t: string) => t.trim()) : (Array.isArray(w.tags) ? w.tags : []),
    url_imagen: `/api/wallpapers/${id}/image`,
    tiene_regalo: hasReward ? 1 : 0,
    total_cuentas_asociadas: totalCuentas,
    cuentas_disponibles_count: cuentasDisponibles,
    cupos_totales_disponibles: cuposTotales,
    tiene_multiples_cuentas: tieneMultiples,
    cuentas_asociadas: cuentasAsociadas,
    regalo: hasReward ? {
      disponible: true,
      servicio: primaryService,
      icono: '🎁',
      mensaje: '¡Este fondo premium incluye una cuenta de regalo al desbloquearlo!',
      total_cuentas: totalCuentas,
      cuentas_disponibles: cuentasDisponibles,
      cupos_totales_disponibles: cuposTotales,
      tiene_multiples_cuentas: tieneMultiples,
      cuentas_asociadas: cuentasAsociadas
    } : null
  };
}

function formatWallpaperItems(db: ReturnType<typeof getDb>, items: any[]) {
  const ids = items.map(w => Number(w.cod_wallpaper || w.id)).filter(n => Number.isInteger(n) && n > 0);
  const accountsMap = fetchPublicAccountsByWallpaperIds(db, ids);
  return items.map((w: any) => {
    const id = Number(w.cod_wallpaper || w.id);
    return formatWallpaperItem(w, accountsMap.get(id));
  });
}

// 1. GET /api/wallpapers - Main catalog for Flutter
router.get('/', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.max(1, Math.min(50, parseInt((req.query.limit as string) || '20', 10)));
    const offset = (page - 1) * limit;

    const category = req.query.category as string | undefined;
    const freeOnly = req.query.free_only === '1' || req.query.free === 'true';
    const premiumOnly = req.query.premium_only === '1' || req.query.premium === 'true';
    const orientation = req.query.orientation as string | undefined;
    const sort = (req.query.sort as string) || 'latest'; // 'latest', 'popular', 'downloads', 'favorites'

    let whereClauses = ['activo = 1'];
    let params: any[] = [];

    if (category && category !== 'all' && category.trim() !== '') {
      whereClauses.push('categoria = ?');
      params.push(category.trim());
    }

    if (freeOnly) {
      whereClauses.push('es_premium = 0');
    } else if (premiumOnly) {
      whereClauses.push('es_premium = 1');
    }

    if (orientation && orientation !== 'all') {
      whereClauses.push('orientacion = ?');
      params.push(orientation);
    }

    let orderBy = 'cod_wallpaper DESC';
    if (sort === 'popular') {
      orderBy = 'vistas DESC, cod_wallpaper DESC';
    } else if (sort === 'downloads') {
      orderBy = 'descargas DESC, cod_wallpaper DESC';
    } else if (sort === 'favorites') {
      orderBy = 'favoritos DESC, cod_wallpaper DESC';
    }

    const whereSql = `WHERE ${whereClauses.map(c => `w.${c}`).join(' AND ')}`;

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM wallpapers w ${whereSql}`).get(...params) as { total: number };
    const total = countRow.total;
    const totalPages = Math.ceil(total / limit);

    const items = db.prepare(`
      SELECT 
        w.cod_wallpaper as id,
        w.nombre,
        w.descripcion,
        w.categoria,
        w.tags,
        w.url_imagen,
        w.es_premium,
        w.orientacion,
        w.resolucion,
        w.autor,
        w.vistas,
        w.descargas,
        w.favoritos,
        w.creado_en,
        w.cuenta_id,
        w.tiene_regalo,
        w.avg_profile_id,
        cr.categoria_nombre as regalo_servicio
      FROM wallpapers w
      LEFT JOIN cuentas_regalo cr ON cr.id = COALESCE(
        w.cuenta_id,
        (
          SELECT cr2.id
          FROM cuentas_regalo cr2
          WHERE (
            cr2.wallpaper_id = w.cod_wallpaper
            OR cr2.id IN (SELECT cw.cuenta_id FROM cuentas_wallpapers cw WHERE cw.wallpaper_id = w.cod_wallpaper)
          )
          AND cr2.activo = 1
          ORDER BY CASE WHEN cr2.estado = 'DISPONIBLE' THEN 0 ELSE 1 END, cr2.id DESC
          LIMIT 1
        )
      )
      ${whereSql}
      GROUP BY w.cod_wallpaper
      ORDER BY w.${orderBy}
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    // Map items so Flutter client gets clean secure image endpoint and multi-account gift metadata
    const formattedItems = formatWallpaperItems(db, items);

    return res.json({
      codigo: 0,
      mensaje: 'Wallpapers recuperados correctamente.',
      data: {
        items: formattedItems,
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (err: any) {
    console.error('[PublicWallpapers] Error en GET /:', err);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno al consultar wallpapers.',
      data: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 }
    });
  }
});

// 2. GET /api/wallpapers/categories - List categories for Flutter chips / tabs
router.get('/categories', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const categories = db.prepare(`
      SELECT 
        c.cod_categoria as id,
        c.nombre,
        c.descripcion,
        c.icono,
        COUNT(w.cod_wallpaper) as total_wallpapers,
        SUM(CASE WHEN w.es_premium = 0 THEN 1 ELSE 0 END) as free_wallpapers,
        SUM(CASE WHEN w.es_premium = 1 THEN 1 ELSE 0 END) as premium_wallpapers
      FROM categorias c
      LEFT JOIN wallpapers w ON (w.categoria = c.nombre OR LOWER(TRIM(w.categoria)) = LOWER(TRIM(c.nombre))) AND w.activo = 1
      WHERE c.activo = 1
      GROUP BY c.cod_categoria
      ORDER BY c.orden ASC, c.nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Categorías recuperadas correctamente.',
      data: categories
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener categorías.' });
  }
});

// 3. GET /api/wallpapers/search - Search endpoint with keywords
router.get('/search', searchAndAiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const q = ((req.query.q as string) || (req.query.query as string) || '').trim();
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.max(1, Math.min(50, parseInt((req.query.limit as string) || '20', 10)));
    const offset = (page - 1) * limit;

    if (!q) {
      return res.json({
        codigo: 0,
        mensaje: 'Término de búsqueda vacío.',
        data: { items: [], page: 1, limit, total: 0, totalPages: 0 }
      });
    }

    const term = `%${q}%`;
    const countRow = db.prepare(`
      SELECT COUNT(*) as total 
      FROM wallpapers 
      WHERE activo = 1 AND (nombre LIKE ? OR tags LIKE ? OR descripcion LIKE ? OR categoria LIKE ?)
    `).get(term, term, term, term) as { total: number };

    const total = countRow.total;
    const totalPages = Math.ceil(total / limit);

    const items = db.prepare(`
      SELECT 
        cod_wallpaper as id,
        nombre,
        descripcion,
        categoria,
        tags,
        url_imagen,
        es_premium,
        orientacion,
        resolucion,
        autor,
        vistas,
        descargas,
        favoritos,
        creado_en,
        avg_profile_id
      FROM wallpapers
      WHERE activo = 1 AND (nombre LIKE ? OR tags LIKE ? OR descripcion LIKE ? OR categoria LIKE ?)
      ORDER BY vistas DESC, cod_wallpaper DESC
      LIMIT ? OFFSET ?
    `).all(term, term, term, term, limit, offset);

    const formattedItems = formatWallpaperItems(db, items);

    return res.json({
      codigo: 0,
      mensaje: 'Búsqueda completada.',
      data: {
        items: formattedItems,
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al realizar búsqueda.' });
  }
});

// 4. GET /api/wallpapers/trending - High engagement wallpapers
router.get('/trending', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const limit = Math.max(1, Math.min(30, parseInt((req.query.limit as string) || '15', 10)));

    const items = db.prepare(`
      SELECT 
        cod_wallpaper as id,
        nombre,
        descripcion,
        categoria,
        tags,
        url_imagen,
        es_premium,
        orientacion,
        resolucion,
        autor,
        vistas,
        descargas,
        favoritos,
        creado_en,
        avg_profile_id
      FROM wallpapers
      WHERE activo = 1
      ORDER BY (vistas * 1.5 + descargas * 3 + favoritos * 4) DESC
      LIMIT ?
    `).all(limit);

    const formattedItems = formatWallpaperItems(db, items);

    return res.json({
      codigo: 0,
      mensaje: 'Wallpapers en tendencia recuperados.',
      data: {
        items: formattedItems,
        total: formattedItems.length
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener tendencias.' });
  }
});

// 5. GET /api/wallpapers/latest - Newest releases
router.get('/latest', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const limit = Math.max(1, Math.min(30, parseInt((req.query.limit as string) || '15', 10)));

    const items = db.prepare(`
      SELECT 
        cod_wallpaper as id,
        nombre,
        descripcion,
        categoria,
        tags,
        url_imagen,
        es_premium,
        orientacion,
        resolucion,
        autor,
        vistas,
        descargas,
        favoritos,
        creado_en,
        avg_profile_id
      FROM wallpapers
      WHERE activo = 1
      ORDER BY cod_wallpaper DESC
      LIMIT ?
    `).all(limit);

    const formattedItems = formatWallpaperItems(db, items);

    return res.json({
      codigo: 0,
      mensaje: 'Últimos wallpapers recuperados.',
      data: {
        items: formattedItems,
        total: formattedItems.length
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener últimos wallpapers.' });
  }
});

// 6. GET /api/wallpapers/recommendations - Smart suggestions based on activity or favorites
router.get('/recommendations', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const deviceId = getClientDeviceId(req);
    const limit = Math.max(1, Math.min(30, parseInt((req.query.limit as string) || '12', 10)));

    let preferredCategory: string | undefined;

    // Check device's favorite categories
    if (deviceId) {
      const favCategory = db.prepare(`
        SELECT w.categoria, COUNT(*) as c
        FROM wallpaper_favoritos f
        JOIN wallpapers w ON w.cod_wallpaper = f.wallpaper_id
        WHERE f.device_id = ?
        GROUP BY w.categoria
        ORDER BY c DESC
        LIMIT 1
      `).get(deviceId) as { categoria: string } | undefined;

      if (favCategory) {
        preferredCategory = favCategory.categoria;
      }
    }

    let items: any[] = [];
    if (preferredCategory) {
      items = db.prepare(`
        SELECT 
          cod_wallpaper as id,
          nombre,
          descripcion,
          categoria,
          tags,
          url_imagen,
          es_premium,
          orientacion,
          resolucion,
          autor,
          vistas,
          descargas,
          favoritos,
          creado_en,
          avg_profile_id
        FROM wallpapers
        WHERE activo = 1 AND categoria = ?
        ORDER BY RANDOM()
        LIMIT ?
      `).all(preferredCategory, limit);
    }

    // Fill up or fallback with diverse high-rated wallpapers
    if (items.length < limit) {
      const remaining = limit - items.length;
      const existingIds = items.map(i => i.id);
      const placeholders = existingIds.length > 0 ? `AND cod_wallpaper NOT IN (${existingIds.join(',')})` : '';

      const filler = db.prepare(`
        SELECT 
          cod_wallpaper as id,
          nombre,
          descripcion,
          categoria,
          tags,
          url_imagen,
          es_premium,
          orientacion,
          resolucion,
          autor,
          vistas,
          descargas,
          favoritos,
          creado_en,
          avg_profile_id
        FROM wallpapers
        WHERE activo = 1 ${placeholders}
        ORDER BY RANDOM()
        LIMIT ?
      `).all(remaining);

      items = [...items, ...filler];
    }

    const formattedItems = formatWallpaperItems(db, items);

    return res.json({
      codigo: 0,
      mensaje: 'Recomendaciones personalizadas generadas.',
      data: {
        preferredCategory: preferredCategory || 'General',
        items: formattedItems
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al generar recomendaciones.' });
  }
});

// 7. GET /api/wallpapers/:id - Single wallpaper detail and anti-abuse view counting
router.get('/:id(\\d+)', publicApiRateLimiter, (req: Request, res: Response) => {
  const { id } = req.params;
  const ipHash = getClientIpHash(req);
  const deviceId = getClientDeviceId(req);

  try {
    const db = getDb();
    const wallpaper = db.prepare(`
      SELECT 
        cod_wallpaper as id,
        nombre,
        descripcion,
        categoria,
        tags,
        url_imagen,
        es_premium,
        orientacion,
        resolucion,
        autor,
        vistas,
        descargas,
        favoritos,
        creado_en,
        avg_profile_id
      FROM wallpapers
      WHERE cod_wallpaper = ? AND activo = 1
    `).get(id) as any;

    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado o inactivo.' });
    }

    // Rate-limited view increment: only increment if this IP/device hasn't viewed in the last 3 minutes
    const isSimOrForce = deviceId === 'sim-device-001' || deviceId.startsWith('sim-');
    const recentView = !isSimOrForce ? db.prepare(`
      SELECT id FROM wallpaper_vistas
      WHERE wallpaper_id = ? AND (ip_hash = ? OR (device_id != '' AND device_id = ?)) AND fecha > datetime('now', 'localtime', '-3 minutes')
      LIMIT 1
    `).get(id, ipHash, deviceId) : null;

    if (!recentView) {
      db.prepare(`
        INSERT INTO wallpaper_vistas (wallpaper_id, ip_hash, device_id)
        VALUES (?, ?, ?)
      `).run(id, ipHash, deviceId);

      db.prepare('UPDATE wallpapers SET vistas = vistas + 1 WHERE cod_wallpaper = ?').run(id);
      wallpaper.vistas = (wallpaper.vistas || 0) + 1;
    }

    // Check if favorited by this device
    let isFavorited = false;
    if (deviceId) {
      const fav = db.prepare('SELECT id FROM wallpaper_favoritos WHERE wallpaper_id = ? AND device_id = ?').get(id, deviceId);
      isFavorited = Boolean(fav);
    }

    const [formattedWallpaper] = formatWallpaperItems(db, [wallpaper]);

    return res.json({
      codigo: 0,
      mensaje: 'Detalles del wallpaper obtenidos.',
      data: {
        ...formattedWallpaper,
        is_favorite: isFavorited
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar wallpaper.' });
  }
});

// 7b. POST /api/wallpapers/:id/view - Explicit view tracking endpoint for Flutter & Web
router.post(['/:id/view', '/:id/vista'], publicApiRateLimiter, (req: Request, res: Response) => {
  const { id } = req.params;
  const ipHash = getClientIpHash(req);
  const deviceId = getClientDeviceId(req);

  try {
    const db = getDb();
    const wallpaper = db.prepare('SELECT cod_wallpaper, vistas FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }

    const isSimOrForce = deviceId === 'sim-device-001' || deviceId.startsWith('sim-') || req.body?.force === true;
    const recentView = !isSimOrForce ? db.prepare(`
      SELECT id FROM wallpaper_vistas
      WHERE wallpaper_id = ? AND (ip_hash = ? OR (device_id != '' AND device_id = ?)) AND fecha > datetime('now', 'localtime', '-3 minutes')
      LIMIT 1
    `).get(id, ipHash, deviceId) : null;

    if (!recentView) {
      db.prepare(`
        INSERT INTO wallpaper_vistas (wallpaper_id, ip_hash, device_id)
        VALUES (?, ?, ?)
      `).run(id, ipHash, deviceId);

      db.prepare('UPDATE wallpapers SET vistas = vistas + 1 WHERE cod_wallpaper = ?').run(id);
      wallpaper.vistas = (wallpaper.vistas || 0) + 1;
    }

    return res.json({
      codigo: 0,
      mensaje: 'Vista registrada correctamente.',
      data: {
        id: Number(id),
        vistas: wallpaper.vistas
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al registrar vista.' });
  }
});

// 8. GET /api/wallpapers/:id/image - Safe Image Streaming Endpoint
router.get(['/:id(\\d+)/image', '/:id/image'], imageStreamRateLimiter, async (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    const db = getDb();
    const wallpaper = db.prepare(`
      SELECT url_imagen, telegram_file_id, creado_en
      FROM wallpapers
      WHERE cod_wallpaper = ?
    `).get(id) as { url_imagen: string; telegram_file_id: string; creado_en?: string } | undefined;

    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }

    // Smart Caching Headers:
    // When ?t= or ?v= is passed, or when called from admin / no-cache, bypass browser cache
    const isNoCache = Boolean(req.query.v || req.query.t || req.query.fresh || req.headers['authorization'] || req.headers['cache-control']?.includes('no-cache'));
    if (isNoCache) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    } else {
      // 5 minutes max-age with revalidation so new uploads are never stuck for 24h
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    }

    const etag = `W/"wp-${id}-${wallpaper.telegram_file_id ? wallpaper.telegram_file_id.slice(-12) : (wallpaper.creado_en || 'local')}"`;
    res.setHeader('ETag', etag);

    if (req.headers['if-none-match'] === etag && !isNoCache) {
      return res.status(304).end();
    }

    // Option A: If stored in Telegram, fetch and stream securely without ever showing Telegram Bot Token
    if (wallpaper.telegram_file_id && wallpaper.telegram_file_id !== '' && wallpaper.telegram_file_id !== 'N/A_MOCK') {
      const tgResult = await fetchTelegramFileStream(wallpaper.telegram_file_id);
      if (tgResult.success && tgResult.buffer) {
        res.setHeader('Content-Type', tgResult.contentType || 'image/jpeg');
        res.setHeader('Content-Length', tgResult.buffer.length);
        return res.end(tgResult.buffer);
      }
    }

    // Option B: Check local upload storage in ./data/uploads/
    const localExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    for (const ext of localExtensions) {
      const localFilePath = path.join(UPLOADS_DIR, `${id}${ext}`);
      if (fs.existsSync(localFilePath)) {
        const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        res.setHeader('Content-Type', mime);
        return fs.createReadStream(localFilePath).pipe(res);
      }
    }

    // Option C: If it is an external URL (e.g. Unsplash or CDN)
    if (wallpaper.url_imagen && (wallpaper.url_imagen.startsWith('http://') || wallpaper.url_imagen.startsWith('https://'))) {
      // Proxy download or redirect
      try {
        const remoteRes = await fetch(wallpaper.url_imagen);
        if (remoteRes.ok) {
          const contentType = remoteRes.headers.get('content-type') || 'image/jpeg';
          const buffer = Buffer.from(await remoteRes.arrayBuffer());
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Length', buffer.length);
          return res.end(buffer);
        }
      } catch (err) {
        // Fallback to 302 redirect
        return res.redirect(wallpaper.url_imagen);
      }
    }

    return res.status(404).json({ codigo: 1, mensaje: 'Imagen de wallpaper no disponible.' });
  } catch (err: any) {
    console.error('[PublicWallpapers] Error en :id/image:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al servir imagen.' });
  }
});

// 9. POST /api/wallpapers/:id/download - Track Wallpaper Download
router.post('/:id/download', publicApiRateLimiter, (req: Request, res: Response) => {
  const { id } = req.params;
  const ipHash = getClientIpHash(req);
  const deviceId = getClientDeviceId(req);

  try {
    const db = getDb();
    const wallpaper = db.prepare('SELECT cod_wallpaper FROM wallpapers WHERE cod_wallpaper = ? AND activo = 1').get(id);
    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }

    // Register download event
    db.prepare(`
      INSERT INTO wallpaper_descargas (wallpaper_id, ip_hash, device_id)
      VALUES (?, ?, ?)
    `).run(id, ipHash, deviceId);

    // Increment download counter and ensure vistas is kept consistent
    db.prepare('UPDATE wallpapers SET descargas = descargas + 1, vistas = MAX(vistas, descargas + 1) WHERE cod_wallpaper = ?').run(id);

    return res.json({
      codigo: 0,
      mensaje: 'Descarga registrada correctamente.',
      data: {
        id: Number(id),
        download_url: `/api/wallpapers/${id}/image`
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al registrar descarga.' });
  }
});

// 10. POST /api/wallpapers/:id/favorite - Add to Favorites
router.post('/:id/favorite', publicApiRateLimiter, (req: Request, res: Response) => {
  const { id } = req.params;
  const deviceId = getClientDeviceId(req) || 'dev_guest_' + getClientIpHash(req);

  try {
    const db = getDb();
    const wallpaper = db.prepare('SELECT cod_wallpaper FROM wallpapers WHERE cod_wallpaper = ? AND activo = 1').get(id);
    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }

    const inserted = db.prepare(`
      INSERT OR IGNORE INTO wallpaper_favoritos (wallpaper_id, device_id)
      VALUES (?, ?)
    `).run(id, deviceId);

    if (inserted.changes > 0) {
      db.prepare('UPDATE wallpapers SET favoritos = favoritos + 1 WHERE cod_wallpaper = ?').run(id);
    }

    return res.json({
      codigo: 0,
      mensaje: 'Wallpaper añadido a favoritos.',
      data: { id: Number(id), is_favorite: true }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al agregar a favoritos.' });
  }
});

// 11. DELETE /api/wallpapers/:id/favorite - Remove from Favorites
router.delete('/:id/favorite', publicApiRateLimiter, (req: Request, res: Response) => {
  const { id } = req.params;
  const deviceId = getClientDeviceId(req) || 'dev_guest_' + getClientIpHash(req);

  try {
    const db = getDb();
    const deleted = db.prepare(`
      DELETE FROM wallpaper_favoritos
      WHERE wallpaper_id = ? AND device_id = ?
    `).run(id, deviceId);

    if (deleted.changes > 0) {
      db.prepare('UPDATE wallpapers SET favoritos = MAX(0, favoritos - 1) WHERE cod_wallpaper = ?').run(id);
    }

    return res.json({
      codigo: 0,
      mensaje: 'Wallpaper eliminado de favoritos.',
      data: { id: Number(id), is_favorite: false }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al remover de favoritos.' });
  }
});

// 12. GET /api/me/favorites - List client's favorite wallpapers
router.get('/user/favorites', publicApiRateLimiter, (req: Request, res: Response) => {
  const deviceId = getClientDeviceId(req) || 'dev_guest_' + getClientIpHash(req);

  try {
    const db = getDb();
    const items = db.prepare(`
      SELECT 
        w.cod_wallpaper as id,
        w.nombre,
        w.descripcion,
        w.categoria,
        w.tags,
        w.url_imagen,
        w.es_premium,
        w.orientacion,
        w.resolucion,
        w.autor,
        w.vistas,
        w.descargas,
        w.favoritos,
        w.creado_en,
        w.avg_profile_id
      FROM wallpaper_favoritos f
      JOIN wallpapers w ON w.cod_wallpaper = f.wallpaper_id
      WHERE f.device_id = ? AND w.activo = 1
      ORDER BY f.id DESC
    `).all(deviceId);

    const formattedItems = formatWallpaperItems(db, items).map((w: any) => ({
      ...w,
      is_favorite: true
    }));

    return res.json({
      codigo: 0,
      mensaje: 'Favoritos obtenidos con éxito.',
      data: {
        items: formattedItems,
        total: formattedItems.length
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener favoritos.' });
  }
});

// ==============================================================================
// 13. FLUTTER REWARD / GIFT ACCOUNT CLAIM ENDPOINT (DIRECT CREDENTIALS)
// Endpoints:
// - POST /api/wallpapers/:id/obtener-cuenta
// - GET  /api/wallpapers/:id/obtener-cuenta
// - POST /api/wallpapers/obtener-cuenta
// - GET  /api/wallpapers/obtener-cuenta
// Aliases:
// - POST /api/wallpapers/:id/reclamar-premio
// - GET  /api/wallpapers/:id/reclamar-premio
// - POST /api/wallpapers/reclamar-premio
// - POST /api/wallpapers/:id/claim
// - POST /api/wallpapers/claim
// ==============================================================================
async function handleGetAccountCredentials(req: Request, res: Response) {
  try {
    const db = getDb();
    const idParam = req.params.id;
    const wallpaperId = idParam 
      ? parseInt(idParam, 10) 
      : parseInt((req.body.cod_wallpaper || req.body.wallpaper_id || req.body.id || req.query.cod_wallpaper || req.query.id || req.query.wallpaper_id) as string, 10);
    
    const categoriaSolicitada = (req.body.categoria || req.body.servicio || req.query.categoria || req.query.servicio || '') as string;
    const rawCuentaId = req.body.cuenta_id ?? req.query.cuenta_id;
    const cuentaSolicitadaId = rawCuentaId !== undefined && rawCuentaId !== null && rawCuentaId !== ''
      ? parseInt(String(rawCuentaId), 10)
      : NaN;
    const rawCatId = req.body.categoria_cuenta_id ?? req.body.categoria_id ?? req.query.categoria_cuenta_id ?? req.query.categoria_id;
    const categoriaSolicitadaId = rawCatId !== undefined && rawCatId !== null && rawCatId !== ''
      ? parseInt(String(rawCatId), 10)
      : NaN;
    const emailDest = (req.body.email_destinatario || req.body.email || req.body.correo || req.query.email || '') as string;
    const deviceId = getClientDeviceId(req) || 'flutter_' + getClientIpHash(req);

    let wallpaper: any = null;

    // 1. If wallpaperId is provided, fetch and validate the wallpaper
    if (wallpaperId && !isNaN(wallpaperId)) {
      wallpaper = db.prepare(`
        SELECT 
          w.*,
          cr.id as cuenta_directa_id,
          cr.categoria_nombre as cuenta_categoria
        FROM wallpapers w
        LEFT JOIN cuentas_regalo cr ON cr.id = COALESCE(
          w.cuenta_id,
          (
            SELECT cr2.id
            FROM cuentas_regalo cr2
            WHERE (
              cr2.wallpaper_id = w.cod_wallpaper
              OR cr2.id IN (SELECT cw.cuenta_id FROM cuentas_wallpapers cw WHERE cw.wallpaper_id = w.cod_wallpaper)
            )
            AND cr2.activo = 1
            ORDER BY CASE WHEN cr2.estado = 'DISPONIBLE' THEN 0 ELSE 1 END, cr2.id DESC
            LIMIT 1
          )
        )
        WHERE w.cod_wallpaper = ? AND w.activo = 1
      `).get(wallpaperId) as any;

      if (!wallpaper) {
        return res.status(404).json({
          codigo: 1,
          mensaje: 'El wallpaper especificado no existe o está inactivo.'
        });
      }
    }

    // 2. Locate available reward account:
    let account: any = null;

    // Priority A1: Specific account ID linked to this wallpaper (when user chose from multi-account list)
    if (wallpaper && Number.isInteger(cuentaSolicitadaId) && cuentaSolicitadaId > 0) {
      account = db.prepare(`
        SELECT cr.*
        FROM cuentas_regalo cr
        WHERE cr.id = ?
          AND (
            cr.id IN (SELECT cuenta_id FROM cuentas_wallpapers WHERE wallpaper_id = ?)
            OR cr.wallpaper_id = ?
            OR cr.id = ?
          )
          AND cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
        LIMIT 1
      `).get(cuentaSolicitadaId, wallpaper.cod_wallpaper, wallpaper.cod_wallpaper, wallpaper.cuenta_id || 0) as any;
    }

    // Priority A2: Specific service/category linked to this wallpaper (e.g. user picked Netflix vs Disney+)
    if (!account && wallpaper && ((Number.isInteger(categoriaSolicitadaId) && categoriaSolicitadaId > 0) || categoriaSolicitada.trim() !== '')) {
      if (Number.isInteger(categoriaSolicitadaId) && categoriaSolicitadaId > 0) {
        account = db.prepare(`
          SELECT cr.*
          FROM cuentas_regalo cr
          WHERE (
            cr.id IN (SELECT cuenta_id FROM cuentas_wallpapers WHERE wallpaper_id = ?)
            OR cr.wallpaper_id = ?
            OR cr.id = ?
          )
          AND cr.categoria_cuenta_id = ?
          AND cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
          ORDER BY RANDOM()
          LIMIT 1
        `).get(wallpaper.cod_wallpaper, wallpaper.cod_wallpaper, wallpaper.cuenta_id || 0, categoriaSolicitadaId) as any;
      } else {
        account = db.prepare(`
          SELECT cr.*
          FROM cuentas_regalo cr
          WHERE (
            cr.id IN (SELECT cuenta_id FROM cuentas_wallpapers WHERE wallpaper_id = ?)
            OR cr.wallpaper_id = ?
            OR cr.id = ?
          )
          AND (LOWER(cr.categoria_nombre) = LOWER(?) OR LOWER(cr.categoria_nombre) LIKE LOWER(?))
          AND cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
          ORDER BY RANDOM()
          LIMIT 1
        `).get(
          wallpaper.cod_wallpaper,
          wallpaper.cod_wallpaper,
          wallpaper.cuenta_id || 0,
          categoriaSolicitada.trim(),
          `%${categoriaSolicitada.trim()}%`
        ) as any;
      }
    }

    // Priority A3: Any random available account explicitly linked to this wallpaper
    if (!account && wallpaper) {
      account = db.prepare(`
        SELECT cr.*
        FROM cuentas_regalo cr
        WHERE (
          cr.id IN (SELECT cuenta_id FROM cuentas_wallpapers WHERE wallpaper_id = ?)
          OR cr.wallpaper_id = ?
          OR cr.id = ?
        )
        AND cr.activo = 1
        AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
        AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
        ORDER BY RANDOM()
        LIMIT 1
      `).get(wallpaper.cod_wallpaper, wallpaper.cod_wallpaper, wallpaper.cuenta_id || 0) as any;
    }

    // Priority B: Filter by requested category/service (e.g., 'Netflix', 'Spotify', 'Disney+') if provided
    if (!account && categoriaSolicitada && categoriaSolicitada.trim() !== '') {
      account = db.prepare(`
        SELECT cr.*
        FROM cuentas_regalo cr
        WHERE (LOWER(cr.categoria_nombre) = LOWER(?) OR LOWER(cr.categoria_nombre) LIKE LOWER(?))
          AND cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
        ORDER BY RANDOM()
        LIMIT 1
      `).get(categoriaSolicitada.trim(), `%${categoriaSolicitada.trim()}%`) as any;
    }

    // Priority C: Random available general account with no specific wallpaper restrictions
    if (!account) {
      account = db.prepare(`
        SELECT cr.*
        FROM cuentas_regalo cr
        WHERE cr.id NOT IN (SELECT cuenta_id FROM cuentas_wallpapers)
          AND (cr.wallpaper_id IS NULL OR cr.wallpaper_id = 0)
          AND cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
        ORDER BY RANDOM()
        LIMIT 1
      `).get() as any;
    }

    // Priority D: Any random available active account in entire inventory with remaining cupos
    if (!account) {
      account = db.prepare(`
        SELECT cr.*
        FROM cuentas_regalo cr
        WHERE cr.activo = 1
          AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
          AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
        ORDER BY RANDOM()
        LIMIT 1
      `).get() as any;
    }

    // If an account is available, deliver it directly in JSON
    if (account) {
      const currentEntregas = account.total_entregas || 0;
      const newTotal = currentEntregas + 1;
      const limitVal = (account.limite_entregas !== null && account.limite_entregas !== undefined && account.limite_entregas > 0)
        ? account.limite_entregas
        : 1;
      const hasReachedLimit = limitVal > 0 && newTotal >= limitVal;
      const newEstado = hasReachedLimit ? 'AGOTADA' : 'DISPONIBLE';
      const cuposRestantes = Math.max(0, limitVal - newTotal);

      // Update delivery count and state (auto-marks AGOTADA when reaching limit)
      db.prepare(`
        UPDATE cuentas_regalo SET
          total_entregas = ?,
          estado = ?,
          entregada_a_email = ?,
          entregada_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(newTotal, newEstado, emailDest ? emailDest.trim() : 'directo_app_json', account.id);

      // Save in delivery history for monitoring and audit
      db.prepare(`
        INSERT INTO historial_entregas_cuentas (
          cuenta_id, categoria_nombre, correo_cuenta, wallpaper_id,
          wallpaper_nombre, email_destinatario, ip_hash, device_id,
          estado_envio, detalles
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ENTREGADO_APP', 'Credenciales entregadas directamente en respuesta JSON')
      `).run(
        account.id,
        account.categoria_nombre || 'Servicio Premium',
        account.correo,
        wallpaper ? wallpaper.cod_wallpaper : 0,
        wallpaper ? wallpaper.nombre : 'Reclamo directo de cuenta',
        emailDest ? emailDest.trim() : 'app_cliente',
        getClientIpHash(req),
        deviceId
      );

      // Increment wallpaper download counter if linked to a wallpaper
      if (wallpaper) {
        db.prepare('UPDATE wallpapers SET descargas = descargas + 1 WHERE cod_wallpaper = ?').run(wallpaper.cod_wallpaper);
      }

      const formattedAccount = {
        id: account.id,
        servicio: account.categoria_nombre || 'Servicio Premium',
        categoria: account.categoria_nombre || 'Servicio Premium',
        correo: account.correo,
        usuario: account.correo,
        clave: account.password,
        password: account.password,
        pin: account.pin || '',
        nota: account.notas || '',
        notas: account.notas || '',
        limite_entregas: limitVal,
        total_entregas: newTotal,
        cupos_restantes: cuposRestantes,
        agotada: hasReachedLimit
      };

      const remainingSummary = wallpaper
        ? fetchPublicAccountsByWallpaperIds(db, [wallpaper.cod_wallpaper]).get(wallpaper.cod_wallpaper)
        : undefined;

      return res.status(200).json({
        codigo: 0,
        mensaje: '¡Cuenta obtenida con éxito!',
        servicio: formattedAccount.servicio,
        categoria: formattedAccount.categoria,
        correo: formattedAccount.correo,
        usuario: formattedAccount.usuario,
        clave: formattedAccount.clave,
        password: formattedAccount.password,
        pin: formattedAccount.pin,
        nota: formattedAccount.nota,
        notas: formattedAccount.notas,
        limite_entregas: formattedAccount.limite_entregas,
        total_entregas: formattedAccount.total_entregas,
        cupos_restantes: formattedAccount.cupos_restantes,
        agotada: formattedAccount.agotada,
        cuenta: formattedAccount,
        data: {
          entregado: true,
          cuenta: formattedAccount,
          cuentas_restantes_wallpaper: remainingSummary?.cuentas_disponibles_count ?? 0,
          cupos_restantes_wallpaper: remainingSummary?.cupos_totales_disponibles ?? 0,
          wallpaper: wallpaper ? {
            cod_wallpaper: wallpaper.cod_wallpaper,
            nombre: wallpaper.nombre,
            categoria: wallpaper.categoria,
            es_premium: wallpaper.es_premium,
            url_imagen: `/api/wallpapers/${wallpaper.cod_wallpaper}/image`
          } : null,
          entregado_en: new Date().toISOString()
        }
      });
    }

    // Fallback if no accounts currently in stock
    db.prepare(`
      INSERT INTO historial_entregas_cuentas (
        cuenta_id, categoria_nombre, correo_cuenta, wallpaper_id,
        wallpaper_nombre, email_destinatario, ip_hash, device_id,
        estado_envio, detalles
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SIN_STOCK', 'Solicitud de cuenta sin stock disponible')
    `).run(
      0,
      categoriaSolicitada || 'Recompensa General',
      'PENDIENTE_STOCK',
      wallpaper ? wallpaper.cod_wallpaper : 0,
      wallpaper ? wallpaper.nombre : 'Solicitud directa',
      emailDest ? emailDest.trim() : 'app_cliente',
      getClientIpHash(req),
      deviceId
    );

    return res.status(200).json({
      codigo: 1,
      mensaje: 'No hay cuentas de regalo disponibles en este momento. Por favor intenta más tarde.',
      data: {
        entregado: false,
        pendiente_stock: true,
        wallpaper: wallpaper ? {
          cod_wallpaper: wallpaper.cod_wallpaper,
          nombre: wallpaper.nombre,
          categoria: wallpaper.categoria,
          es_premium: wallpaper.es_premium,
          url_imagen: `/api/wallpapers/${wallpaper.cod_wallpaper}/image`
        } : null
      }
    });
  } catch (err: any) {
    console.error('[PublicWallpapers] Error en obtener-cuenta:', err);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error en el servidor al obtener la cuenta: ' + err.message
    });
  }
}

// Dedicated Flutter Endpoints for direct account retrieval:
router.post('/:id/obtener-cuenta', publicApiRateLimiter, handleGetAccountCredentials);
router.get('/:id/obtener-cuenta', publicApiRateLimiter, handleGetAccountCredentials);
router.post('/obtener-cuenta', publicApiRateLimiter, handleGetAccountCredentials);
router.get('/obtener-cuenta', publicApiRateLimiter, handleGetAccountCredentials);

// Backward-compatible aliases:
router.post('/:id/reclamar-premio', publicApiRateLimiter, handleGetAccountCredentials);
router.get('/:id/reclamar-premio', publicApiRateLimiter, handleGetAccountCredentials);
router.post('/reclamar-premio', publicApiRateLimiter, handleGetAccountCredentials);
router.get('/reclamar-premio', publicApiRateLimiter, handleGetAccountCredentials);
router.post('/:id/claim', publicApiRateLimiter, handleGetAccountCredentials);
router.get('/:id/claim', publicApiRateLimiter, handleGetAccountCredentials);
router.post('/claim', publicApiRateLimiter, handleGetAccountCredentials);

// Check reward info before claim
router.get('/:id/premio', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const id = parseInt(req.params.id, 10);
    const wallpaper = db.prepare(`
      SELECT 
        w.cod_wallpaper, w.nombre, w.es_premium, w.tiene_regalo, w.cuenta_id,
        cr.categoria_nombre, cr.estado
      FROM wallpapers w
      LEFT JOIN cuentas_regalo cr ON cr.id = COALESCE(
        w.cuenta_id,
        (
          SELECT cr2.id
          FROM cuentas_regalo cr2
          WHERE (
            cr2.wallpaper_id = w.cod_wallpaper
            OR cr2.id IN (SELECT cw.cuenta_id FROM cuentas_wallpapers cw WHERE cw.wallpaper_id = w.cod_wallpaper)
          )
          AND cr2.activo = 1
          ORDER BY CASE WHEN cr2.estado = 'DISPONIBLE' THEN 0 ELSE 1 END, cr2.id DESC
          LIMIT 1
        )
      )
      WHERE w.cod_wallpaper = ? AND w.activo = 1
    `).get(id) as any;

    if (!wallpaper) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }

    if (wallpaper.es_premium !== 1 && wallpaper.es_premium !== '1') {
      return res.status(200).json({
        codigo: 0,
        mensaje: 'Este fondo es gratuito y no incluye cuenta de regalo.',
        data: {
          wallpaper_id: wallpaper.cod_wallpaper,
          wallpaper_nombre: wallpaper.nombre,
          es_premium: false,
          tiene_regalo: false,
          stock_disponible: false
        }
      });
    }

    const availableCount = (db.prepare(`
      SELECT COUNT(*) as count
      FROM cuentas_regalo cr
      WHERE cr.activo = 1
        AND (cr.estado = 'DISPONIBLE' OR cr.estado IS NULL)
        AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
    `).get() as any)?.count || 0;

    const wallAccountsInfo = fetchPublicAccountsByWallpaperIds(db, [wallpaper.cod_wallpaper]).get(wallpaper.cod_wallpaper);

    return res.json({
      codigo: 0,
      mensaje: 'Información de premio obtenida.',
      data: {
        wallpaper_id: wallpaper.cod_wallpaper,
        wallpaper_nombre: wallpaper.nombre,
        es_premium: wallpaper.es_premium === 1,
        tiene_regalo: true,
        servicio_sugerido:
          wallAccountsInfo?.servicio ||
          wallpaper.categoria_nombre ||
          'Cuenta Premium (Streaming / Gaming)',
        stock_disponible: (wallAccountsInfo?.cuentas_disponibles_count ?? 0) > 0 || availableCount > 0,
        total_cuentas_asociadas: wallAccountsInfo?.total_cuentas_asociadas ?? 0,
        cuentas_disponibles_count: wallAccountsInfo?.cuentas_disponibles_count ?? 0,
        cupos_totales_disponibles: wallAccountsInfo?.cupos_totales_disponibles ?? 0,
        tiene_multiples_cuentas: wallAccountsInfo?.tiene_multiples_cuentas ?? false,
        cuentas_asociadas: wallAccountsInfo?.cuentas_asociadas ?? []
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar premio.' });
  }
});

router.get('/:id/reward-info', publicApiRateLimiter, (req: Request, res: Response) => {
  // English alias for Flutter
  return (router as any).handle(Object.assign(req, { url: `/${req.params.id}/premio` }), res);
});

// ==============================================================================
// 14. OPERADORES MÓVILES (Catálogo público para selección en Flutter)
// ==============================================================================
router.get('/operadores', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT id, nombre, color, icono, orden, pais, pais_codigo, bandera
      FROM operadores_moviles
      WHERE activo = 1
      ORDER BY 
        CASE 
          WHEN pais = 'Colombia' THEN 1
          WHEN pais = 'México' THEN 2
          ELSE 10 
        END ASC,
        orden ASC, 
        nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Operadores móviles obtenidos.',
      data: rows
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar operadores móviles.' });
  }
});

// ==============================================================================
// 15. FLUTTER REWARD / DARK TUNNEL (.DARK) CONFIG CLAIM ENDPOINT
// Endpoints:
// - POST /api/wallpapers/:id/obtener-archivo
// - GET  /api/wallpapers/:id/obtener-archivo
// - POST /api/wallpapers/obtener-archivo
// - GET  /api/wallpapers/obtener-archivo
// Aliases:
// - POST /api/wallpapers/:id/archivo-dark
// - GET  /api/wallpapers/:id/archivo-dark
// - POST /api/wallpapers/:id/claim-dark
// ==============================================================================
async function handleGetDarkFile(req: Request, res: Response) {
  const deviceId = getClientDeviceId(req) || 'flutter_' + getClientIpHash(req);
  const ipHash = getClientIpHash(req);
  const nowMs = Date.now();

  try {
    const db = getDb();
    const idParam = req.params.id;
    const wallpaperId = idParam
      ? parseInt(idParam, 10)
      : parseInt((req.body.cod_wallpaper || req.body.wallpaper_id || req.body.id || req.query.cod_wallpaper || req.query.id || req.query.wallpaper_id) as string, 10);

    const operadorReq = (req.body.operador || req.body.operador_id || req.query.operador || req.query.operador_id || '') as string;
    const operadorNum = Number(operadorReq);
    const hasOperadorNum = !isNaN(operadorNum) && operadorNum > 0;

    let wallpaper: any = null;
    if (wallpaperId && !isNaN(wallpaperId)) {
      wallpaper = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ? AND activo = 1').get(wallpaperId) as any;

      if (!wallpaper) {
        return res.status(404).json({
          codigo: 1,
          mensaje: 'El wallpaper especificado no existe o está inactivo.'
        });
      }
    }

    // Ubicar plantilla activa de tipo .avg
    let plantilla: PlantillaAvgRow | null = null;

    if (wallpaper) {
      if (hasOperadorNum) {
        plantilla = db.prepare(
          'SELECT p.*, pw.horas_duracion FROM plantillas_avg p JOIN plantillas_wallpapers pw ON pw.plantilla_id = p.id WHERE pw.wallpaper_id = ? AND p.operador_id = ? AND p.activo = 1 LIMIT 1'
        ).get(wallpaper.cod_wallpaper, operadorNum) as PlantillaAvgRow;
      } else if (operadorReq && String(operadorReq).trim()) {
        const opTerm = '%' + String(operadorReq).trim() + '%';
        plantilla = db.prepare(
          'SELECT p.*, pw.horas_duracion FROM plantillas_avg p JOIN plantillas_wallpapers pw ON pw.plantilla_id = p.id WHERE pw.wallpaper_id = ? AND (p.operador_nombre LIKE ? OR p.flag LIKE ?) AND p.activo = 1 LIMIT 1'
        ).get(wallpaper.cod_wallpaper, opTerm, opTerm) as PlantillaAvgRow;
      }

      if (!plantilla) {
        plantilla = db.prepare(
          'SELECT p.*, pw.horas_duracion FROM plantillas_avg p JOIN plantillas_wallpapers pw ON pw.plantilla_id = p.id WHERE pw.wallpaper_id = ? AND p.activo = 1 LIMIT 1'
        ).get(wallpaper.cod_wallpaper) as PlantillaAvgRow;
      }
    }

    if (!plantilla && (hasOperadorNum || (operadorReq && String(operadorReq).trim()))) {
      if (hasOperadorNum) {
        plantilla = db.prepare('SELECT * FROM plantillas_avg WHERE operador_id = ? AND activo = 1 LIMIT 1').get(operadorNum) as PlantillaAvgRow;
      } else {
        const opTerm = '%' + String(operadorReq).trim() + '%';
        plantilla = db.prepare('SELECT * FROM plantillas_avg WHERE (operador_nombre LIKE ? OR flag LIKE ?) AND activo = 1 LIMIT 1').get(opTerm, opTerm) as PlantillaAvgRow;
      }
    }

    if (!plantilla) {
      plantilla = db.prepare('SELECT * FROM plantillas_avg WHERE activo = 1 ORDER BY total_entregas ASC, id DESC LIMIT 1').get() as PlantillaAvgRow;
    }

    if (!plantilla) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'No hay configuraciones de túnel disponibles en este momento. Por favor intenta más tarde.',
        data: {
          entregado: false,
          pendiente_stock: true,
          wallpaper: wallpaper ? {
            cod_wallpaper: wallpaper.cod_wallpaper,
            nombre: wallpaper.nombre
          } : null
        }
      });
    }

    const cuentaExistente = db.prepare(
      'SELECT * FROM cuentas_dispositivo WHERE device_uuid = ? AND plantilla_id = ? AND estado = \'activa\' AND expira_en > ? LIMIT 1'
    ).get(deviceId, plantilla.id, nowMs) as any;

    let usuarioFinal = '';
    let claveFinal = '';
    let expiraEnFinal = 0;
    let esReentrega = false;

    if (cuentaExistente) {
      usuarioFinal = cuentaExistente.usuario;
      claveFinal = cuentaExistente.clave;
      expiraEnFinal = cuentaExistente.expira_en;
      esReentrega = true;

      db.prepare(
        'UPDATE cuentas_dispositivo SET veces_entregada = veces_entregada + 1, ultimo_entregado_en = datetime(\'now\', \'localtime\') WHERE id = ?'
      ).run(cuentaExistente.id);
    } else {
      usuarioFinal = deviceId;
      claveFinal = crypto.randomBytes(8).toString('hex');
      expiraEnFinal = nowMs + 24 * 60 * 60 * 1000;

      const prov = await provisionarCuenta(
        {
          device_uuid: deviceId,
          usuario: usuarioFinal,
          clave: claveFinal,
          expira_en: expiraEnFinal
        },
        plantilla
      );

      db.prepare(
        'INSERT INTO cuentas_dispositivo (device_uuid, plantilla_id, usuario, clave, expira_en, estado, provisionada_en, meta_json) VALUES (?, ?, ?, ?, ?, ?, datetime(\'now\', \'localtime\'), ?)'
      ).run(
        deviceId,
        plantilla.id,
        usuarioFinal,
        claveFinal,
        expiraEnFinal,
        prov.estado,
        JSON.stringify(prov.meta || {})
      );

      db.prepare('UPDATE plantillas_avg SET total_entregas = total_entregas + 1 WHERE id = ?').run(plantilla.id);
    }

    db.prepare(
      'INSERT INTO historial_entregas_avg (plantilla_id, plantilla_nombre, protocolo, operador_nombre, device_uuid, usuario, expira_en, es_reentrega, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      plantilla.id,
      plantilla.nombre,
      plantilla.protocolo,
      plantilla.operador_nombre || '',
      deviceId,
      usuarioFinal,
      expiraEnFinal,
      esReentrega ? 1 : 0,
      ipHash
    );

    if (wallpaper) {
      db.prepare('UPDATE wallpapers SET descargas = descargas + 1 WHERE cod_wallpaper = ?').run(wallpaper.cod_wallpaper);
    }

    const generated = generateAvgXmlForDevice(
      plantilla,
      usuarioFinal,
      claveFinal,
      expiraEnFinal,
      deviceId
    );

    if (req.query.download === '1' || req.query.download === 'true') {
      res.setHeader('Content-Type', 'application/octet-stream; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="' + generated.nombreArchivo + '"');
      return res.send(generated.contenido);
    }

    return res.status(200).json({
      codigo: 0,
      mensaje: '¡Archivo .avg generado con éxito!',
      archivo: generated.contenido,
      contenido: generated.contenido,
      filename: generated.nombreArchivo,
      horas_duracion: 24,
      expira_en: expiraEnFinal,
      operador: plantilla.operador_nombre || 'Sin Operador / Global',
      configuracion_nombre: plantilla.nombre,
      data: {
        entregado: true,
        nombre_archivo: generated.nombreArchivo,
        archivo_avg: generated.contenido,
        contenido: generated.contenido,
        contenido_base64: generated.contenidoBase64,
        protocolo: generated.protocolo,
        operador: generated.operador,
        horas_duracion: 24,
        expira_en: expiraEnFinal,
        expira_en_iso: generated.expiraEnIso,
        configuracion_nombre: plantilla.nombre,
        wallpaper: wallpaper ? {
          cod_wallpaper: wallpaper.cod_wallpaper,
          nombre: wallpaper.nombre,
          categoria: wallpaper.categoria,
          es_premium: wallpaper.es_premium,
          url_imagen: '/api/wallpapers/' + wallpaper.cod_wallpaper + '/image'
        } : null,
        entregado_en: new Date().toISOString()
      }
    });

  } catch (err: any) {
    console.error('[PublicWallpapers] Error en obtener-archivo:', err);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error en el servidor al generar el archivo: ' + err.message
    });
  }
}

// Dedicated Flutter Endpoints for direct .dark file generation:
router.post('/:id/obtener-archivo', publicApiRateLimiter, handleGetDarkFile);
router.get('/:id/obtener-archivo', publicApiRateLimiter, handleGetDarkFile);
router.post('/obtener-archivo', publicApiRateLimiter, handleGetDarkFile);
router.get('/obtener-archivo', publicApiRateLimiter, handleGetDarkFile);

// Backward-compatible & convenient aliases:
router.post('/:id/archivo-dark', publicApiRateLimiter, handleGetDarkFile);
router.get('/:id/archivo-dark', publicApiRateLimiter, handleGetDarkFile);
router.post('/:id/claim-dark', publicApiRateLimiter, handleGetDarkFile);
router.get('/:id/claim-dark', publicApiRateLimiter, handleGetDarkFile);
router.post('/reclamar-archivo', publicApiRateLimiter, handleGetDarkFile);
router.get('/reclamar-archivo', publicApiRateLimiter, handleGetDarkFile);

export default router;
