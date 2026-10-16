import { Router, Request, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  createForumTopic,
  closeForumTopic,
  sendMessageToTopic,
  sendDocumentToTopic,
  getTelegramManualConfig,
  testTelegramForumGroup
} from '../services/telegramService';
import { publicApiRateLimiter } from '../middlewares/rateLimit';

export const publicManualRouter = Router();
export const adminManualRouter = Router();

// Helper to get deviceId from header or query
function getDeviceId(req: Request): string {
  const header = req.headers['x-device-id'] || req.headers['device-id'];
  if (header && typeof header === 'string') return header.trim();
  const query = req.query.device_id || req.body?.device_id;
  if (query && typeof query === 'string') return query.trim();
  return '';
}

function formatDate(date: Date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

// ==============================================================================
// 1. PUBLIC CLIENT ENDPOINTS (FLUTTER APP)
// ==============================================================================

/**
 * GET /api/public/files/manual-requests/manual-options
 * List wallpapers and configurations that require manual configuration (.dark a medida)
 */
publicManualRouter.get('/manual-options', publicApiRateLimiter, (_req: Request, res: Response) => {
  try {
    const db = getDb();

    // Configurations configured as manual
    const manualConfigs = db.prepare(`
      SELECT 
        cd.id,
        cd.nombre,
        cd.tipo_id,
        cd.operador_id,
        cd.notas,
        cd.tiempo_espera_horas,
        cd.es_manual,
        om.nombre as operador_nombre,
        om.bandera as operador_bandera,
        om.pais as operador_pais
      FROM configuraciones_dark cd
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      WHERE cd.es_manual = 1 AND cd.activo = 1
      ORDER BY cd.id DESC
    `).all();

    // Wallpapers linked to manual configs
    const manualWallpapers = db.prepare(`
      SELECT DISTINCT
        w.cod_wallpaper,
        w.nombre,
        w.categoria,
        w.url_imagen,
        cd.id as configuracion_id,
        cd.nombre as configuracion_nombre,
        cd.tiempo_espera_horas,
        om.nombre as operador_nombre,
        om.bandera as operador_bandera,
        om.pais as operador_pais
      FROM wallpapers w
      INNER JOIN configuraciones_wallpapers cw ON cw.wallpaper_id = w.cod_wallpaper
      INNER JOIN configuraciones_dark cd ON cd.id = cw.configuracion_id
      LEFT JOIN operadores_moviles om ON om.id = cd.operador_id
      WHERE cd.es_manual = 1 AND cd.activo = 1 AND w.activo = 1
      ORDER BY w.cod_wallpaper DESC
    `).all();

    // Active operators with countries
    const operadores = db.prepare(`
      SELECT id, nombre, color, icono, pais, pais_codigo, bandera 
      FROM operadores_moviles 
      WHERE activo = 1 
      ORDER BY orden ASC, nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Opciones de configuraciones manuales recuperadas.',
      data: {
        wallpapers: manualWallpapers,
        configuraciones: manualConfigs,
        operadores,
        aviso_espera: 'Por favor espere en el transcurso de 8 horas para que le den solución.',
        tiempo_espera_horas_default: 8,
        regla_solicitud: 'Solo se permite una (1) solicitud de archivo personalizada a la vez por dispositivo.'
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar opciones manuales: ' + err.message });
  }
});

/**
 * GET /api/public/files/manual-requests/active
 * Check if the user/device already has an active request and return its status & chat
 */
publicManualRouter.get('/active', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const deviceId = getDeviceId(req);
    if (!deviceId) {
      return res.status(400).json({ codigo: 1, mensaje: 'device_id es requerido.' });
    }

    const db = getDb();
    const active = db.prepare(`
      SELECT 
        sm.*,
        w.nombre as wallpaper_nombre,
        w.url_imagen as wallpaper_url_imagen,
        cd.nombre as configuracion_nombre,
        cd.tiempo_espera_horas,
        om.nombre as operador_nombre,
        om.bandera as operador_bandera,
        om.pais as operador_pais
      FROM solicitudes_manuales sm
      LEFT JOIN wallpapers w ON w.cod_wallpaper = sm.wallpaper_id
      LEFT JOIN configuraciones_dark cd ON cd.id = sm.configuracion_id
      LEFT JOIN operadores_moviles om ON om.id = sm.operador_id
      WHERE sm.device_id = ? AND sm.estado IN ('pendiente', 'en_proceso', 'entregado')
      ORDER BY sm.id DESC
      LIMIT 1
    `).get(deviceId) as any;

    if (!active) {
      return res.json({
        codigo: 0,
        mensaje: 'No hay solicitudes activas.',
        data: null
      });
    }

    // Get chat messages for active request
    const messages = db.prepare(`
      SELECT id, solicitud_id, remitente, mensaje, creado_en
      FROM mensajes_solicitud
      WHERE solicitud_id = ?
      ORDER BY id ASC
    `).all(active.id);

    return res.json({
      codigo: 0,
      mensaje: 'Solicitud activa recuperada.',
      data: {
        ...active,
        tiene_archivo_listo: Boolean(active.archivo_resultado && active.estado === 'entregado'),
        mensajes: messages,
        aviso_espera: `Por favor espere en el transcurso de ${active.tiempo_espera_horas || 8} horas para que le den solución.`
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar solicitud activa: ' + err.message });
  }
});

/**
 * POST /api/public/files/manual-requests
 * Submit a new manual request. Enforces ONLY 1 ACTIVE REQUEST AT A TIME PER DEVICE.
 */
publicManualRouter.post('/', publicApiRateLimiter, async (req: Request, res: Response) => {
  try {
    const {
      device_id,
      usuario_nombre,
      contacto,
      configuracion_id,
      wallpaper_id,
      operador_id,
      pais,
      bandera,
      detalles_usuario
    } = req.body;

    const deviceId = (device_id || getDeviceId(req) || '').trim();
    if (!deviceId) {
      return res.status(400).json({ codigo: 1, mensaje: 'El identificador del dispositivo (device_id) es requerido.' });
    }

    const db = getDb();

    // 1. Strict constraint: ONLY ONE ACTIVE REQUEST AT A TIME
    const existingActive = db.prepare(`
      SELECT id, estado, creado_en 
      FROM solicitudes_manuales 
      WHERE device_id = ? AND estado IN ('pendiente', 'en_proceso', 'entregado')
      LIMIT 1
    `).get(deviceId) as any;

    if (existingActive) {
      return res.status(409).json({
        codigo: 2,
        mensaje: 'Solo se permite una solicitud activa a la vez. Ya tienes una solicitud en proceso. Por favor espera a que te den solución y descargues tu archivo.',
        data: {
          solicitud_activa_id: existingActive.id,
          estado: existingActive.estado,
          creado_en: existingActive.creado_en
        }
      });
    }

    const cleanNombre = (usuario_nombre || 'Usuario').trim();
    const cleanContacto = (contacto || '').trim();
    const cleanDetalles = (detalles_usuario || '').trim();

    // Get linked details
    let configInfo: any = null;
    if (configuracion_id) {
      configInfo = db.prepare('SELECT id, nombre, tiempo_espera_horas FROM configuraciones_dark WHERE id = ?').get(configuracion_id);
    }

    let wallpaperInfo: any = null;
    if (wallpaper_id) {
      wallpaperInfo = db.prepare('SELECT cod_wallpaper, nombre FROM wallpapers WHERE cod_wallpaper = ?').get(wallpaper_id);
    }

    let operadorInfo: any = null;
    if (operador_id) {
      operadorInfo = db.prepare('SELECT id, nombre, pais, bandera FROM operadores_moviles WHERE id = ?').get(operador_id);
    }

    const finalPais = pais || operadorInfo?.pais || 'Colombia';
    const finalBandera = bandera || operadorInfo?.bandera || '🇨🇴';
    const waitHours = configInfo?.tiempo_espera_horas || 8;

    // 2. Insert record in SQLite
    const insertStmt = db.prepare(`
      INSERT INTO solicitudes_manuales (
        device_id, usuario_nombre, contacto, configuracion_id, wallpaper_id,
        operador_id, pais, bandera, detalles_usuario, estado
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')
    `);

    const result = insertStmt.run(
      deviceId,
      cleanNombre,
      cleanContacto,
      configuracion_id || null,
      wallpaper_id || null,
      operador_id || null,
      finalPais,
      finalBandera,
      cleanDetalles
    );

    const newId = Number(result.lastInsertRowid);

    // Initial message if user sent details
    if (cleanDetalles) {
      db.prepare(`
        INSERT INTO mensajes_solicitud (solicitud_id, remitente, mensaje)
        VALUES (?, 'usuario', ?)
      `).run(newId, cleanDetalles);
    }

    // 3. Create Telegram Forum Topic if Telegram is configured and enabled
    const tgConfig = getTelegramManualConfig();
    let topicId: number | null = null;
    let telegramError: string | null = null;

    if (tgConfig.enabled && tgConfig.token && tgConfig.chatId) {
      const topicName = `${cleanNombre} - ${formatDate()} (#${newId})`;
      const topicRes = await createForumTopic(topicName, tgConfig.chatId, tgConfig.token);

      if (topicRes.success && topicRes.messageThreadId) {
        topicId = topicRes.messageThreadId;

        // Update topic ID in record
        db.prepare('UPDATE solicitudes_manuales SET telegram_topic_id = ?, telegram_chat_id = ? WHERE id = ?')
          .run(topicId, tgConfig.chatId, newId);

        // Send rich formatted notification to Telegram topic
        const initialText = `📋 <b>Nueva Solicitud de Archivo .dark Manual</b>\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `👤 <b>Usuario:</b> ${cleanNombre}\n` +
          `📱 <b>Device ID:</b> <code>${deviceId}</code>\n` +
          `📞 <b>Contacto:</b> ${cleanContacto ? cleanContacto : 'No especificado'}\n` +
          `📶 <b>Operador:</b> ${finalBandera} ${operadorInfo ? operadorInfo.nombre : 'No especificado'} (${finalPais})\n` +
          `🖼️ <b>Wallpaper:</b> ${wallpaperInfo ? `${wallpaperInfo.nombre} (#${wallpaperInfo.cod_wallpaper})` : 'Solicitud directa'}\n` +
          `⚙️ <b>Configuración:</b> ${configInfo ? configInfo.nombre : 'Manual personalizada'}\n` +
          `⏳ <b>Tiempo Estimado:</b> ${waitHours} horas máximo\n` +
          (cleanDetalles ? `📝 <b>Detalles del usuario:</b>\n<i>"${cleanDetalles}"</i>\n` : '') +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `💬 <i>Los mensajes enviados aquí o en el panel administrativo se sincronizarán con el usuario.</i>`;

        await sendMessageToTopic(initialText, topicId, tgConfig.chatId, tgConfig.token);
      } else {
        telegramError = topicRes.error || 'No se pudo crear el tema en Telegram.';
      }
    }

    const createdRecord = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(newId) as any;

    return res.status(201).json({
      codigo: 0,
      mensaje: `Solicitud enviada con éxito. Por favor espera en el transcurso de ${waitHours} horas para que te den solución.`,
      data: {
        ...createdRecord,
        tiempo_espera_horas: waitHours,
        aviso_espera: `Por favor espere en el transcurso de ${waitHours} horas para que le den solución.`,
        telegram_topic_creado: Boolean(topicId),
        telegram_aviso: telegramError
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al crear solicitud manual: ' + err.message });
  }
});

/**
 * GET /api/public/files/manual-requests/:id/messages
 * Get message thread for a manual request (validating device_id)
 */
publicManualRouter.get('/:id/messages', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const deviceId = getDeviceId(req);

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });
    if (!deviceId) return res.status(400).json({ codigo: 1, mensaje: 'device_id es requerido.' });

    const db = getDb();
    const reqRow = db.prepare('SELECT id, device_id, estado FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow || reqRow.device_id !== deviceId) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada para este dispositivo.' });
    }

    const messages = db.prepare(`
      SELECT id, solicitud_id, remitente, mensaje, creado_en
      FROM mensajes_solicitud
      WHERE solicitud_id = ?
      ORDER BY id ASC
    `).all(id);

    return res.json({
      codigo: 0,
      mensaje: 'Mensajes recuperados.',
      data: messages
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar mensajes: ' + err.message });
  }
});

/**
 * POST /api/public/files/manual-requests/:id/message
 * User sends a message in the active request chat -> forwarded to Telegram topic
 */
publicManualRouter.post('/:id/message', publicApiRateLimiter, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { mensaje } = req.body;
    const deviceId = getDeviceId(req);

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });
    if (!mensaje || !String(mensaje).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El mensaje no puede estar vacío.' });
    }

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow || reqRow.device_id !== deviceId) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    if (reqRow.estado === 'completado' || reqRow.estado === 'cancelado') {
      return res.status(400).json({ codigo: 1, mensaje: 'Este chat ya ha sido cerrado porque la solicitud fue finalizada.' });
    }

    const cleanMsg = String(mensaje).trim();

    // 1. Save in SQLite
    const insertRes = db.prepare(`
      INSERT INTO mensajes_solicitud (solicitud_id, remitente, mensaje)
      VALUES (?, 'usuario', ?)
    `).run(id, cleanMsg);

    const msgId = Number(insertRes.lastInsertRowid);

    // 2. Forward to Telegram Topic if topic exists
    if (reqRow.telegram_topic_id) {
      const tgConfig = getTelegramManualConfig();
      const tgText = `👤 <b>${reqRow.usuario_nombre || 'Usuario'}:</b>\n${cleanMsg}`;
      sendMessageToTopic(tgText, reqRow.telegram_topic_id, reqRow.telegram_chat_id || tgConfig.chatId, tgConfig.token)
        .catch(err => console.warn('[ManualRequests] Error sending to Telegram topic:', err));
    }

    return res.json({
      codigo: 0,
      mensaje: 'Mensaje enviado.',
      data: {
        id: msgId,
        solicitud_id: id,
        remitente: 'usuario',
        mensaje: cleanMsg,
        creado_en: new Date().toISOString()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar mensaje: ' + err.message });
  }
});

/**
 * POST /api/public/files/manual-requests/:id/download-confirm
 * User downloads / confirms receipt of the file.
 * CLOSES the chat, sets status to 'completado', and closes the topic in Telegram!
 */
publicManualRouter.post('/:id/download-confirm', publicApiRateLimiter, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const deviceId = getDeviceId(req);

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow || reqRow.device_id !== deviceId) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    if (!reqRow.archivo_resultado) {
      return res.status(400).json({ codigo: 1, mensaje: 'Aún no se ha adjuntado un archivo para esta solicitud.' });
    }

    // Mark as completed and record download timestamp
    db.prepare(`
      UPDATE solicitudes_manuales 
      SET estado = 'completado', 
          descargado_en = datetime('now', 'localtime'),
          actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(id);

    // Notify Telegram topic and CLOSE the topic
    if (reqRow.telegram_topic_id) {
      const tgConfig = getTelegramManualConfig();
      const chatId = reqRow.telegram_chat_id || tgConfig.chatId;
      const finishText = `🎉 <b>Descarga Confirmada por el Usuario</b>\n` +
        `━━━━━━━━━━━━━━━━━━━━━━\n` +
        `El usuario <b>${reqRow.usuario_nombre}</b> ha descargado su archivo personalizado exitosamente.\n` +
        `La solicitud ha sido finalizada y el tema se cerrará automáticamente.`;

      sendMessageToTopic(finishText, reqRow.telegram_topic_id, chatId, tgConfig.token)
        .then(() => {
          return closeForumTopic(reqRow.telegram_topic_id, chatId, tgConfig.token);
        })
        .catch(err => console.warn('[ManualRequests] Error closing Telegram topic:', err));
    }

    return res.json({
      codigo: 0,
      mensaje: '¡Archivo descargado con éxito! Tu solicitud ha sido finalizada y el chat ha sido cerrado.',
      data: {
        id,
        estado: 'completado',
        archivo_nombre: reqRow.archivo_nombre || 'configuracion_personalizada.dark',
        archivo_resultado: reqRow.archivo_resultado,
        descargado_en: new Date().toISOString()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al confirmar descarga: ' + err.message });
  }
});

/**
 * GET /api/public/files/manual-requests/:id/download
 * Download the raw .dark file content directly
 */
publicManualRouter.get('/:id/download', publicApiRateLimiter, (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const deviceId = getDeviceId(req);

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow || (deviceId && reqRow.device_id !== deviceId)) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    if (!reqRow.archivo_resultado) {
      return res.status(404).json({ codigo: 1, mensaje: 'No hay archivo adjunto en esta solicitud.' });
    }

    const filename = reqRow.archivo_nombre || `config_manual_${id}.dark`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(reqRow.archivo_resultado);
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al descargar archivo: ' + err.message });
  }
});

// ==============================================================================
// 2. ADMIN MANAGEMENT ENDPOINTS (PANEL DE ADMINISTRACIÓN)
// ==============================================================================

/**
 * GET /api/admin/files/manual-requests
 * List manual requests with pagination and filters
 */
adminManualRouter.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { estado, q, page = '1', limit = '25' } = req.query;
    const db = getDb();

    // Summary counts
    const counts = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as pendientes,
        SUM(CASE WHEN estado = 'en_proceso' THEN 1 ELSE 0 END) as en_proceso,
        SUM(CASE WHEN estado = 'entregado' THEN 1 ELSE 0 END) as entregados,
        SUM(CASE WHEN estado = 'completado' THEN 1 ELSE 0 END) as completados
      FROM solicitudes_manuales
    `).get() as any;

    let sql = `
      SELECT 
        sm.*,
        w.nombre as wallpaper_nombre,
        w.url_imagen as wallpaper_url_imagen,
        cd.nombre as configuracion_nombre,
        om.nombre as operador_nombre,
        om.bandera as operador_bandera,
        om.pais as operador_pais,
        (SELECT COUNT(*) FROM mensajes_solicitud ms WHERE ms.solicitud_id = sm.id) as total_mensajes
      FROM solicitudes_manuales sm
      LEFT JOIN wallpapers w ON w.cod_wallpaper = sm.wallpaper_id
      LEFT JOIN configuraciones_dark cd ON cd.id = sm.configuracion_id
      LEFT JOIN operadores_moviles om ON om.id = sm.operador_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (estado && estado !== 'all') {
      sql += ' AND sm.estado = ?';
      params.push(String(estado));
    }

    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      sql += ' AND (sm.usuario_nombre LIKE ? OR sm.device_id LIKE ? OR sm.contacto LIKE ? OR sm.detalles_usuario LIKE ?)';
      params.push(term, term, term, term);
    }

    sql += " ORDER BY CASE WHEN sm.estado = 'pendiente' THEN 1 WHEN sm.estado = 'en_proceso' THEN 2 WHEN sm.estado = 'entregado' THEN 3 ELSE 4 END ASC, sm.id DESC";

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit as string, 10) || 25));
    const offset = (pageNum - 1) * limitNum;

    const countSql = `SELECT COUNT(*) as count FROM (${sql})`;
    const totalFiltered = (db.prepare(countSql).get(...params) as any)?.count || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const items = db.prepare(sql).all(...params);

    return res.json({
      codigo: 0,
      mensaje: 'Solicitudes manuales recuperadas.',
      data: {
        summary: {
          total: counts?.total || 0,
          pendientes: counts?.pendientes || 0,
          en_proceso: counts?.en_proceso || 0,
          entregados: counts?.entregados || 0,
          completados: counts?.completados || 0
        },
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalFiltered,
          pages: Math.ceil(totalFiltered / limitNum)
        },
        items
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar solicitudes manuales: ' + err.message });
  }
});

/**
 * GET /api/admin/files/telegram-settings
 * Get current Telegram Manual Requests settings
 */
adminManualRouter.get('/telegram-settings', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
  try {
    const tgConfig = getTelegramManualConfig();
    return res.json({
      codigo: 0,
      mensaje: 'Ajustes de Telegram recuperados.',
      data: {
        token: tgConfig.token || '',
        hasToken: Boolean(tgConfig.token),
        chatId: tgConfig.chatId,
        enabled: tgConfig.enabled
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar ajustes: ' + err.message });
  }
});

/**
 * PUT /api/admin/files/telegram-settings
 * Update Telegram Manual Requests settings
 */
adminManualRouter.put('/telegram-settings', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { token, chatId, enabled } = req.body;
    const db = getDb();

    if (token !== undefined && typeof token === 'string') {
      const cleanToken = token.trim();
      if (cleanToken !== '' && !cleanToken.startsWith('••••')) {
        db.prepare(`
          INSERT INTO configuracion (clave, valor, descripcion)
          VALUES ('telegram_manual_bot_token', ?, 'Token de Telegram para solicitudes manuales')
          ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor
        `).run(cleanToken);
      }
    }

    if (chatId !== undefined && typeof chatId === 'string') {
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('telegram_manual_chat_id', ?, 'ID del supergrupo con Temas/Foros para solicitudes manuales')
        ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor
      `).run(chatId.trim());
    }

    if (enabled !== undefined) {
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('telegram_manual_enabled', ?, 'Crear tema en Telegram para cada solicitud manual')
        ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor
      `).run(enabled ? 'true' : 'false');
    }

    return res.json({
      codigo: 0,
      mensaje: 'Ajustes de Telegram actualizados exitosamente.'
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al guardar ajustes: ' + err.message });
  }
});

/**
 * POST /api/admin/files/telegram-settings/test
 * Test Telegram bot credentials and check if Supergroup has Topics enabled
 */
adminManualRouter.post('/telegram-settings/test', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { token, chatId } = req.body;
    const testRes = await testTelegramForumGroup(token, chatId);
    return res.json({
      codigo: testRes.ok ? 0 : 1,
      mensaje: testRes.ok ? '¡Conexión exitosa con el Bot y Grupo de Telegram!' : (testRes.error || 'Fallo en la prueba de conexión.'),
      data: testRes
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al probar conexión: ' + err.message });
  }
});

/**
 * GET /api/admin/files/manual-requests/:id
 * Get full request details with chat messages
 */
adminManualRouter.get('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });

    const db = getDb();
    const item = db.prepare(`
      SELECT 
        sm.*,
        w.nombre as wallpaper_nombre,
        w.url_imagen as wallpaper_url_imagen,
        cd.nombre as configuracion_nombre,
        cd.tiempo_espera_horas,
        om.nombre as operador_nombre,
        om.bandera as operador_bandera,
        om.pais as operador_pais
      FROM solicitudes_manuales sm
      LEFT JOIN wallpapers w ON w.cod_wallpaper = sm.wallpaper_id
      LEFT JOIN configuraciones_dark cd ON cd.id = sm.configuracion_id
      LEFT JOIN operadores_moviles om ON om.id = sm.operador_id
      WHERE sm.id = ?
    `).get(id) as any;

    if (!item) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud manual no encontrada.' });
    }

    const messages = db.prepare(`
      SELECT id, solicitud_id, remitente, mensaje, creado_en
      FROM mensajes_solicitud
      WHERE solicitud_id = ?
      ORDER BY id ASC
    `).all(id);

    return res.json({
      codigo: 0,
      mensaje: 'Detalles de solicitud recuperados.',
      data: {
        ...item,
        mensajes: messages
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar solicitud: ' + err.message });
  }
});

/**
 * POST /api/admin/files/manual-requests/:id/message
 * Admin sends a message in the chat -> forwarded to Telegram topic
 */
adminManualRouter.post('/:id/message', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { mensaje } = req.body;

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });
    if (!mensaje || !String(mensaje).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El mensaje no puede estar vacío.' });
    }

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    const cleanMsg = String(mensaje).trim();

    // Insert in DB
    const ins = db.prepare(`
      INSERT INTO mensajes_solicitud (solicitud_id, remitente, mensaje)
      VALUES (?, 'admin', ?)
    `).run(id, cleanMsg);

    // Update status to en_proceso if it was pendiente
    if (reqRow.estado === 'pendiente') {
      db.prepare(`UPDATE solicitudes_manuales SET estado = 'en_proceso', actualizado_en = datetime('now', 'localtime') WHERE id = ?`).run(id);
    }

    // Forward to Telegram Topic
    if (reqRow.telegram_topic_id) {
      const tgConfig = getTelegramManualConfig();
      const tgText = `🛡️ <b>Administrador:</b>\n${cleanMsg}`;
      sendMessageToTopic(tgText, reqRow.telegram_topic_id, reqRow.telegram_chat_id || tgConfig.chatId, tgConfig.token)
        .catch(err => console.warn('[ManualRequests] Error sending admin message to Telegram:', err));
    }

    return res.json({
      codigo: 0,
      mensaje: 'Mensaje enviado exitosamente.',
      data: {
        id: Number(ins.lastInsertRowid),
        solicitud_id: id,
        remitente: 'admin',
        mensaje: cleanMsg,
        creado_en: new Date().toISOString()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar mensaje del administrador: ' + err.message });
  }
});

/**
 * POST /api/admin/files/manual-requests/:id/deliver
 * Admin attaches the custom .dark file and marks as 'entregado'.
 * Sends document to Telegram topic.
 */
adminManualRouter.post('/:id/deliver', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { archivo_resultado, archivo_nombre, notas_admin } = req.body;

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });
    if (!archivo_resultado || !String(archivo_resultado).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El contenido del archivo .dark es requerido.' });
    }

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    const cleanContent = String(archivo_resultado).trim();
    const cleanFilename = (archivo_nombre || `config_${reqRow.usuario_nombre.replace(/\s+/g, '_')}_${id}.dark`).trim();
    const cleanNotas = (notas_admin || '').trim();

    // Update DB
    db.prepare(`
      UPDATE solicitudes_manuales
      SET archivo_resultado = ?,
          archivo_nombre = ?,
          notas_admin = ?,
          estado = 'entregado',
          entregado_en = datetime('now', 'localtime'),
          actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(cleanContent, cleanFilename, cleanNotas, id);

    // Save automated delivery message in chat
    const deliverNotice = cleanNotas
      ? `✅ Tu archivo personalizado ha sido generado y adjuntado:\n"${cleanFilename}"\n\nNotas del administrador: ${cleanNotas}\n\nYa puedes presionar en "Descargar Archivo" para importarlo.`
      : `✅ Tu archivo personalizado ha sido generado y adjuntado:\n"${cleanFilename}"\n\nYa puedes presionar en "Descargar Archivo" para importarlo.`;

    db.prepare(`
      INSERT INTO mensajes_solicitud (solicitud_id, remitente, mensaje)
      VALUES (?, 'admin', ?)
    `).run(id, deliverNotice);

    // Send Document & Notice to Telegram Topic
    if (reqRow.telegram_topic_id) {
      const tgConfig = getTelegramManualConfig();
      const chatId = reqRow.telegram_chat_id || tgConfig.chatId;

      const caption = `✅ <b>Archivo .dark Entregado</b>\n📁 <code>${cleanFilename}</code>\n` +
        `👤 <b>Usuario:</b> ${reqRow.usuario_nombre}\n` +
        (cleanNotas ? `📝 <i>"${cleanNotas}"</i>\n` : '') +
        `El usuario ya puede descargarlo en la aplicación.`;

      sendDocumentToTopic(cleanContent, cleanFilename, caption, reqRow.telegram_topic_id, chatId, tgConfig.token)
        .catch(err => {
          console.warn('[ManualRequests] Error uploading doc to Telegram topic:', err);
          // Fallback to text message
          sendMessageToTopic(caption, reqRow.telegram_topic_id, chatId, tgConfig.token);
        });
    }

    return res.json({
      codigo: 0,
      mensaje: '¡Archivo entregado con éxito al usuario!',
      data: {
        id,
        estado: 'entregado',
        archivo_nombre: cleanFilename,
        entregado_en: new Date().toISOString()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al entregar archivo: ' + err.message });
  }
});

/**
 * POST /api/admin/files/manual-requests/:id/close
 * Admin manually closes / cancels a request and closes the Telegram topic
 */
adminManualRouter.post('/:id/close', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { motivo, estado = 'completado' } = req.body;

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de solicitud no válido.' });

    const db = getDb();
    const reqRow = db.prepare('SELECT * FROM solicitudes_manuales WHERE id = ?').get(id) as any;
    if (!reqRow) {
      return res.status(404).json({ codigo: 1, mensaje: 'Solicitud no encontrada.' });
    }

    const finalState = estado === 'cancelado' ? 'cancelado' : 'completado';

    db.prepare(`
      UPDATE solicitudes_manuales
      SET estado = ?,
          actualizado_en = datetime('now', 'localtime')
      WHERE id = ?
    `).run(finalState, id);

    if (motivo) {
      db.prepare(`
        INSERT INTO mensajes_solicitud (solicitud_id, remitente, mensaje)
        VALUES (?, 'admin', ?)
      `).run(id, `🔒 Solicitud ${finalState}: ${motivo}`);
    }

    // Close topic in Telegram
    if (reqRow.telegram_topic_id) {
      const tgConfig = getTelegramManualConfig();
      const chatId = reqRow.telegram_chat_id || tgConfig.chatId;
      const text = `🔒 <b>Solicitud ${finalState.toUpperCase()}</b>\n` +
        `👤 <b>Usuario:</b> ${reqRow.usuario_nombre}\n` +
        (motivo ? `📝 <b>Motivo:</b> ${motivo}\n` : '') +
        `El tema quedará cerrado.`;

      sendMessageToTopic(text, reqRow.telegram_topic_id, chatId, tgConfig.token)
        .then(() => closeForumTopic(reqRow.telegram_topic_id, chatId, tgConfig.token))
        .catch(err => console.warn('[ManualRequests] Error closing Telegram topic:', err));
    }

    return res.json({
      codigo: 0,
      mensaje: `Solicitud marcada como ${finalState} y tema cerrado.`,
      data: { id, estado: finalState }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al cerrar solicitud: ' + err.message });
  }
});
