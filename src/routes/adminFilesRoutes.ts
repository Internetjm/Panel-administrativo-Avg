import { Router, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  encryptDark,
  decryptDark,
  pingDarkTunnel,
  getDarkTunnelConfig,
  getByPath,
  setByPath,
  DEFAULT_V2RAY_VMESS_TEMPLATE
} from '../services/darkTunnelService';
import { CampoEditable, ConfiguracionWallpaperAsoc } from '../types/dto';

const router = Router();

// ==============================================================================
// 1. STATS & HEALTH CHECK
// ==============================================================================

router.get('/stats', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();

    const totalConfigs = (db.prepare('SELECT COUNT(*) as count FROM configuraciones_dark').get() as any)?.count || 0;
    const activeConfigs = (db.prepare('SELECT COUNT(*) as count FROM configuraciones_dark WHERE activo = 1').get() as any)?.count || 0;
    const totalDeliveries = (db.prepare('SELECT COUNT(*) as count FROM historial_entregas_dark WHERE estado = "ENTREGADO"').get() as any)?.count || 0;

    const deliveriesLast24h = (db.prepare(`
      SELECT COUNT(*) as count 
      FROM historial_entregas_dark 
      WHERE estado = 'ENTREGADO' 
        AND creado_en >= datetime('now', '-24 hours', 'localtime')
    `).get() as any)?.count || 0;

    const totalOperators = (db.prepare('SELECT COUNT(*) as count FROM operadores_moviles WHERE activo = 1').get() as any)?.count || 0;
    const totalTypes = (db.prepare('SELECT COUNT(*) as count FROM tipos_configuracion WHERE activo = 1').get() as any)?.count || 0;

    // Active configs grouped by operator
    const byOperator = db.prepare(`
      SELECT 
        COALESCE(om.nombre, 'Sin Operador / Global') as operador,
        COALESCE(om.color, '#6366f1') as color,
        COUNT(cd.id) as total_activas
      FROM configuraciones_dark cd
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      WHERE cd.activo = 1
      GROUP BY cd.operador_id
      ORDER BY total_activas DESC
    `).all() as any[];

    // Top delivery wallpapers
    const topWallpapers = db.prepare(`
      SELECT 
        wallpaper_id,
        wallpaper_nombre,
        COUNT(id) as total_entregas
      FROM historial_entregas_dark
      WHERE estado = 'ENTREGADO'
      GROUP BY wallpaper_id
      ORDER BY total_entregas DESC
      LIMIT 5
    `).all() as any[];

    return res.json({
      codigo: 0,
      mensaje: 'Estadísticas de archivos .dark obtenidas.',
      data: {
        totalConfigs,
        activeConfigs,
        totalDeliveries,
        deliveriesLast24h,
        totalOperators,
        totalTypes,
        byOperator,
        topWallpapers
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener estadísticas: ' + err.message });
  }
});

router.get('/health', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const health = await pingDarkTunnel();
    return res.json({
      codigo: 0,
      mensaje: health.ok ? 'Servicio Dark Tunnel disponible.' : 'Servicio Dark Tunnel no disponible.',
      data: health
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al verificar servicio: ' + err.message });
  }
});

router.get('/settings', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const config = getDarkTunnelConfig();
    const health = await pingDarkTunnel();
    return res.json({
      codigo: 0,
      mensaje: 'Ajustes de Dark Tunnel obtenidos.',
      data: {
        apiUrl: config.apiUrl,
        apiKey: config.apiKey,
        health
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar ajustes: ' + err.message });
  }
});

router.put('/settings', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { apiUrl, apiKey } = req.body;
    const db = getDb();

    if (apiUrl !== undefined && typeof apiUrl === 'string') {
      const cleanUrl = apiUrl.trim().replace(/\/+$/, '');
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('darktunnel_api_url', ?, 'URL de la API externa en Python para cifrado/descifrado de archivos .dark')
        ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = CURRENT_TIMESTAMP
      `).run(cleanUrl);
    }

    if (apiKey !== undefined && typeof apiKey === 'string') {
      const cleanKey = apiKey.trim();
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('darktunnel_api_key', ?, 'API Key opcional para autenticación con el servicio Dark Tunnel')
        ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = CURRENT_TIMESTAMP
      `).run(cleanKey);
    }

    const updatedConfig = getDarkTunnelConfig();
    const health = await pingDarkTunnel();

    try {
      db.prepare(`
        INSERT INTO auditoria (accion, usuario, ip, detalles)
        VALUES ('ACTUALIZAR_CONFIG_DARKTUNNEL', ?, ?, ?)
      `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Ajustes Dark Tunnel actualizados: ${updatedConfig.apiUrl}`);
    } catch (_) {}

    return res.json({
      codigo: 0,
      mensaje: 'Ajustes de Dark Tunnel guardados exitosamente.',
      data: {
        apiUrl: updatedConfig.apiUrl,
        apiKey: updatedConfig.apiKey,
        health
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar ajustes: ' + err.message });
  }
});

// Helper endpoint: Get premium wallpapers for modal multi-select
router.get('/premium-wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        cod_wallpaper as id,
        nombre,
        categoria,
        url_imagen,
        es_premium,
        activo
      FROM wallpapers
      WHERE es_premium = 1 AND activo = 1
      ORDER BY nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Wallpapers premium obtenidos.',
      data: rows
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener wallpapers: ' + err.message });
  }
});

// ==============================================================================
// 2. CRUD OPERADORES MÓVILES
// ==============================================================================

router.get('/operators', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        om.*,
        (SELECT COUNT(*) FROM configuraciones_dark cd WHERE cd.operador_id = om.id) as total_configs
      FROM operadores_moviles om
      ORDER BY 
        CASE 
          WHEN om.pais = 'Colombia' THEN 1
          WHEN om.pais = 'México' THEN 2
          WHEN om.pais = 'Argentina' THEN 3
          WHEN om.pais = 'Chile' THEN 4
          WHEN om.pais = 'Perú' THEN 5
          WHEN om.pais = 'Ecuador' THEN 6
          WHEN om.pais = 'Estados Unidos' THEN 7
          WHEN om.pais = 'Global' THEN 99
          ELSE 10 
        END ASC,
        om.orden ASC, 
        om.nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Operadores móviles obtenidos.',
      data: rows
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar operadores: ' + err.message });
  }
});

router.post('/operators', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { nombre, color, icono, activo, orden, pais, pais_codigo, bandera } = req.body;
    if (!nombre || String(nombre).trim() === '') {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre del operador es requerido.' });
    }

    const cleanNombre = String(nombre).trim();
    const cleanColor = color ? String(color).trim() : '#6366f1';
    const cleanIcono = icono ? String(icono).trim() : 'Radio';
    const cleanPais = pais ? String(pais).trim() : 'Colombia';
    const cleanPaisCodigo = pais_codigo ? String(pais_codigo).trim().toUpperCase() : 'CO';
    const cleanBandera = bandera ? String(bandera).trim() : '🇨🇴';
    const activeVal = activo === undefined || activo === null || activo === true || activo === 1 ? 1 : 0;
    const ordenVal = Number(orden) || 0;

    const db = getDb();
    const existing = db.prepare('SELECT id FROM operadores_moviles WHERE UPPER(nombre) = UPPER(?)').get(cleanNombre);
    if (existing) {
      return res.status(400).json({ codigo: 1, mensaje: `Ya existe un operador con el nombre "${cleanNombre}".` });
    }

    const stmt = db.prepare(`
      INSERT INTO operadores_moviles (nombre, color, icono, pais, pais_codigo, bandera, activo, orden)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(cleanNombre, cleanColor, cleanIcono, cleanPais, cleanPaisCodigo, cleanBandera, activeVal, ordenVal);

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('CREAR_OPERADOR_MOVIL', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Creado operador: ${cleanNombre} (${cleanPais} ${cleanBandera})`);

    const created = db.prepare('SELECT * FROM operadores_moviles WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      codigo: 0,
      mensaje: 'Operador móvil creado exitosamente.',
      data: created
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al crear operador: ' + err.message });
  }
});

router.put('/operators/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, color, icono, activo, orden, pais, pais_codigo, bandera } = req.body;

    const db = getDb();
    const existing = db.prepare('SELECT * FROM operadores_moviles WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Operador no encontrado.' });
    }

    const cleanNombre = nombre !== undefined ? String(nombre).trim() : existing.nombre;
    if (!cleanNombre) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre no puede estar vacío.' });
    }

    const duplicate = db.prepare('SELECT id FROM operadores_moviles WHERE UPPER(nombre) = UPPER(?) AND id != ?').get(cleanNombre, id);
    if (duplicate) {
      return res.status(400).json({ codigo: 1, mensaje: `Ya existe otro operador llamado "${cleanNombre}".` });
    }

    const cleanColor = color !== undefined ? String(color).trim() : existing.color;
    const cleanIcono = icono !== undefined ? String(icono).trim() : existing.icono;
    const cleanPais = pais !== undefined ? String(pais).trim() : (existing.pais || 'Colombia');
    const cleanPaisCodigo = pais_codigo !== undefined ? String(pais_codigo).trim().toUpperCase() : (existing.pais_codigo || 'CO');
    const cleanBandera = bandera !== undefined ? String(bandera).trim() : (existing.bandera || '🇨🇴');
    const activeVal = activo !== undefined ? (activo ? 1 : 0) : existing.activo;
    const ordenVal = orden !== undefined ? Number(orden) : existing.orden;

    db.prepare(`
      UPDATE operadores_moviles
      SET nombre = ?, color = ?, icono = ?, pais = ?, pais_codigo = ?, bandera = ?, activo = ?, orden = ?
      WHERE id = ?
    `).run(cleanNombre, cleanColor, cleanIcono, cleanPais, cleanPaisCodigo, cleanBandera, activeVal, ordenVal, id);

    const updated = db.prepare('SELECT * FROM operadores_moviles WHERE id = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: 'Operador actualizado exitosamente.',
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar operador: ' + err.message });
  }
});

router.delete('/operators/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM operadores_moviles WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Operador no encontrado.' });
    }

    // Check if operator is used by any configuration
    const linkedCount = (db.prepare('SELECT COUNT(*) as count FROM configuraciones_dark WHERE operador_id = ?').get(id) as any)?.count || 0;
    if (linkedCount > 0) {
      return res.status(409).json({
        codigo: 1,
        mensaje: `No se puede eliminar el operador "${existing.nombre}" porque tiene ${linkedCount} configuración(es) asociada(s). Reasigna o elimina esas configuraciones primero.`
      });
    }

    db.prepare('DELETE FROM operadores_moviles WHERE id = ?').run(id);

    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_OPERADOR_MOVIL', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Eliminado operador: ${existing.nombre}`);

    return res.json({
      codigo: 0,
      mensaje: `Operador "${existing.nombre}" eliminado exitosamente.`
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar operador: ' + err.message });
  }
});

// ==============================================================================
// 3. CRUD TIPOS DE CONFIGURACIÓN
// ==============================================================================

router.get('/types', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        tc.*,
        (SELECT COUNT(*) FROM configuraciones_dark cd WHERE cd.tipo_id = tc.id) as total_configs
      FROM tipos_configuracion tc
      ORDER BY tc.nombre ASC
    `).all() as any[];

    const formatted = rows.map(r => {
      let campos: CampoEditable[] = [];
      try {
        campos = typeof r.campos_editables === 'string' ? JSON.parse(r.campos_editables) : r.campos_editables;
      } catch (_) {}
      return {
        ...r,
        campos_editables: campos
      };
    });

    return res.json({
      codigo: 0,
      mensaje: 'Tipos de configuración obtenidos.',
      data: formatted
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar tipos: ' + err.message });
  }
});

router.post('/types', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { codigo, nombre, descripcion, campos_editables, activo } = req.body;

    if (!codigo || !String(codigo).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El código del tipo es requerido (ej. V2RAY_VMESS).' });
    }
    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre del tipo es requerido.' });
    }

    const cleanCodigo = String(codigo).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const cleanNombre = String(nombre).trim();
    const cleanDesc = descripcion ? String(descripcion).trim() : '';
    const activeVal = activo === undefined || activo === null || activo === true || activo === 1 ? 1 : 0;

    // Validate campos_editables
    let parsedCampos: CampoEditable[] = [];
    if (typeof campos_editables === 'string') {
      try {
        parsedCampos = JSON.parse(campos_editables);
      } catch (_) {
        return res.status(400).json({ codigo: 1, mensaje: 'El campo "campos_editables" debe ser un JSON válido.' });
      }
    } else if (Array.isArray(campos_editables)) {
      parsedCampos = campos_editables;
    } else {
      parsedCampos = [];
    }

    for (const c of parsedCampos) {
      if (!c.clave || !c.ruta) {
        return res.status(400).json({
          codigo: 1,
          mensaje: 'Cada campo editable debe contener al menos "clave" y "ruta" válidas.'
        });
      }
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM tipos_configuracion WHERE codigo = ?').get(cleanCodigo);
    if (existing) {
      return res.status(400).json({ codigo: 1, mensaje: `Ya existe un tipo con el código "${cleanCodigo}".` });
    }

    const stmt = db.prepare(`
      INSERT INTO tipos_configuracion (codigo, nombre, descripcion, campos_editables, activo)
      VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(cleanCodigo, cleanNombre, cleanDesc, JSON.stringify(parsedCampos), activeVal);

    const created = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      codigo: 0,
      mensaje: 'Tipo de configuración creado exitosamente.',
      data: created
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al crear tipo: ' + err.message });
  }
});

router.put('/types/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, campos_editables, activo } = req.body;

    const db = getDb();
    const existing = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Tipo de configuración no encontrado.' });
    }

    const cleanNombre = nombre !== undefined ? String(nombre).trim() : existing.nombre;
    const cleanDesc = descripcion !== undefined ? String(descripcion).trim() : existing.descripcion;
    const activeVal = activo !== undefined ? (activo ? 1 : 0) : existing.activo;

    let camposJson = existing.campos_editables;
    if (campos_editables !== undefined) {
      let parsedCampos: CampoEditable[] = [];
      if (typeof campos_editables === 'string') {
        try {
          parsedCampos = JSON.parse(campos_editables);
        } catch (_) {
          return res.status(400).json({ codigo: 1, mensaje: 'El campo "campos_editables" debe ser un JSON válido.' });
        }
      } else if (Array.isArray(campos_editables)) {
        parsedCampos = campos_editables;
      }
      for (const c of parsedCampos) {
        if (!c.clave || !c.ruta) {
          return res.status(400).json({ codigo: 1, mensaje: 'Cada campo editable debe contener "clave" y "ruta".' });
        }
      }
      camposJson = JSON.stringify(parsedCampos);
    }

    db.prepare(`
      UPDATE tipos_configuracion
      SET nombre = ?, descripcion = ?, campos_editables = ?, activo = ?
      WHERE id = ?
    `).run(cleanNombre, cleanDesc, camposJson, activeVal, id);

    const updated = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: 'Tipo de configuración actualizado exitosamente.',
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar tipo: ' + err.message });
  }
});

router.delete('/types/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Tipo no encontrado.' });
    }

    const linkedCount = (db.prepare('SELECT COUNT(*) as count FROM configuraciones_dark WHERE tipo_id = ?').get(id) as any)?.count || 0;
    if (linkedCount > 0) {
      return res.status(409).json({
        codigo: 1,
        mensaje: `No se puede eliminar el tipo "${existing.nombre}" porque tiene ${linkedCount} configuración(es) asociada(s).`
      });
    }

    db.prepare('DELETE FROM tipos_configuracion WHERE id = ?').run(id);

    return res.json({
      codigo: 0,
      mensaje: `Tipo "${existing.nombre}" eliminado exitosamente.`
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar tipo: ' + err.message });
  }
});

// ==============================================================================
// 4. CRUD CONFIGURACIONES DARK
// ==============================================================================

router.get('/configs', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { tipo_id, operador_id, activo, q, page, limit } = req.query;

    let sql = `
      SELECT 
        cd.*,
        tc.codigo as tipo_codigo,
        tc.nombre as tipo_nombre,
        tc.campos_editables as tipo_campos_editables,
        om.nombre as operador_nombre,
        om.color as operador_color,
        om.icono as operador_icono,
        om.pais as operador_pais,
        om.bandera as operador_bandera,
        om.pais_codigo as operador_pais_codigo
      FROM configuraciones_dark cd
      JOIN tipos_configuracion tc ON tc.id = cd.tipo_id
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (tipo_id) {
      sql += ' AND cd.tipo_id = ?';
      params.push(Number(tipo_id));
    }
    if (operador_id) {
      if (operador_id === 'null' || operador_id === '0') {
        sql += ' AND cd.operador_id IS NULL';
      } else {
        sql += ' AND cd.operador_id = ?';
        params.push(Number(operador_id));
      }
    }
    if (activo !== undefined && activo !== 'all' && activo !== '') {
      sql += ' AND cd.activo = ?';
      params.push(activo === '1' || activo === 'true' ? 1 : 0);
    }
    if (q && String(q).trim() !== '') {
      sql += ' AND (cd.nombre LIKE ? OR cd.notas LIKE ?)';
      const term = `%${String(q).trim()}%`;
      params.push(term, term);
    }

    sql += ' ORDER BY cd.actualizado_en DESC, cd.id DESC';

    // Pagination
    const pageNum = Math.max(1, parseInt((page as string) || '1', 10));
    const limitNum = Math.max(1, Math.min(100, parseInt((limit as string) || '30', 10)));
    const offset = (pageNum - 1) * limitNum;

    // Total count query
    const countSql = `SELECT COUNT(*) as total FROM (${sql})`;
    const totalCount = (db.prepare(countSql).get(...params) as any)?.total || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const rows = db.prepare(sql).all(...params) as any[];

    // Collect linked wallpapers for each config
    const configIds = rows.map(r => r.id);
    const wallpapersMap: Record<number, ConfiguracionWallpaperAsoc[]> = {};

    if (configIds.length > 0) {
      const placeholders = configIds.map(() => '?').join(',');
      const links = db.prepare(`
        SELECT 
          cw.configuracion_id,
          cw.wallpaper_id,
          cw.horas_duracion,
          w.nombre,
          w.url_imagen,
          w.categoria,
          w.es_premium
        FROM configuraciones_wallpapers cw
        JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
        WHERE cw.configuracion_id IN (${placeholders})
        ORDER BY w.nombre ASC
      `).all(...configIds) as any[];

      for (const l of links) {
        if (!wallpapersMap[l.configuracion_id]) {
          wallpapersMap[l.configuracion_id] = [];
        }
        wallpapersMap[l.configuracion_id].push({
          wallpaper_id: l.wallpaper_id,
          horas_duracion: l.horas_duracion,
          nombre: l.nombre,
          url_imagen: l.url_imagen,
          categoria: l.categoria,
          es_premium: l.es_premium
        });
      }
    }

    const items = rows.map(r => {
      let parsedJson: any = null;
      try {
        parsedJson = JSON.parse(r.config_json);
      } catch (_) {}

      // Extract editable fields dynamically
      const campos: Record<string, any> = {};
      let camposConfig: CampoEditable[] = [];
      try {
        camposConfig = typeof r.tipo_campos_editables === 'string' ? JSON.parse(r.tipo_campos_editables) : r.tipo_campos_editables;
      } catch (_) {}

      if (parsedJson && Array.isArray(camposConfig)) {
        for (const f of camposConfig) {
          campos[f.clave] = getByPath(parsedJson, f.ruta);
        }
      }

      return {
        ...r,
        wallpapers: wallpapersMap[r.id] || [],
        wallpapers_vinculados: wallpapersMap[r.id] || [],
        campos
      };
    });

    return res.json({
      codigo: 0,
      mensaje: 'Configuraciones recuperadas.',
      data: {
        items,
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum)
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar configuraciones: ' + err.message });
  }
});

router.get('/configs/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const row = db.prepare(`
      SELECT 
        cd.*,
        tc.codigo as tipo_codigo,
        tc.nombre as tipo_nombre,
        tc.campos_editables as tipo_campos_editables,
        om.nombre as operador_nombre,
        om.color as operador_color,
        om.icono as operador_icono,
        om.pais as operador_pais,
        om.bandera as operador_bandera,
        om.pais_codigo as operador_pais_codigo
      FROM configuraciones_dark cd
      JOIN tipos_configuracion tc ON tc.id = cd.tipo_id
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      WHERE cd.id = ?
    `).get(id) as any;

    if (!row) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración no encontrada.' });
    }

    const links = db.prepare(`
      SELECT 
        cw.wallpaper_id,
        cw.horas_duracion,
        w.nombre,
        w.url_imagen,
        w.categoria,
        w.es_premium
      FROM configuraciones_wallpapers cw
      JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
      WHERE cw.configuracion_id = ?
      ORDER BY w.nombre ASC
    `).all(id) as any[];

    let parsedJson: any = null;
    try {
      parsedJson = JSON.parse(row.config_json);
    } catch (_) {}

    const campos: Record<string, any> = {};
    let camposConfig: CampoEditable[] = [];
    try {
      camposConfig = typeof row.tipo_campos_editables === 'string' ? JSON.parse(row.tipo_campos_editables) : row.tipo_campos_editables;
    } catch (_) {}

    if (parsedJson && Array.isArray(camposConfig)) {
      for (const f of camposConfig) {
        campos[f.clave] = getByPath(parsedJson, f.ruta);
      }
    }

    return res.json({
      codigo: 0,
      mensaje: 'Configuración recuperada.',
      data: {
        ...row,
        wallpapers: links,
        campos
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar configuración: ' + err.message });
  }
});

router.post('/configs', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      nombre,
      tipo_id,
      operador_id,
      config_json,
      campos,
      notas,
      activo,
      es_manual,
      tiempo_espera_horas,
      limite_entregas,
      asociaciones
    } = req.body;

    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre de la configuración es requerido.' });
    }
    if (!tipo_id) {
      return res.status(400).json({ codigo: 1, mensaje: 'El tipo de configuración es requerido.' });
    }

    const db = getDb();
    const typeRow = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(tipo_id) as any;
    if (!typeRow) {
      return res.status(400).json({ codigo: 1, mensaje: 'El tipo de configuración especificado no existe.' });
    }

    let parsedCamposConfig: CampoEditable[] = [];
    try {
      parsedCamposConfig = typeof typeRow.campos_editables === 'string' ? JSON.parse(typeRow.campos_editables) : typeRow.campos_editables;
    } catch (_) {}

    // Determine target configuration JSON
    let targetJsonObj: any = null;

    if (config_json) {
      try {
        targetJsonObj = typeof config_json === 'string' ? JSON.parse(config_json) : config_json;
      } catch (e: any) {
        return res.status(400).json({ codigo: 1, mensaje: 'El campo "config_json" no es un JSON válido: ' + e.message });
      }
    } else {
      // Use default V2Ray/VMESS template as baseline
      targetJsonObj = structuredClone(DEFAULT_V2RAY_VMESS_TEMPLATE);
    }

    // Always keep name synced in JSON
    targetJsonObj.name = String(nombre).trim();

    // If specific fields were passed, apply them via setByPath
    if (campos && typeof campos === 'object') {
      for (const fieldDef of parsedCamposConfig) {
        if (campos[fieldDef.clave] !== undefined) {
          setByPath(targetJsonObj, fieldDef.ruta, campos[fieldDef.clave]);
        }
      }
    }

    // Validate that the editable fields exist in the JSON
    for (const fieldDef of parsedCamposConfig) {
      const val = getByPath(targetJsonObj, fieldDef.ruta);
      if (val === undefined) {
        return res.status(400).json({
          codigo: 1,
          mensaje: `La ruta editable "${fieldDef.ruta}" no se encuentra en el JSON de configuración provisto.`
        });
      }
    }

    const cleanNombre = String(nombre).trim();
    const cleanNotas = notas ? String(notas).trim() : '';
    const activeVal = activo === undefined || activo === null || activo === true || activo === 1 ? 1 : 0;
    const esManualVal = es_manual ? 1 : 0;
    const waitHoursVal = tiempo_espera_horas !== undefined ? Math.max(1, Number(tiempo_espera_horas) || 8) : 8;
    const limitVal = limite_entregas !== undefined ? Math.max(0, Number(limite_entregas) || 0) : 0;
    const opIdVal = operador_id ? Number(operador_id) : null;
    const finalConfigJson = JSON.stringify(targetJsonObj, null, 2);

    let newId: number = 0;

    db.transaction(() => {
      const stmt = db.prepare(`
        INSERT INTO configuraciones_dark (
          nombre, tipo_id, operador_id, config_json, notas, activo, es_manual, tiempo_espera_horas, limite_entregas, total_entregas, creado_por
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `);
      const result = stmt.run(
        cleanNombre,
        tipo_id,
        opIdVal,
        finalConfigJson,
        cleanNotas,
        activeVal,
        esManualVal,
        waitHoursVal,
        limitVal,
        req.admin?.usuario || 'admin'
      );
      newId = Number(result.lastInsertRowid);

      // Handle wallpaper associations if provided
      if (Array.isArray(asociaciones)) {
        const insertCw = db.prepare(`
          INSERT OR IGNORE INTO configuraciones_wallpapers (configuracion_id, wallpaper_id, horas_duracion)
          VALUES (?, ?, ?)
        `);
        for (const asoc of asociaciones) {
          const wid = Number(asoc.wallpaper_id);
          const hrs = Math.max(1, Math.min(720, Number(asoc.horas_duracion) || 4));
          if (wid > 0) {
            insertCw.run(newId, wid, hrs);
          }
        }
      }
    })();

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('CREAR_CONFIG_DARK', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Creada configuración .dark "${cleanNombre}" ID: ${newId}`);

    const created = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(newId);
    return res.status(201).json({
      codigo: 0,
      mensaje: 'Configuración .dark creada exitosamente.',
      data: created
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al guardar configuración: ' + err.message });
  }
});

router.put('/configs/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const {
      nombre,
      tipo_id,
      operador_id,
      config_json,
      campos,
      notas,
      activo,
      limite_entregas,
      asociaciones
    } = req.body;

    const db = getDb();
    const existing = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración no encontrada.' });
    }

    const targetTipoId = tipo_id ? Number(tipo_id) : existing.tipo_id;
    const typeRow = db.prepare('SELECT * FROM tipos_configuracion WHERE id = ?').get(targetTipoId) as any;
    if (!typeRow) {
      return res.status(400).json({ codigo: 1, mensaje: 'Tipo de configuración no válido.' });
    }

    let parsedCamposConfig: CampoEditable[] = [];
    try {
      parsedCamposConfig = typeof typeRow.campos_editables === 'string' ? JSON.parse(typeRow.campos_editables) : typeRow.campos_editables;
    } catch (_) {}

    let currentJsonObj: any = null;
    if (config_json) {
      try {
        currentJsonObj = typeof config_json === 'string' ? JSON.parse(config_json) : config_json;
      } catch (e: any) {
        return res.status(400).json({ codigo: 1, mensaje: 'El JSON proporcionado es inválido: ' + e.message });
      }
    } else {
      try {
        currentJsonObj = JSON.parse(existing.config_json);
      } catch (_) {
        currentJsonObj = structuredClone(DEFAULT_V2RAY_VMESS_TEMPLATE);
      }
    }

    if (nombre) {
      currentJsonObj.name = String(nombre).trim();
    }

    if (campos && typeof campos === 'object') {
      for (const fieldDef of parsedCamposConfig) {
        if (campos[fieldDef.clave] !== undefined) {
          setByPath(currentJsonObj, fieldDef.ruta, campos[fieldDef.clave]);
        }
      }
    }

    // Verify editable paths exist in the resulting JSON
    for (const fieldDef of parsedCamposConfig) {
      const val = getByPath(currentJsonObj, fieldDef.ruta);
      if (val === undefined) {
        return res.status(400).json({
          codigo: 1,
          mensaje: `La ruta editable "${fieldDef.ruta}" no se encuentra en el JSON resultante.`
        });
      }
    }

    const cleanNombre = nombre !== undefined ? String(nombre).trim() : existing.nombre;
    const cleanNotas = notas !== undefined ? String(notas).trim() : existing.notas;
    const activeVal = activo !== undefined ? (activo ? 1 : 0) : existing.activo;
    const esManualVal = req.body.es_manual !== undefined ? (req.body.es_manual ? 1 : 0) : (existing.es_manual ?? 0);
    const tiempoEsperaVal = req.body.tiempo_espera_horas !== undefined ? Math.max(1, Math.min(168, Number(req.body.tiempo_espera_horas) || 8)) : (existing.tiempo_espera_horas ?? 8);
    const limitVal = limite_entregas !== undefined ? Math.max(0, Number(limite_entregas) || 0) : existing.limite_entregas;
    const opIdVal = operador_id !== undefined ? (operador_id ? Number(operador_id) : null) : existing.operador_id;
    const finalConfigJson = JSON.stringify(currentJsonObj, null, 2);

    db.transaction(() => {
      db.prepare(`
        UPDATE configuraciones_dark
        SET nombre = ?, tipo_id = ?, operador_id = ?, config_json = ?, notas = ?, activo = ?, es_manual = ?, tiempo_espera_horas = ?, limite_entregas = ?, actualizado_en = datetime('now', 'localtime')
        WHERE id = ?
      `).run(cleanNombre, targetTipoId, opIdVal, finalConfigJson, cleanNotas, activeVal, esManualVal, tiempoEsperaVal, limitVal, id);

      if (Array.isArray(asociaciones)) {
        db.prepare('DELETE FROM configuraciones_wallpapers WHERE configuracion_id = ?').run(id);
        const insertCw = db.prepare(`
          INSERT OR IGNORE INTO configuraciones_wallpapers (configuracion_id, wallpaper_id, horas_duracion)
          VALUES (?, ?, ?)
        `);
        for (const asoc of asociaciones) {
          const wid = Number(asoc.wallpaper_id);
          const hrs = Math.max(1, Math.min(720, Number(asoc.horas_duracion) || 4));
          if (wid > 0) {
            insertCw.run(id, wid, hrs);
          }
        }
      }
    })();

    const updated = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: 'Configuración actualizada exitosamente.',
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar configuración: ' + err.message });
  }
});

router.post('/configs/:id/duplicate', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const source = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(id) as any;
    if (!source) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración origen no encontrada.' });
    }

    const newName = `${source.nombre} (Copia)`;
    let clonedJsonObj: any = null;
    try {
      clonedJsonObj = JSON.parse(source.config_json);
      clonedJsonObj.name = newName;
    } catch (_) {
      clonedJsonObj = structuredClone(DEFAULT_V2RAY_VMESS_TEMPLATE);
      clonedJsonObj.name = newName;
    }

    let newId: number = 0;

    db.transaction(() => {
      const stmt = db.prepare(`
        INSERT INTO configuraciones_dark (
          nombre, tipo_id, operador_id, config_json, notas, activo, limite_entregas, total_entregas, creado_por
        ) VALUES (?, ?, ?, ?, ?, 1, ?, 0, ?)
      `);
      const result = stmt.run(
        newName,
        source.tipo_id,
        source.operador_id,
        JSON.stringify(clonedJsonObj, null, 2),
        source.notas,
        source.limite_entregas,
        req.admin?.usuario || 'admin'
      );
      newId = Number(result.lastInsertRowid);

      // Clone wallpaper links
      const links = db.prepare('SELECT wallpaper_id, horas_duracion FROM configuraciones_wallpapers WHERE configuracion_id = ?').all(id) as any[];
      const insertCw = db.prepare('INSERT OR IGNORE INTO configuraciones_wallpapers (configuracion_id, wallpaper_id, horas_duracion) VALUES (?, ?, ?)');
      for (const l of links) {
        insertCw.run(newId, l.wallpaper_id, l.horas_duracion);
      }
    })();

    const duplicated = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(newId);
    return res.status(201).json({
      codigo: 0,
      mensaje: `Configuración duplicada exitosamente como "${newName}".`,
      data: duplicated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al duplicar configuración: ' + err.message });
  }
});

router.delete('/configs/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración no encontrada.' });
    }

    db.transaction(() => {
      db.prepare('DELETE FROM configuraciones_wallpapers WHERE configuracion_id = ?').run(id);
      db.prepare('DELETE FROM configuraciones_dark WHERE id = ?').run(id);
    })();

    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_CONFIG_DARK', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Eliminada configuración "${existing.nombre}" (ID: ${id})`);

    return res.json({
      codigo: 0,
      mensaje: `Configuración "${existing.nombre}" eliminada exitosamente.`
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar configuración: ' + err.message });
  }
});

// Update wallpaper associations explicitly
router.put('/configs/:id/wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { asociaciones } = req.body;

    if (!Array.isArray(asociaciones)) {
      return res.status(400).json({ codigo: 1, mensaje: 'El campo "asociaciones" debe ser un arreglo de { wallpaper_id, horas_duracion }.' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM configuraciones_dark WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración no encontrada.' });
    }

    // Validate wallpapers exist and hours
    for (const asoc of asociaciones) {
      const wid = Number(asoc.wallpaper_id);
      const hrs = Number(asoc.horas_duracion);
      if (!wid || isNaN(wid)) {
        return res.status(400).json({ codigo: 1, mensaje: 'ID de wallpaper inválido.' });
      }
      if (isNaN(hrs) || hrs < 1 || hrs > 720) {
        return res.status(400).json({ codigo: 1, mensaje: `Las horas de duración para el wallpaper ${wid} deben estar entre 1 y 720 horas.` });
      }
      const wallCheck = db.prepare('SELECT cod_wallpaper FROM wallpapers WHERE cod_wallpaper = ?').get(wid);
      if (!wallCheck) {
        return res.status(400).json({ codigo: 1, mensaje: `El wallpaper con ID ${wid} no existe en la base de datos.` });
      }
    }

    db.transaction(() => {
      db.prepare('DELETE FROM configuraciones_wallpapers WHERE configuracion_id = ?').run(id);
      const insertCw = db.prepare(`
        INSERT OR IGNORE INTO configuraciones_wallpapers (configuracion_id, wallpaper_id, horas_duracion)
        VALUES (?, ?, ?)
      `);
      for (const asoc of asociaciones) {
        insertCw.run(id, Number(asoc.wallpaper_id), Number(asoc.horas_duracion));
      }
    })();

    const updatedLinks = db.prepare(`
      SELECT cw.wallpaper_id, cw.horas_duracion, w.nombre, w.url_imagen
      FROM configuraciones_wallpapers cw
      JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
      WHERE cw.configuracion_id = ?
    `).all(id);

    return res.json({
      codigo: 0,
      mensaje: 'Asociaciones con wallpapers actualizadas con éxito.',
      data: updatedLinks
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar asociaciones: ' + err.message });
  }
});

// Test generation of .dark file (does not increment deliveries or log history)
router.post('/configs/:id/test-generate', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { horas } = req.body;
    const durationHours = Math.max(1, Math.min(720, Number(horas) || 1));

    const db = getDb();
    const configRow = db.prepare(`
      SELECT cd.*, tc.campos_editables
      FROM configuraciones_dark cd
      JOIN tipos_configuracion tc ON tc.id = cd.tipo_id
      WHERE cd.id = ?
    `).get(id) as any;

    if (!configRow) {
      return res.status(404).json({ codigo: 1, mensaje: 'Configuración no encontrada.' });
    }

    let configJson: any = null;
    try {
      configJson = JSON.parse(configRow.config_json);
    } catch (e: any) {
      return res.status(500).json({ codigo: 1, mensaje: 'JSON de configuración corrupto: ' + e.message });
    }

    // Clone and calculate ExpiredAtTimestamp
    const clone = structuredClone(configJson);
    const expiraEn = Date.now() + durationHours * 3600 * 1000;

    // Apply ExpiredAtTimestamp dynamically
    let camposConfig: CampoEditable[] = [];
    try {
      camposConfig = typeof configRow.campos_editables === 'string' ? JSON.parse(configRow.campos_editables) : configRow.campos_editables;
    } catch (_) {}

    const expField = camposConfig.find(c => c.clave === 'ExpiredAtTimestamp');
    if (expField) {
      setByPath(clone, expField.ruta, expiraEn);
    } else {
      setByPath(clone, 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', expiraEn);
    }

    // Call external Python API
    const result = await encryptDark(clone);

    const filename = `${configRow.nombre.replace(/[^a-zA-Z0-9_-]/g, '_')}_test.dark`;

    // Serve as file attachment
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(result.content);

  } catch (err: any) {
    return res.status(502).json({
      codigo: 1,
      mensaje: 'Servicio de generación no disponible: ' + err.message
    });
  }
});

// ==============================================================================
// 5. IMPORT .DARK FILE / TEXT
// ==============================================================================

router.post('/import', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { texto, nombre, tipo_id, operador_id } = req.body;

    if (!texto || !String(texto).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'Debe ingresar el contenido del archivo .dark (darktunnel://...).' });
    }

    const cleanText = String(texto).trim();
    if (!cleanText.startsWith('darktunnel://')) {
      return res.status(400).json({ codigo: 1, mensaje: 'El archivo debe comenzar con el prefijo "darktunnel://".' });
    }

    // Decrypt using Python FastAPI service
    const decryptedJson = await decryptDark(cleanText);

    const db = getDb();
    let targetTipoId = tipo_id ? Number(tipo_id) : 0;
    if (!targetTipoId) {
      const defaultType = db.prepare("SELECT id FROM tipos_configuracion WHERE codigo = 'V2RAY_VMESS'").get() as any;
      targetTipoId = defaultType ? defaultType.id : 1;
    }

    const resolvedName = (nombre && String(nombre).trim()) 
      || decryptedJson.name 
      || `Config Importada ${new Date().toLocaleDateString('es-ES')}`;

    decryptedJson.name = resolvedName;

    const stmt = db.prepare(`
      INSERT INTO configuraciones_dark (
        nombre, tipo_id, operador_id, config_json, notas, activo, limite_entregas, total_entregas, creado_por
      ) VALUES (?, ?, ?, ?, ?, 1, 0, 0, ?)
    `);

    const result = stmt.run(
      resolvedName,
      targetTipoId,
      operador_id ? Number(operador_id) : null,
      JSON.stringify(decryptedJson, null, 2),
      'Importada desde archivo .dark',
      req.admin?.usuario || 'admin'
    );

    const created = db.prepare('SELECT * FROM configuraciones_dark WHERE id = ?').get(result.lastInsertRowid);

    return res.status(201).json({
      codigo: 0,
      mensaje: `Archivo .dark importado y descifrado exitosamente como "${resolvedName}".`,
      data: created
    });

  } catch (err: any) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'Error al importar archivo .dark: ' + err.message
    });
  }
});

// ==============================================================================
// 6. DELIVERY HISTORY
// ==============================================================================

router.get('/deliveries', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const { operador, wallpaper_id, estado, q, page, limit } = req.query;

    let sql = 'SELECT * FROM historial_entregas_dark WHERE 1=1';
    const params: any[] = [];

    if (operador && operador !== 'all') {
      sql += ' AND operador_nombre = ?';
      params.push(String(operador));
    }
    if (wallpaper_id) {
      sql += ' AND wallpaper_id = ?';
      params.push(Number(wallpaper_id));
    }
    if (estado && estado !== 'all') {
      sql += ' AND estado = ?';
      params.push(String(estado));
    }
    if (q && String(q).trim() !== '') {
      sql += ' AND (configuracion_nombre LIKE ? OR wallpaper_nombre LIKE ? OR device_id LIKE ?)';
      const term = `%${String(q).trim()}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY id DESC';

    const pageNum = Math.max(1, parseInt((page as string) || '1', 10));
    const limitNum = Math.max(1, Math.min(100, parseInt((limit as string) || '30', 10)));
    const offset = (pageNum - 1) * limitNum;

    const countSql = `SELECT COUNT(*) as total FROM (${sql})`;
    const totalCount = (db.prepare(countSql).get(...params) as any)?.total || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const items = db.prepare(sql).all(...params);

    return res.json({
      codigo: 0,
      mensaje: 'Historial de entregas recuperado.',
      data: {
        items,
        total: totalCount,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum)
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar historial: ' + err.message });
  }
});

// ==============================================================================
// 10. REEMPLAZO MASIVO Y DETECCIÓN GLOBAL DE PARÁMETROS (UUID, IP, DOMINIO, USUARIO, CONTRASEÑA)
// ==============================================================================

router.get('/global-params', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const configs = db.prepare(`
      SELECT 
        cd.id,
        cd.nombre,
        cd.tipo_id,
        cd.operador_id,
        cd.config_json,
        cd.activo,
        tc.codigo as tipo_codigo,
        tc.nombre as tipo_nombre,
        COALESCE(om.nombre, 'Sin Operador') as operador_nombre,
        COALESCE(om.bandera, '🌐') as operador_bandera,
        COALESCE(om.pais, 'Global') as operador_pais
      FROM configuraciones_dark cd
      JOIN tipos_configuracion tc ON tc.id = cd.tipo_id
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      ORDER BY cd.id ASC
    `).all() as any[];

    // Maps to aggregate unique values across configurations
    // Key: `${type}:::${value}`
    interface ParamAggregate {
      value: string;
      type: 'uuid' | 'ip' | 'domain' | 'user' | 'password' | 'port' | 'payload';
      typeLabel: string;
      locations: Set<string>;
      configMap: Map<number, {
        id: number;
        nombre: string;
        tipo_codigo: string;
        tipo_nombre: string;
        operador_nombre: string;
        operador_bandera: string;
        operador_pais: string;
      }>;
    }

    const aggregates = new Map<string, ParamAggregate>();

    const recordParam = (
      type: 'uuid' | 'ip' | 'domain' | 'user' | 'password' | 'port' | 'payload',
      typeLabel: string,
      rawVal: any,
      location: string,
      cfg: any
    ) => {
      if (rawVal === undefined || rawVal === null) return;
      const strVal = typeof rawVal === 'string' ? rawVal.trim() : String(rawVal).trim();
      if (!strVal) return;

      // Ignore generic listen templates/variables
      if (
        strVal.startsWith('$') ||
        strVal === 'localhost' ||
        strVal === '0.0.0.0' ||
        strVal === '127.0.0.1' ||
        strVal === 'none' ||
        strVal === 'true' ||
        strVal === 'false'
      ) {
        return;
      }

      const key = `${type}:::${strVal}`;
      if (!aggregates.has(key)) {
        aggregates.set(key, {
          value: strVal,
          type,
          typeLabel,
          locations: new Set<string>(),
          configMap: new Map()
        });
      }

      const entry = aggregates.get(key)!;
      entry.locations.add(location);
      entry.configMap.set(cfg.id, {
        id: cfg.id,
        nombre: cfg.nombre,
        tipo_codigo: cfg.tipo_codigo,
        tipo_nombre: cfg.tipo_nombre,
        operador_nombre: cfg.operador_nombre,
        operador_bandera: cfg.operador_bandera,
        operador_pais: cfg.operador_pais
      });
    };

    const uuidRegex = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
    const ipRegex = /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g;

    for (const cfg of configs) {
      let json: any = null;
      try {
        json = JSON.parse(cfg.config_json);
      } catch (_) {
        continue;
      }

      // 1. Check V2Ray / VMESS Outbounds
      const v2rayConfig = json?.encryptedLockedConfig?.EncryptedLockedConfig?.V2RayConfig?.EncryptedConfig;
      if (v2rayConfig && Array.isArray(v2rayConfig.outbounds)) {
        for (const out of v2rayConfig.outbounds) {
          if (out.settings?.vnext && Array.isArray(out.settings.vnext)) {
            for (const vnext of out.settings.vnext) {
              if (vnext.address) {
                const isIp = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(vnext.address);
                recordParam(isIp ? 'ip' : 'domain', isIp ? 'Dirección IP Servidor V2Ray' : 'Dominio Servidor V2Ray', vnext.address, 'V2Ray vnext address', cfg);
              }
              if (vnext.port) {
                recordParam('port', 'Puerto Servidor V2Ray', vnext.port, 'V2Ray vnext port', cfg);
              }
              if (Array.isArray(vnext.users)) {
                for (const u of vnext.users) {
                  if (u.id) {
                    recordParam('uuid', 'UUID Cliente V2Ray', u.id, 'V2Ray user id (UUID)', cfg);
                  }
                }
              }
            }
          }

          // streamSettings (TLS SNI, WS Host, WS Path)
          const ss = out.streamSettings;
          if (ss?.tlsSettings?.serverName) {
            recordParam('domain', 'SNI / Bug Host TLS', ss.tlsSettings.serverName, 'TLS ServerName (SNI)', cfg);
          }
          if (ss?.wsSettings?.headers?.Host) {
            recordParam('domain', 'Encabezado Host WebSocket', ss.wsSettings.headers.Host, 'WebSocket Host Header', cfg);
          }
          if (ss?.wsSettings?.path) {
            recordParam('payload', 'Ruta WebSocket (Path)', ss.wsSettings.path, 'WebSocket Path', cfg);
          }
        }
      }

      // 2. Check SSH Config
      const ssh = json?.encryptedLockedConfig?.EncryptedLockedConfig?.SshConfig;
      if (ssh) {
        if (ssh.EncryptedHost) {
          const rawHost = Array.isArray(ssh.EncryptedHost) ? ssh.EncryptedHost.join('') : ssh.EncryptedHost;
          if (rawHost) {
            const isIp = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(rawHost);
            recordParam(isIp ? 'ip' : 'domain', isIp ? 'IP Servidor SSH' : 'Host Servidor SSH', rawHost, 'SSH EncryptedHost', cfg);
          }
        }
        if (ssh.EncryptedPort) {
          recordParam('port', 'Puerto SSH', ssh.EncryptedPort, 'SSH Port', cfg);
        }
        if (ssh.EncryptedUsername) {
          const rawUser = Array.isArray(ssh.EncryptedUsername) ? ssh.EncryptedUsername.join('') : ssh.EncryptedUsername;
          if (rawUser) {
            recordParam('user', 'Usuario SSH / SSL', rawUser, 'SSH Username', cfg);
          }
        }
        if (ssh.EncryptedPassword) {
          const rawPass = Array.isArray(ssh.EncryptedPassword) ? ssh.EncryptedPassword.join('') : ssh.EncryptedPassword;
          if (rawPass) {
            recordParam('password', 'Contraseña SSH / SSL', rawPass, 'SSH Password', cfg);
          }
        }
      }

      // 3. Check Inject Config (Payload, ProxyHost, SNI, DNSTT)
      const inject = json?.encryptedLockedConfig?.EncryptedLockedConfig?.InjectConfig;
      if (inject) {
        if (inject.EncryptedProxyHost) {
          const isIp = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(inject.EncryptedProxyHost);
          recordParam(isIp ? 'ip' : 'domain', isIp ? 'IP Proxy Inject' : 'Host Proxy Inject', inject.EncryptedProxyHost, 'Inject Proxy Host', cfg);
        }
        if (inject.EncryptedProxyPort) {
          recordParam('port', 'Puerto Proxy Inject', inject.EncryptedProxyPort, 'Inject Proxy Port', cfg);
        }
        if (inject.EncryptedServerNameIndication) {
          const rawSni = Array.isArray(inject.EncryptedServerNameIndication)
            ? inject.EncryptedServerNameIndication.join('')
            : inject.EncryptedServerNameIndication;
          if (rawSni) {
            recordParam('domain', 'SNI SSL / Bug Host', rawSni, 'Inject SNI', cfg);
          }
        }
        if (inject.EncryptedPayload && String(inject.EncryptedPayload).trim()) {
          recordParam('payload', 'Payload HTTP Inject', inject.EncryptedPayload, 'Inject Payload', cfg);
        }
        if (inject.EncryptedDnsttServerName) {
          const rawNs = Array.isArray(inject.EncryptedDnsttServerName)
            ? inject.EncryptedDnsttServerName.join('')
            : inject.EncryptedDnsttServerName;
          if (rawNs) {
            recordParam('domain', 'NameServer SlowDNS (NS)', rawNs, 'SlowDNS NameServer', cfg);
          }
        }
        if (inject.EncryptedDnsttPubkey) {
          const rawPk = Array.isArray(inject.EncryptedDnsttPubkey)
            ? inject.EncryptedDnsttPubkey.join('')
            : inject.EncryptedDnsttPubkey;
          if (rawPk) {
            recordParam('user', 'Clave Pública DNSTT (Pubkey)', rawPk, 'SlowDNS Public Key', cfg);
          }
        }
      }

      // 4. Raw text scan for any remaining UUIDs and IPs in the whole JSON
      const rawString = cfg.config_json;
      const foundUuids = rawString.match(uuidRegex) || [];
      for (const u of foundUuids) {
        recordParam('uuid', 'UUID V2Ray / VMESS', u, 'Identificador UUID en JSON', cfg);
      }

      const foundIps = rawString.match(ipRegex) || [];
      for (const ip of foundIps) {
        if (ip !== '1.1.1.1' && ip !== '8.8.8.8' && ip !== '127.0.0.1' && ip !== '0.0.0.0') {
          recordParam('ip', 'Dirección IPv4 Servidor / Proxy', ip, 'Dirección IP en JSON', cfg);
        }
      }
    }

    // Convert to sorted lists
    const items = Array.from(aggregates.values()).map(item => ({
      value: item.value,
      type: item.type,
      typeLabel: item.typeLabel,
      locations: Array.from(item.locations),
      count: item.configMap.size,
      configs: Array.from(item.configMap.values())
    }));

    // Categorized groups
    const uuids = items.filter(i => i.type === 'uuid').sort((a, b) => b.count - a.count);
    const ips = items.filter(i => i.type === 'ip').sort((a, b) => b.count - a.count);
    const domains = items.filter(i => i.type === 'domain').sort((a, b) => b.count - a.count);
    const credentials = items.filter(i => i.type === 'user' || i.type === 'password').sort((a, b) => b.count - a.count);
    const payloads = items.filter(i => i.type === 'payload').sort((a, b) => b.count - a.count);
    const ports = items.filter(i => i.type === 'port').sort((a, b) => b.count - a.count);

    return res.json({
      codigo: 0,
      mensaje: 'Parámetros globales detectados.',
      data: {
        totalConfigs: configs.length,
        summary: {
          totalUuids: uuids.length,
          totalIps: ips.length,
          totalDomains: domains.length,
          totalCredentials: credentials.length,
          totalPayloads: payloads.length
        },
        uuids,
        ips,
        domains,
        credentials,
        payloads,
        ports,
        allItems: items.sort((a, b) => b.count - a.count)
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al detectar parámetros globales: ' + err.message });
  }
});

router.post('/bulk-replace', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { targetValue, replacementValue, configIds, updateConfigName } = req.body;

    if (!targetValue || typeof targetValue !== 'string' || targetValue.trim() === '') {
      return res.status(400).json({ codigo: 1, mensaje: 'El valor actual a buscar es requerido.' });
    }
    if (replacementValue === undefined || replacementValue === null || typeof replacementValue !== 'string') {
      return res.status(400).json({ codigo: 1, mensaje: 'El nuevo valor de reemplazo es requerido.' });
    }

    const cleanTarget = targetValue.trim();
    const cleanReplacement = replacementValue.trim();

    if (cleanTarget === cleanReplacement) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nuevo valor debe ser diferente al valor actual.' });
    }

    const db = getDb();
    let configs: any[] = [];

    if (Array.isArray(configIds) && configIds.length > 0) {
      const placeholders = configIds.map(() => '?').join(',');
      configs = db.prepare(`
        SELECT id, nombre, config_json 
        FROM configuraciones_dark 
        WHERE id IN (${placeholders})
      `).all(...configIds);
    } else {
      configs = db.prepare('SELECT id, nombre, config_json FROM configuraciones_dark').all();
    }

    const updatedConfigs: any[] = [];
    const updateStmt = db.prepare(`
      UPDATE configuraciones_dark
      SET config_json = ?, nombre = ?, actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `);

    db.transaction(() => {
      for (const cfg of configs) {
        let jsonStr = cfg.config_json;
        let nameStr = cfg.nombre;
        let modified = false;

        // Check if config_json contains targetValue
        if (jsonStr.includes(cleanTarget)) {
          // Replace all occurrences of targetValue with cleanReplacement
          // Using split + join for safe string replacement without regex escape issues
          const newJsonStr = jsonStr.split(cleanTarget).join(cleanReplacement);
          
          // Verify JSON syntax validity before saving
          try {
            JSON.parse(newJsonStr);
            jsonStr = newJsonStr;
            modified = true;
          } catch (jsonErr: any) {
            throw new Error(`Error de sintaxis JSON al reemplazar en "${cfg.nombre}": ${jsonErr.message}`);
          }
        }

        // Optionally update configuration name if it contains the target value (e.g. IP or domain in name)
        if (updateConfigName && nameStr.includes(cleanTarget)) {
          nameStr = nameStr.split(cleanTarget).join(cleanReplacement);
          modified = true;
        }

        if (modified) {
          updateStmt.run(jsonStr, nameStr, cfg.id);
          updatedConfigs.push({
            id: cfg.id,
            oldName: cfg.nombre,
            newName: nameStr
          });
        }
      }

      // Record audit log
      if (updatedConfigs.length > 0) {
        db.prepare(`
          INSERT INTO auditoria (accion, usuario, ip, detalles)
          VALUES ('REEMPLAZO_GLOBAL', ?, ?, ?)
        `).run(
          req.admin?.usuario || 'admin',
          req.ip || '127.0.0.1',
          `Reemplazado "${cleanTarget}" por "${cleanReplacement}" en ${updatedConfigs.length} configuración(es): ${updatedConfigs.map(c => c.newName).join(', ')}`
        );
      }
    })();

    return res.json({
      codigo: 0,
      mensaje: `Sustitución masiva completada con éxito. Se actualizaron ${updatedConfigs.length} configuración(es).`,
      data: {
        totalUpdated: updatedConfigs.length,
        targetValue: cleanTarget,
        replacementValue: cleanReplacement,
        updatedConfigs
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al realizar el reemplazo masivo: ' + err.message });
  }
});

export default router;
