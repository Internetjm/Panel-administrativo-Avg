import { Router, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';

const router = Router();

// GET /api/admin/statistics - Dashboard main stats
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const isSuperAdmin = req.admin?.rol === 'SUPERADMIN';
    const currentUser = req.admin?.usuario || '';

    // 1. General Wallpapers Count (Global for Superadmin, strictly scoped for other roles)
    let wallSummary: any;
    if (isSuperAdmin) {
      wallSummary = db.prepare(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN es_premium = 0 THEN 1 ELSE 0 END) as free,
          SUM(CASE WHEN es_premium = 1 THEN 1 ELSE 0 END) as premium,
          SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN telegram_file_id IS NOT NULL AND telegram_file_id != '' THEN 1 ELSE 0 END) as stored_in_telegram,
          COALESCE(SUM(vistas), 0) as total_vistas,
          COALESCE(SUM(descargas), 0) as total_descargas,
          COALESCE(SUM(favoritos), 0) as total_favoritos
        FROM wallpapers
      `).get();
    } else {
      wallSummary = db.prepare(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN es_premium = 0 THEN 1 ELSE 0 END) as free,
          SUM(CASE WHEN es_premium = 1 THEN 1 ELSE 0 END) as premium,
          SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN telegram_file_id IS NOT NULL AND telegram_file_id != '' THEN 1 ELSE 0 END) as stored_in_telegram,
          COALESCE(SUM(vistas), 0) as total_vistas,
          COALESCE(SUM(descargas), 0) as total_descargas,
          COALESCE(SUM(favoritos), 0) as total_favoritos
        FROM wallpapers
        WHERE creado_por = ?
      `).get(currentUser);
    }

    // 2. Categories breakdown (Taxonomy covers all wallpapers uploaded in the system)
    const categoriesStats = db.prepare(`
      SELECT 
        c.nombre,
        c.icono,
        COUNT(w.cod_wallpaper) as count,
        COALESCE(SUM(w.vistas), 0) as total_vistas,
        COALESCE(SUM(w.descargas), 0) as total_descargas
      FROM categorias c
      LEFT JOIN wallpapers w ON (w.categoria = c.nombre OR LOWER(TRIM(w.categoria)) = LOWER(TRIM(c.nombre)))
      GROUP BY c.cod_categoria
      ORDER BY count DESC
      LIMIT 8
    `).all();

    // 3. Recent Wallpapers
    let recentWallpapers: any[];
    if (isSuperAdmin) {
      recentWallpapers = db.prepare(`
        SELECT 
          w.cod_wallpaper, w.nombre, w.categoria, w.url_imagen, w.es_premium, w.creado_en, 
          w.vistas, w.descargas, w.creado_por, w.autor,
          u.nombre as creador_nombre, u.rol as creador_rol
        FROM wallpapers w
        LEFT JOIN usuarios_admin u ON (u.usuario = w.creado_por OR u.id = w.usuario_id)
        ORDER BY w.cod_wallpaper DESC
        LIMIT 6
      `).all();
    } else {
      recentWallpapers = db.prepare(`
        SELECT 
          w.cod_wallpaper, w.nombre, w.categoria, w.url_imagen, w.es_premium, w.creado_en, 
          w.vistas, w.descargas, w.creado_por, w.autor,
          u.nombre as creador_nombre, u.rol as creador_rol
        FROM wallpapers w
        LEFT JOIN usuarios_admin u ON (u.usuario = w.creado_por OR u.id = w.usuario_id)
        WHERE w.creado_por = ?
        ORDER BY w.cod_wallpaper DESC
        LIMIT 6
      `).all(currentUser);
    }

    // 4. Audit activities (Strict privacy: Non-superadmin only sees their own actions)
    let recentAudit: any[];
    if (isSuperAdmin) {
      recentAudit = db.prepare(`
        SELECT accion, usuario, ip, detalles, creado_en
        FROM auditoria
        ORDER BY id DESC
        LIMIT 8
      `).all();
    } else {
      recentAudit = db.prepare(`
        SELECT accion, usuario, ip, detalles, creado_en
        FROM auditoria
        WHERE usuario = ?
        ORDER BY id DESC
        LIMIT 8
      `).all(currentUser);
    }

    // 5. Per-User Upload Statistics (Day, Week, Month, Total)
    let userUploadStats: any[];
    if (isSuperAdmin) {
      // Superadmin sees the breakdown for all registered administrators
      userUploadStats = db.prepare(`
        SELECT 
          u.id,
          u.usuario,
          u.nombre,
          u.email,
          u.rol,
          u.activo,
          u.ultimo_login,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN')) 
              AND date(w.creado_en) = date('now', 'localtime')
          ) as subidos_hoy,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN')) 
              AND w.creado_en >= datetime('now', '-7 days', 'localtime')
          ) as subidos_semana,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN')) 
              AND strftime('%Y-%m', w.creado_en) = strftime('%Y-%m', 'now', 'localtime')
          ) as subidos_mes,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN'))
          ) as total_subidos,
          (
            SELECT COALESCE(SUM(w.vistas), 0) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN'))
          ) as total_vistas,
          (
            SELECT COALESCE(SUM(w.descargas), 0) 
            FROM wallpapers w 
            WHERE (w.creado_por = u.usuario OR (w.creado_por = 'admin' AND u.rol = 'SUPERADMIN'))
          ) as total_descargas
        FROM usuarios_admin u
        ORDER BY total_subidos DESC, u.id ASC
      `).all();
    } else {
      // Editor / Moderador only sees their own individual upload counts
      userUploadStats = db.prepare(`
        SELECT 
          u.id,
          u.usuario,
          u.nombre,
          u.email,
          u.rol,
          u.activo,
          u.ultimo_login,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario 
              AND date(w.creado_en) = date('now', 'localtime')
          ) as subidos_hoy,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario 
              AND w.creado_en >= datetime('now', '-7 days', 'localtime')
          ) as subidos_semana,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario 
              AND strftime('%Y-%m', w.creado_en) = strftime('%Y-%m', 'now', 'localtime')
          ) as subidos_mes,
          (
            SELECT COUNT(*) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario
          ) as total_subidos,
          (
            SELECT COALESCE(SUM(w.vistas), 0) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario
          ) as total_vistas,
          (
            SELECT COALESCE(SUM(w.descargas), 0) 
            FROM wallpapers w 
            WHERE w.creado_por = u.usuario
          ) as total_descargas
        FROM usuarios_admin u
        WHERE u.usuario = ?
      `).all(currentUser);
    }

    return res.json({
      codigo: 0,
      mensaje: isSuperAdmin 
        ? 'Estadísticas globales del sistema obtenidas.' 
        : `Estadísticas personales obtenidas para @${currentUser}.`,
      data: {
        isPersonalView: !isSuperAdmin,
        currentUser: currentUser,
        userRole: req.admin?.rol,
        totales: {
          wallpapers: wallSummary?.total || 0,
          gratuitos: wallSummary?.free || 0,
          premium: wallSummary?.premium || 0,
          activos: wallSummary?.active || 0,
          almacenados_telegram: wallSummary?.stored_in_telegram || 0,
          vistas: wallSummary?.total_vistas || 0,
          descargas: wallSummary?.total_descargas || 0,
          favoritos: wallSummary?.total_favoritos || 0
        },
        categorias_populares: categoriesStats,
        wallpapers_recientes: recentWallpapers,
        auditoria_reciente: recentAudit,
        usuarios_estadisticas: userUploadStats
      }
    });
  } catch (err: any) {
    console.error('[AdminStats] Error en GET /:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener estadísticas.' });
  }
});

// GET /api/admin/statistics/wallpapers - Top lists
router.get('/wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const isSuperAdmin = req.admin?.rol === 'SUPERADMIN';
    const currentUser = req.admin?.usuario || '';
    const limit = Math.max(1, Math.min(50, parseInt((req.query.limit as string) || '10', 10)));

    const whereClause = isSuperAdmin ? '' : 'WHERE creado_por = ?';
    const params = isSuperAdmin ? [limit] : [currentUser, limit];

    const topVistas = db.prepare(`
      SELECT cod_wallpaper, nombre, categoria, url_imagen, vistas, descargas, favoritos, creado_por
      FROM wallpapers
      ${whereClause}
      ORDER BY vistas DESC
      LIMIT ?
    `).all(...params);

    const topDescargas = db.prepare(`
      SELECT cod_wallpaper, nombre, categoria, url_imagen, vistas, descargas, favoritos, creado_por
      FROM wallpapers
      ${whereClause}
      ORDER BY descargas DESC
      LIMIT ?
    `).all(...params);

    const topFavoritos = db.prepare(`
      SELECT cod_wallpaper, nombre, categoria, url_imagen, vistas, descargas, favoritos, creado_por
      FROM wallpapers
      ${whereClause}
      ORDER BY favoritos DESC
      LIMIT ?
    `).all(...params);

    return res.json({
      codigo: 0,
      mensaje: 'Top rankings de wallpapers obtenidos.',
      data: {
        isPersonalView: !isSuperAdmin,
        top_vistas: topVistas,
        top_descargas: topDescargas,
        top_favoritos: topFavoritos
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener ranking de wallpapers.' });
  }
});

// GET /api/admin/statistics/categories - Detailed category breakdown
router.get('/categories', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const isSuperAdmin = req.admin?.rol === 'SUPERADMIN';
    const currentUser = req.admin?.usuario || '';

    const breakdown = db.prepare(`
      SELECT 
        c.cod_categoria,
        c.nombre,
        c.icono,
        c.chat_id,
        c.message_thread_id,
        COUNT(w.cod_wallpaper) as total_wallpapers,
        COALESCE(SUM(CASE WHEN w.es_premium = 0 THEN 1 ELSE 0 END), 0) as free_count,
        COALESCE(SUM(CASE WHEN w.es_premium = 1 THEN 1 ELSE 0 END), 0) as premium_count,
        COALESCE(SUM(w.vistas), 0) as total_vistas,
        COALESCE(SUM(w.descargas), 0) as total_descargas,
        COALESCE(SUM(w.favoritos), 0) as total_favoritos
      FROM categorias c
      LEFT JOIN wallpapers w ON (w.categoria = c.nombre OR LOWER(TRIM(w.categoria)) = LOWER(TRIM(c.nombre)))
      GROUP BY c.cod_categoria
      ORDER BY total_wallpapers DESC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Estadísticas por categoría obtenidas.',
      data: breakdown
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener estadísticas de categorías.' });
  }
});

export default router;
