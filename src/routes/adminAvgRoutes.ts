import { Router, Response } from 'express';
import multer from 'multer';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  PROTOCOLOS_AVG,
  buildAvgXml,
  parseAvgXml,
  sanitizeV2rayJson,
  PlantillaAvgRow,
  AvgTemplateFields
} from '../services/avgService';

export const adminAvgRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

// ==============================================================================
// 1. ESTADÍSTICAS DEL MÓDULO ARCHIVOS AVG
// ==============================================================================

adminAvgRouter.get('/stats', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();

    const totalPlantillas = (db.prepare('SELECT COUNT(*) as c FROM plantillas_avg').get() as any)?.c || 0;
    const plantillasActivas = (db.prepare('SELECT COUNT(*) as c FROM plantillas_avg WHERE activo = 1').get() as any)?.c || 0;
    const totalEntregas = (db.prepare('SELECT COUNT(*) as c FROM historial_entregas_avg').get() as any)?.c || 0;

    const entregasUltimas24h = (db.prepare(`
      SELECT COUNT(*) as c 
      FROM historial_entregas_avg 
      WHERE creado_en >= datetime('now', '-24 hours', 'localtime')
    `).get() as any)?.c || 0;

    const totalCuentasActivas = (db.prepare(`
      SELECT COUNT(*) as c 
      FROM cuentas_dispositivo 
      WHERE estado = 'activa' AND expira_en > ?
    `).get(Date.now()) as any)?.c || 0;

    const totalOperadores = (db.prepare('SELECT COUNT(*) as c FROM operadores_moviles WHERE activo = 1').get() as any)?.c || 0;

    // Por protocolo
    const porProtocolo = db.prepare(`
      SELECT 
        tunnel_type,
        protocolo,
        COUNT(id) as total,
        SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END) as activas,
        SUM(total_entregas) as entregas
      FROM plantillas_avg
      GROUP BY tunnel_type
      ORDER BY total DESC
    `).all() as any[];

    // Por operador
    const porOperador = db.prepare(`
      SELECT 
        COALESCE(om.nombre, 'Sin Operador / Global') as operador,
        COALESCE(om.bandera, '🌐') as bandera,
        COALESCE(om.color, '#6366f1') as color,
        COUNT(p.id) as total
      FROM plantillas_avg p
      LEFT JOIN operadores_moviles om ON om.id = p.operador_id
      WHERE p.activo = 1
      GROUP BY p.operador_id
      ORDER BY total DESC
    `).all() as any[];

    return res.json({
      codigo: 0,
      mensaje: 'Estadísticas obtenidas correctamente.',
      data: {
        totalPlantillas,
        plantillasActivas,
        totalEntregas,
        entregasUltimas24h,
        totalCuentasActivas,
        totalOperadores,
        porProtocolo,
        porOperador
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener estadísticas: ' + err.message });
  }
});

// ==============================================================================
// 2. LISTADO Y DETALLES DE PLANTILLAS .AVG
// ==============================================================================

adminAvgRouter.get('/plantillas', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { q, tunnel_type, operador_id, activo, page = '1', limit = '50' } = req.query;
    const db = getDb();

    let sql = `
      SELECT 
        p.*,
        om.nombre as op_nombre_join,
        om.bandera as op_bandera_join,
        om.color as op_color_join,
        om.pais as op_pais_join,
        (SELECT COUNT(*) FROM plantillas_wallpapers pw WHERE pw.plantilla_id = p.id) as total_wallpapers,
        (SELECT COUNT(*) FROM cuentas_dispositivo cd WHERE cd.plantilla_id = p.id AND cd.estado = 'activa' AND cd.expira_en > ?) as cuentas_activas
      FROM plantillas_avg p
      LEFT JOIN operadores_moviles om ON om.id = p.operador_id
      WHERE 1=1
    `;
    const params: any[] = [Date.now()];

    if (tunnel_type && tunnel_type !== 'all') {
      sql += ' AND p.tunnel_type = ?';
      params.push(parseInt(tunnel_type as string, 10));
    }

    if (operador_id && operador_id !== 'all') {
      sql += ' AND p.operador_id = ?';
      params.push(parseInt(operador_id as string, 10));
    }

    if (activo !== undefined && activo !== 'all') {
      sql += ' AND p.activo = ?';
      params.push(activo === '1' || activo === 'true' ? 1 : 0);
    }

    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      sql += ' AND (p.nombre LIKE ? OR p.server_ip LIKE ? OR p.sni LIKE ? OR p.info LIKE ? OR p.protocolo LIKE ?)';
      params.push(term, term, term, term, term);
    }

    sql += ' ORDER BY p.activo DESC, p.id DESC';

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit as string, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const countSql = `SELECT COUNT(*) as count FROM (${sql}) as subq`;
    const totalFiltered = (db.prepare(countSql).get(...params) as any)?.count || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const items = db.prepare(sql).all(...params);

    return res.json({
      codigo: 0,
      mensaje: 'Plantillas .avg obtenidas.',
      data: {
        items,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalFiltered,
          pages: Math.ceil(totalFiltered / limitNum)
        }
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar plantillas: ' + err.message });
  }
});

adminAvgRouter.get('/plantillas/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    const plantilla = db.prepare(`
      SELECT p.*, om.nombre as operador_nombre, om.bandera as operador_bandera
      FROM plantillas_avg p
      LEFT JOIN operadores_moviles om ON om.id = p.operador_id
      WHERE p.id = ?
    `).get(id) as PlantillaAvgRow;

    if (!plantilla) {
      return res.status(404).json({ codigo: 1, mensaje: 'Plantilla no encontrada.' });
    }

    const wallpapersAsoc = db.prepare(`
      SELECT pw.wallpaper_id, pw.horas_duracion, w.nombre, w.url_imagen
      FROM plantillas_wallpapers pw
      INNER JOIN wallpapers w ON w.cod_wallpaper = pw.wallpaper_id
      WHERE pw.plantilla_id = ?
    `).all(id);

    return res.json({
      codigo: 0,
      mensaje: 'Detalles de la plantilla recuperados.',
      data: {
        ...plantilla,
        wallpapers: wallpapersAsoc
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar plantilla: ' + err.message });
  }
});

// ==============================================================================
// 3. CREAR Y ACTUALIZAR PLANTILLAS .AVG
// ==============================================================================

adminAvgRouter.post('/plantillas/preview-xml', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const fields: AvgTemplateFields = req.body;
    const xml = buildAvgXml(fields);
    return res.json({
      codigo: 0,
      mensaje: 'Vista previa XML generada.',
      data: { xml }
    });
  } catch (err: any) {
    return res.status(400).json({ codigo: 1, mensaje: 'Error al generar vista previa: ' + err.message });
  }
});

adminAvgRouter.post('/plantillas', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const body = req.body;

    const tunnelType = parseInt(body.tunnel_type || body.tunnelType || '7', 10);
    const protoDef = PROTOCOLOS_AVG[tunnelType] || PROTOCOLOS_AVG[7];

    const nombre = (body.nombre || body.Name || '').trim();
    if (!nombre) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre de la plantilla es obligatorio.' });
    }

    // Operador
    let operadorId: number | null = body.operador_id ? parseInt(body.operador_id, 10) : null;
    let opNombre = '';
    let opBandera = '';
    let flag = (body.flag || body.FLAG || 'co').toLowerCase().trim();

    if (operadorId) {
      const op = db.prepare('SELECT nombre, bandera, pais_codigo FROM operadores_moviles WHERE id = ?').get(operadorId) as any;
      if (op) {
        opNombre = op.nombre;
        opBandera = op.bandera || '🇨🇴';
        if (op.pais_codigo) flag = op.pais_codigo.toLowerCase();
      }
    }

    // Saneamiento de V2Ray si aplica
    let jsonV2ray = body.json_v2ray || body.Json || '';
    const warnings: string[] = [];
    if (tunnelType === 7 || body.is_v2ray) {
      if (jsonV2ray) {
        const san = sanitizeV2rayJson(jsonV2ray);
        if (san.warnings.length > 0) warnings.push(...san.warnings);
        if (san.isValid) {
          jsonV2ray = san.jsonString;
        } else if (san.error) {
          return res.status(400).json({ codigo: 1, mensaje: san.error });
        }
      }
    }

    const fields: AvgTemplateFields = {
      tunnelType,
      nombre,
      flag,
      info: body.info || body.Info || `${protoDef.nombre} ${opNombre}`.trim(),
      fileMsg: body.file_msg || body['file.msg'] || nombre,
      serverIp: (body.server_ip || body.ServerIP || '').trim(),
      serverPort: parseInt(body.server_port || body.ServerPort || '', 10) || protoDef.puertoDefault,
      serverUser: (body.server_user || body.ServerUser || '').trim(),
      serverPass: (body.server_pass || body.ServerPass || '').trim(),
      proxyIp: (body.proxy_ip || body.ProxyIP || '').trim(),
      proxyPort: parseInt(body.proxy_port || body.ProxyPort || '', 10) || undefined,
      sslPort: parseInt(body.ssl_port || body.SSLPort || '', 10) || undefined,
      payload: body.payload || body.Payload || '',
      sni: (body.sni || body.SNI || '').trim(),
      slowdns: (body.slowdns || body.Slowdns || '').trim(),
      slowchave: (body.slowchave || body.Slowchave || '').trim(),
      nameserver: (body.nameserver || body.Nameserver || '').trim(),
      udpServer: (body.udp_server || body.UdpServer || '').trim(),
      udpPort: parseInt(body.udp_port || body.UdpPort || '', 10) || undefined,
      udpAuth: (body.udp_auth || body.UdpAuth || '').trim(),
      udpObfs: (body.udp_obfs || body.UdpObfs || '').trim(),
      udpUp: (body.udp_up || body.UdpUp || '').trim(),
      udpDown: (body.udp_down || body.UdpDown || '').trim(),
      jsonV2ray,
      isV2ray: Boolean(tunnelType === 7 || body.is_v2ray),
      appVersionCode: 1,
      proteger: 1,
      pedirLogin: 0,
      bloquearRoot: body.bloquear_root ? 1 : 0
    };

    // Construir XML completo
    const xml = buildAvgXml(fields);

    const insertStmt = db.prepare(`
      INSERT INTO plantillas_avg (
        nombre, protocolo, tunnel_type, operador_id, operador_nombre, operador_bandera,
        flag, info, file_msg, server_ip, server_port, server_user, server_pass,
        proxy_ip, proxy_port, ssl_port, payload, sni, slowdns, slowchave, nameserver,
        udp_server, udp_port, udp_auth, udp_obfs, udp_up, udp_down,
        json_v2ray, is_v2ray, app_version_code, proteger, pedir_login, bloquear_root,
        contenido_xml, notas, activo, creado_por
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, 1, ?
      )
    `);

    const result = insertStmt.run(
      fields.nombre,
      protoDef.nombre,
      tunnelType,
      operadorId,
      opNombre,
      opBandera,
      fields.flag,
      fields.info,
      fields.fileMsg,
      fields.serverIp,
      fields.serverPort,
      fields.serverUser,
      fields.serverPass,
      fields.proxyIp,
      fields.proxyPort || 0,
      fields.sslPort || 0,
      fields.payload,
      fields.sni,
      fields.slowdns,
      fields.slowchave,
      fields.nameserver,
      fields.udpServer,
      fields.udpPort || 0,
      fields.udpAuth,
      fields.udpObfs,
      fields.udpUp,
      fields.udpDown,
      fields.jsonV2ray,
      fields.isV2ray ? 1 : 0,
      fields.appVersionCode,
      fields.proteger,
      fields.pedirLogin,
      fields.bloquearRoot,
      xml,
      body.notas || '',
      req.admin?.usuario || 'admin'
    );

    const newId = Number(result.lastInsertRowid);

    return res.status(201).json({
      codigo: 0,
      mensaje: 'Plantilla .avg creada exitosamente.',
      data: {
        id: newId,
        nombre: fields.nombre,
        protocolo: protoDef.nombre,
        tunnel_type: tunnelType,
        warnings
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al crear plantilla: ' + err.message });
  }
});

adminAvgRouter.put('/plantillas/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    const existing = db.prepare('SELECT * FROM plantillas_avg WHERE id = ?').get(id) as PlantillaAvgRow;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Plantilla no encontrada.' });
    }

    const body = req.body;
    const tunnelType = parseInt(body.tunnel_type || existing.tunnel_type || '7', 10);
    const protoDef = PROTOCOLOS_AVG[tunnelType] || PROTOCOLOS_AVG[7];

    const nombre = (body.nombre !== undefined ? body.nombre : existing.nombre).trim();
    if (!nombre) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre no puede estar vacío.' });
    }

    let operadorId: number | null = body.operador_id !== undefined ? (body.operador_id ? parseInt(body.operador_id, 10) : null) : (existing.operador_id ?? null);
    let opNombre = existing.operador_nombre || '';
    let opBandera = existing.operador_bandera || '';
    let flag = (body.flag || existing.flag || 'co').toLowerCase().trim();

    if (operadorId) {
      const op = db.prepare('SELECT nombre, bandera, pais_codigo FROM operadores_moviles WHERE id = ?').get(operadorId) as any;
      if (op) {
        opNombre = op.nombre;
        opBandera = op.bandera || '🇨🇴';
        if (op.pais_codigo) flag = op.pais_codigo.toLowerCase();
      }
    } else if (body.operador_id === null || body.operador_id === '') {
      opNombre = '';
      opBandera = '';
    }

    let jsonV2ray = body.json_v2ray !== undefined ? body.json_v2ray : existing.json_v2ray;
    const warnings: string[] = [];
    if (tunnelType === 7) {
      if (jsonV2ray) {
        const san = sanitizeV2rayJson(jsonV2ray);
        if (san.warnings.length > 0) warnings.push(...san.warnings);
        if (san.isValid) jsonV2ray = san.jsonString;
      }
    }

    const fields: AvgTemplateFields = {
      tunnelType,
      nombre,
      flag,
      info: body.info !== undefined ? body.info : (existing.info || nombre),
      fileMsg: body.file_msg !== undefined ? body.file_msg : (existing.file_msg || nombre),
      serverIp: (body.server_ip !== undefined ? body.server_ip : (existing.server_ip || '')).trim(),
      serverPort: parseInt(body.server_port !== undefined ? body.server_port : (existing.server_port || ''), 10) || protoDef.puertoDefault,
      serverUser: (body.server_user !== undefined ? body.server_user : (existing.server_user || '')).trim(),
      serverPass: (body.server_pass !== undefined ? body.server_pass : (existing.server_pass || '')).trim(),
      proxyIp: (body.proxy_ip !== undefined ? body.proxy_ip : (existing.proxy_ip || '')).trim(),
      proxyPort: parseInt(body.proxy_port !== undefined ? body.proxy_port : (existing.proxy_port || ''), 10) || undefined,
      sslPort: parseInt(body.ssl_port !== undefined ? body.ssl_port : (existing.ssl_port || ''), 10) || undefined,
      payload: body.payload !== undefined ? body.payload : (existing.payload || ''),
      sni: (body.sni !== undefined ? body.sni : (existing.sni || '')).trim(),
      slowdns: (body.slowdns !== undefined ? body.slowdns : (existing.slowdns || '')).trim(),
      slowchave: (body.slowchave !== undefined ? body.slowchave : (existing.slowchave || '')).trim(),
      nameserver: (body.nameserver !== undefined ? body.nameserver : (existing.nameserver || '')).trim(),
      udpServer: (body.udp_server !== undefined ? body.udp_server : (existing.udp_server || '')).trim(),
      udpPort: parseInt(body.udp_port !== undefined ? body.udp_port : (existing.udp_port || ''), 10) || undefined,
      udpAuth: (body.udp_auth !== undefined ? body.udp_auth : (existing.udp_auth || '')).trim(),
      udpObfs: (body.udp_obfs !== undefined ? body.udp_obfs : (existing.udp_obfs || '')).trim(),
      udpUp: (body.udp_up !== undefined ? body.udp_up : (existing.udp_up || '')).trim(),
      udpDown: (body.udp_down !== undefined ? body.udp_down : (existing.udp_down || '')).trim(),
      jsonV2ray,
      isV2ray: Boolean(tunnelType === 7),
      appVersionCode: 1,
      proteger: 1,
      pedirLogin: 0,
      bloquearRoot: body.bloquear_root !== undefined ? (body.bloquear_root ? 1 : 0) : existing.bloquear_root
    };

    const xml = buildAvgXml(fields);

    db.prepare(`
      UPDATE plantillas_avg SET
        nombre = ?, protocolo = ?, tunnel_type = ?, operador_id = ?, operador_nombre = ?, operador_bandera = ?,
        flag = ?, info = ?, file_msg = ?, server_ip = ?, server_port = ?, server_user = ?, server_pass = ?,
        proxy_ip = ?, proxy_port = ?, ssl_port = ?, payload = ?, sni = ?, slowdns = ?, slowchave = ?, nameserver = ?,
        udp_server = ?, udp_port = ?, udp_auth = ?, udp_obfs = ?, udp_up = ?, udp_down = ?,
        json_v2ray = ?, is_v2ray = ?, app_version_code = ?, proteger = ?, pedir_login = ?, bloquear_root = ?,
        contenido_xml = ?, notas = ?, activo = ?, actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(
      fields.nombre,
      protoDef.nombre,
      tunnelType,
      operadorId,
      opNombre,
      opBandera,
      fields.flag,
      fields.info,
      fields.fileMsg,
      fields.serverIp,
      fields.serverPort,
      fields.serverUser,
      fields.serverPass,
      fields.proxyIp,
      fields.proxyPort || 0,
      fields.sslPort || 0,
      fields.payload,
      fields.sni,
      fields.slowdns,
      fields.slowchave,
      fields.nameserver,
      fields.udpServer,
      fields.udpPort || 0,
      fields.udpAuth,
      fields.udpObfs,
      fields.udpUp,
      fields.udpDown,
      fields.jsonV2ray,
      fields.isV2ray ? 1 : 0,
      fields.appVersionCode,
      fields.proteger,
      fields.pedirLogin,
      fields.bloquearRoot,
      xml,
      body.notas !== undefined ? body.notas : existing.notas,
      body.activo !== undefined ? (body.activo ? 1 : 0) : existing.activo,
      id
    );

    return res.json({
      codigo: 0,
      mensaje: 'Plantilla .avg actualizada correctamente.',
      data: { id, warnings }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar plantilla: ' + err.message });
  }
});

adminAvgRouter.patch('/plantillas/:id/toggle-activo', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    const item = db.prepare('SELECT activo FROM plantillas_avg WHERE id = ?').get(id) as any;
    if (!item) return res.status(404).json({ codigo: 1, mensaje: 'Plantilla no encontrada.' });

    const newActivo = item.activo === 1 ? 0 : 1;
    db.prepare('UPDATE plantillas_avg SET activo = ?, actualizado_en = datetime("now", "localtime") WHERE id = ?').run(newActivo, id);

    return res.json({
      codigo: 0,
      mensaje: `Plantilla ${newActivo === 1 ? 'activada' : 'desactivada'} correctamente.`,
      data: { id, activo: newActivo }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al cambiar estado: ' + err.message });
  }
});

adminAvgRouter.delete('/plantillas/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    db.prepare('DELETE FROM plantillas_avg WHERE id = ?').run(id);

    return res.json({ codigo: 0, mensaje: 'Plantilla eliminada correctamente.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar plantilla: ' + err.message });
  }
});

// ==============================================================================
// 4. DESCARGA DIRECTA DE ARCHIVO .AVG
// ==============================================================================

adminAvgRouter.get('/plantillas/:id/descargar', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    const plantilla = db.prepare('SELECT * FROM plantillas_avg WHERE id = ?').get(id) as PlantillaAvgRow;
    if (!plantilla) {
      return res.status(404).json({ codigo: 1, mensaje: 'Plantilla no encontrada.' });
    }

    const cleanFilename = (plantilla.nombre || 'plantilla')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .slice(0, 32) + '.avg';

    res.setHeader('Content-Type', 'application/octet-stream; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFilename}"`);
    return res.send(plantilla.contenido_xml);
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al descargar archivo: ' + err.message });
  }
});

// ==============================================================================
// 5. IMPORTADOR DE UNO O MÚLTIPLES ARCHIVOS .AVG (XML PARSER)
// ==============================================================================

adminAvgRouter.post('/importar/analizar', requireAdminAuth, upload.array('archivos', 20), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const files = req.files as Express.Multer.File[];
    const directXmls = req.body.xmls ? (Array.isArray(req.body.xmls) ? req.body.xmls : [req.body.xmls]) : [];

    const xmlList: Array<{ filename: string; content: string }> = [];

    if (files && files.length > 0) {
      for (const f of files) {
        xmlList.push({
          filename: f.originalname || 'archivo.avg',
          content: f.buffer.toString('utf8')
        });
      }
    } else if (directXmls.length > 0) {
      directXmls.forEach((item: any, idx: number) => {
        if (typeof item === 'string') {
          xmlList.push({ filename: `archivo_${idx + 1}.avg`, content: item });
        } else if (item?.content) {
          xmlList.push({ filename: item.filename || `archivo_${idx + 1}.avg`, content: item.content });
        }
      });
    } else if (req.body.contenido_xml || req.body.xml) {
      xmlList.push({
        filename: req.body.nombre_archivo || 'archivo.avg',
        content: req.body.contenido_xml || req.body.xml
      });
    }

    if (xmlList.length === 0) {
      return res.status(400).json({ codigo: 1, mensaje: 'No se recibieron archivos .avg para analizar.' });
    }

    const operadores = db.prepare('SELECT id, nombre, bandera, pais_codigo FROM operadores_moviles WHERE activo = 1').all() as any[];

    const results = xmlList.map(item => {
      const parsed = parseAvgXml(item.content);
      let operadorSugerido: any = null;

      if (parsed.ok) {
        const textToSearch = `${item.filename} ${parsed.fields.nombre} ${parsed.fields.info} ${parsed.fields.fileMsg}`.toLowerCase();
        for (const op of operadores) {
          if (textToSearch.includes(op.nombre.toLowerCase())) {
            operadorSugerido = op;
            break;
          }
        }
      }

      return {
        filename: item.filename,
        parsed,
        operadorSugerido,
        valido: parsed.ok && parsed.warnings.filter(w => w.includes('obligatorio') || w.includes('incompatible')).length === 0
      };
    });

    const single = results.length === 1 ? results[0] : null;
    const singleParsed = single?.parsed;
    const singleFields = singleParsed?.fields;

    return res.json({
      codigo: 0,
      mensaje: `Se analizaron ${results.length} archivo(s) .avg.`,
      data: {
        total: results.length,
        validos: results.filter(r => r.parsed.ok).length,
        items: results,
        // Convenience fields for single-file import UI
        ...(single ? {
          nombre: singleFields?.nombre,
          protocolo: singleParsed?.protocoloNombre,
          tunnel_type: singleParsed?.tunnelType,
          flag: singleFields?.flag,
          info: singleFields?.info,
          file_msg: singleFields?.fileMsg,
          server_ip: singleFields?.serverIp,
          server_port: singleFields?.serverPort,
          server_user: singleFields?.serverUser,
          server_pass: singleFields?.serverPass,
          proxy_ip: singleFields?.proxyIp,
          proxy_port: singleFields?.proxyPort,
          payload: singleFields?.payload,
          sni: singleFields?.sni,
          slowdns: singleFields?.slowdns,
          slowchave: singleFields?.slowchave,
          nameserver: singleFields?.nameserver,
          udp_server: singleFields?.udpServer,
          udp_port: singleFields?.udpPort,
          udp_auth: singleFields?.udpAuth,
          udp_obfs: singleFields?.udpObfs,
          udp_up: singleFields?.udpUp,
          udp_down: singleFields?.udpDown,
          json_v2ray: singleFields?.jsonV2ray,
          validade_original: singleFields?.validade,
          advertencia: singleParsed?.warnings?.length ? singleParsed.warnings.join(' • ') : null
        } : {})
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al analizar archivos: ' + err.message });
  }
});

adminAvgRouter.post('/importar/guardar-lote', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const items = req.body.items;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ codigo: 1, mensaje: 'Lista de items vacía.' });
    }

    let insertados = 0;
    const errors: string[] = [];

    const insertStmt = db.prepare(`
      INSERT INTO plantillas_avg (
        nombre, protocolo, tunnel_type, operador_id, operador_nombre, operador_bandera,
        flag, info, file_msg, server_ip, server_port, server_user, server_pass,
        proxy_ip, proxy_port, ssl_port, payload, sni, slowdns, slowchave, nameserver,
        udp_server, udp_port, udp_auth, udp_obfs, udp_up, udp_down,
        json_v2ray, is_v2ray, app_version_code, proteger, pedir_login, bloquear_root,
        validade_original, contenido_xml, notas, activo, creado_por
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, 1, ?
      )
    `);

    const transaction = db.transaction(() => {
      for (const item of items) {
        const fields = item.fields as AvgTemplateFields;
        if (!fields) continue;

        const tunnelType = fields.tunnelType || 7;
        const protoDef = PROTOCOLOS_AVG[tunnelType] || PROTOCOLOS_AVG[7];

        let opId: number | null = item.operador_id ? parseInt(item.operador_id, 10) : null;
        let opNombre = '';
        let opBandera = '';

        if (opId) {
          const op = db.prepare('SELECT nombre, bandera FROM operadores_moviles WHERE id = ?').get(opId) as any;
          if (op) {
            opNombre = op.nombre;
            opBandera = op.bandera || '🇨🇴';
          }
        }

        const xml = buildAvgXml(fields);

        insertStmt.run(
          fields.nombre,
          protoDef.nombre,
          tunnelType,
          opId,
          opNombre,
          opBandera,
          fields.flag || 'co',
          fields.info || fields.nombre,
          fields.fileMsg || fields.nombre,
          fields.serverIp || '',
          fields.serverPort || protoDef.puertoDefault,
          fields.serverUser || '',
          fields.serverPass || '',
          fields.proxyIp || '',
          fields.proxyPort || 0,
          fields.sslPort || 0,
          fields.payload || '',
          fields.sni || '',
          fields.slowdns || '',
          fields.slowchave || '',
          fields.nameserver || '',
          fields.udpServer || '',
          fields.udpPort || 0,
          fields.udpAuth || '',
          fields.udpObfs || '',
          fields.udpUp || '',
          fields.udpDown || '',
          fields.jsonV2ray || '',
          fields.isV2ray ? 1 : 0,
          fields.appVersionCode ?? 1,
          fields.proteger ?? 1,
          fields.pedirLogin ?? 0,
          fields.bloquearRoot ?? 0,
          fields.validade || null,
          xml,
          item.notas || 'Importado via panel',
          req.admin?.usuario || 'admin'
        );
        insertados++;
      }
    });

    transaction();

    return res.json({
      codigo: 0,
      mensaje: `Se guardaron ${insertados} plantilla(s) .avg correctamente.`,
      data: { insertados, errors }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al guardar lote: ' + err.message });
  }
});

// ==============================================================================
// 6. ASOCIACIONES CON WALLPAPERS PREMIUM
// ==============================================================================

adminAvgRouter.get('/plantillas/:id/wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const db = getDb();

    const asocs = db.prepare(`
      SELECT pw.id, pw.wallpaper_id, pw.horas_duracion, w.nombre, w.url_imagen, w.categoria
      FROM plantillas_wallpapers pw
      INNER JOIN wallpapers w ON w.cod_wallpaper = pw.wallpaper_id
      WHERE pw.plantilla_id = ?
    `).all(id);

    return res.json({ codigo: 0, data: asocs });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.put('/plantillas/:id/wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { wallpapers } = req.body; // array de { wallpaper_id: n, horas_duracion: 24 }
    const db = getDb();

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM plantillas_wallpapers WHERE plantilla_id = ?').run(id);

      if (Array.isArray(wallpapers) && wallpapers.length > 0) {
        const ins = db.prepare(`
          INSERT INTO plantillas_wallpapers (plantilla_id, wallpaper_id, horas_duracion)
          VALUES (?, ?, ?)
        `);
        for (const w of wallpapers) {
          if (w.wallpaper_id) {
            ins.run(id, w.wallpaper_id, w.horas_duracion || 24);
          }
        }
      }
    });

    tx();

    return res.json({ codigo: 0, mensaje: 'Asociaciones con wallpapers actualizadas.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

// ==============================================================================
// 7. OPERADORES MÓVILES (CRUD COMPLETO)
// ==============================================================================

adminAvgRouter.get('/operadores', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const items = db.prepare(`
      SELECT 
        om.*,
        (SELECT COUNT(*) FROM plantillas_avg p WHERE p.operador_id = om.id) as total_plantillas
      FROM operadores_moviles om
      ORDER BY om.orden ASC, om.nombre ASC
    `).all();

    return res.json({ codigo: 0, data: items });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.post('/operadores', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { nombre, color = '#6366f1', icono = 'Radio', pais = 'Colombia', pais_codigo = 'CO', bandera = '🇨🇴', orden = 0 } = req.body;
    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre del operador es obligatorio.' });
    }

    const db = getDb();
    const result = db.prepare(`
      INSERT INTO operadores_moviles (nombre, color, icono, pais, pais_codigo, bandera, orden, activo)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(nombre.trim(), color, icono, pais, pais_codigo.toUpperCase(), bandera, orden);

    return res.status(201).json({
      codigo: 0,
      mensaje: 'Operador móvil creado correctamente.',
      data: { id: Number(result.lastInsertRowid) }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.put('/operadores/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { nombre, color, icono, pais, pais_codigo, bandera, orden, activo } = req.body;
    const db = getDb();

    db.prepare(`
      UPDATE operadores_moviles SET
        nombre = COALESCE(?, nombre),
        color = COALESCE(?, color),
        icono = COALESCE(?, icono),
        pais = COALESCE(?, pais),
        pais_codigo = COALESCE(?, pais_codigo),
        bandera = COALESCE(?, bandera),
        orden = COALESCE(?, orden),
        activo = COALESCE(?, activo)
      WHERE id = ?
    `).run(nombre, color, icono, pais, pais_codigo, bandera, orden, activo, id);

    return res.json({ codigo: 0, mensaje: 'Operador actualizado correctamente.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.delete('/operadores/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const db = getDb();
    db.prepare('DELETE FROM operadores_moviles WHERE id = ?').run(id);
    return res.json({ codigo: 0, mensaje: 'Operador eliminado correctamente.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

// ==============================================================================
// 8. CUENTAS GENERADAS Y NOTAS DEL BOT
// ==============================================================================

adminAvgRouter.get('/cuentas', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { q, estado, plantilla_id, page = '1', limit = '50' } = req.query;
    const db = getDb();

    let sql = `
      SELECT 
        cd.id,
        cd.device_uuid,
        cd.plantilla_id,
        cd.usuario,
        cd.expira_en,
        cd.estado,
        cd.creada_en,
        cd.provisionada_en,
        cd.error_mensaje,
        cd.ultimo_entregado_en,
        cd.veces_entregada,
        p.nombre as plantilla_nombre,
        p.protocolo,
        p.tunnel_type,
        p.operador_nombre,
        p.operador_bandera
      FROM cuentas_dispositivo cd
      LEFT JOIN plantillas_avg p ON p.id = cd.plantilla_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (estado && estado !== 'all') {
      sql += ' AND cd.estado = ?';
      params.push(estado);
    }

    if (plantilla_id && plantilla_id !== 'all') {
      sql += ' AND cd.plantilla_id = ?';
      params.push(parseInt(plantilla_id as string, 10));
    }

    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      sql += ' AND (cd.device_uuid LIKE ? OR cd.usuario LIKE ? OR p.nombre LIKE ?)';
      params.push(term, term, term);
    }

    sql += ' ORDER BY cd.id DESC';

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit as string, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const countSql = `SELECT COUNT(*) as count FROM (${sql}) as subq`;
    const totalFiltered = (db.prepare(countSql).get(...params) as any)?.count || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const items = db.prepare(sql).all(...params);

    const nowMs = Date.now();
    const enriched = items.map((c: any) => ({
      ...c,
      isExpired: c.expira_en <= nowMs,
      expiraEnIso: new Date(c.expira_en).toISOString()
    }));

    return res.json({
      codigo: 0,
      mensaje: 'Cuentas generadas obtenidas.',
      data: {
        items: enriched,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalFiltered,
          pages: Math.ceil(totalFiltered / limitNum)
        }
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.get('/bot-notes', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const row = db.prepare("SELECT valor FROM configuracion WHERE clave = 'notas_bot_cuentas'").get() as any;
    return res.json({
      codigo: 0,
      data: { notas: row?.valor || '' }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.put('/bot-notes', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { notas } = req.body;
    const db = getDb();
    db.prepare(`
      INSERT INTO configuracion (clave, valor, descripcion)
      VALUES ('notas_bot_cuentas', ?, 'Notas y especificación técnica sobre la integración futura del bot de Telegram')
      ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, actualizado_en = datetime('now', 'localtime')
    `).run(String(notas || ''));

    return res.json({ codigo: 0, mensaje: 'Notas del bot guardadas correctamente.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

adminAvgRouter.post('/test/simular-vencimiento-proximo', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { device_uuid, minutos_restantes = 30 } = req.body;
    if (!device_uuid) return res.status(400).json({ codigo: 1, mensaje: 'device_uuid es requerido.' });
    const db = getDb();
    const nuevaExpira = Date.now() + Number(minutos_restantes) * 60 * 1000;
    const info = db.prepare(`
      UPDATE cuentas_dispositivo 
      SET expira_en = ? 
      WHERE device_uuid = ? AND estado = 'activa'
    `).run(nuevaExpira, device_uuid);

    return res.json({
      codigo: 0,
      mensaje: `Se actualizaron ${info.changes} cuenta(s) del dispositivo a vencer en ${minutos_restantes} minutos.`,
      data: { expira_en: nuevaExpira, expira_en_iso: new Date(nuevaExpira).toISOString() }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: err.message });
  }
});

export default adminAvgRouter;
