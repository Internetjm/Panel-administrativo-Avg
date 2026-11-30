import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  createForumTopic,
  closeForumTopic,
  sendMessageToTopic,
  sendPhotoToTopic,
  getTelegramManualConfig,
  testTelegramForumGroup,
  escapeHtml
} from '../services/telegramService';

export const soporteRoutes = Router();
export const adminSoporteRouter = Router();

// Configure Multer for single screenshot image upload (up to 15MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});

// Helper to save image buffer to disk
function saveImageLocally(buffer: Buffer, mimeType: string): { filename: string; url: string } {
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const filename = `soporte_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
  const uploadDir = path.join(process.cwd(), 'data', 'uploads', 'soporte');

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const filePath = path.join(uploadDir, filename);
  fs.writeFileSync(filePath, buffer);
  return {
    filename,
    url: `/api/Soporte/imagenes/${filename}`
  };
}

// ============================================================================
// PUBLIC MOBILE ENDPOINTS (FLUTTER APP)
// ============================================================================

/**
 * GET /api/Soporte/imagenes/:filename
 * Serve uploaded support screenshot images
 */
soporteRoutes.get('/imagenes/:filename', (req: Request, res: Response) => {
  const { filename } = req.params;
  const safeFilename = path.basename(filename);
  const filePath = path.join(process.cwd(), 'data', 'uploads', 'soporte', safeFilename);

  if (fs.existsSync(filePath)) {
    return res.sendFile(filePath);
  }
  return res.status(404).json({ codigo: 1, mensaje: 'Imagen no encontrada.' });
});

/**
 * POST /api/Soporte/Reporte (Also aliases /ReportarError and /ReportarErrorUser)
 * Main endpoint: User sends issue report with description and single image.
 * Uses device_id directly (no user registration needed) and creates a topic in Telegram.
 */
soporteRoutes.post(
  ['/Reporte', '/ReportarError', '/ReportarErrorUser', '/reporte', '/crear', '/report', '/enviar', '/'],
  upload.any(),
  async (req: Request, res: Response) => {
    try {
      // 1. Extract Device ID from headers or body (no username requested)
      let deviceId = (
        req.body.device_id ||
        req.body.idDevice ||
        req.body.deviceId ||
        req.body.id_dispositivo ||
        req.body.dispositivo_id ||
        req.body.hardware_id ||
        req.headers['x-device-id'] ||
        req.headers['device-id'] ||
        ''
      ).toString().trim();

      if (!deviceId) {
        deviceId = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      }

      // 2. Extract description (only description is required from user)
      const descripcion = (
        req.body.descripcion ||
        req.body.mensaje ||
        req.body.description ||
        req.body.detalle ||
        req.body.error ||
        ''
      ).toString().trim();

      if (!descripcion) {
        return res.status(400).json({
          codigo: 1,
          mensaje: 'Por favor describe el inconveniente o consulta que presentas.'
        });
      }

      // 3. Process single image (from multipart upload or base64)
      let imageBuffer: Buffer | null = null;
      let imageMimeType = 'image/jpeg';
      let imageUrl = '';
      let imageFilename = '';

      // Grab file if uploaded (single image)
      let file: Express.Multer.File | undefined = req.file;
      if (!file && Array.isArray((req as any).files) && (req as any).files.length > 0) {
        file = (req as any).files[0];
      }

      if (file) {
        imageBuffer = file.buffer;
        imageMimeType = file.mimetype || 'image/jpeg';
        const saved = saveImageLocally(imageBuffer, imageMimeType);
        imageUrl = saved.url;
        imageFilename = saved.filename;
      } else if (req.body.screenshot || req.body.imagen || req.body.image || req.body.foto || req.body.file) {
        const raw = (req.body.screenshot || req.body.imagen || req.body.image || req.body.foto || req.body.file).toString().trim();
        if (raw.includes('base64,')) {
          const parts = raw.split('base64,');
          if (parts[0].includes('png')) imageMimeType = 'image/png';
          else if (parts[0].includes('webp')) imageMimeType = 'image/webp';
          imageBuffer = Buffer.from(parts[1], 'base64');
          const saved = saveImageLocally(imageBuffer, imageMimeType);
          imageUrl = saved.url;
          imageFilename = saved.filename;
        } else if (raw.startsWith('http://') || raw.startsWith('https://')) {
          imageUrl = raw;
        }
      }

      const db = getDb();
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString();
      const userAgent = (req.headers['user-agent'] || '').toString();

      // 4. Save ticket in database
      const insertStmt = db.prepare(`
        INSERT INTO reportes_soporte (device_id, descripcion, imagen_url, estado, ip, user_agent)
        VALUES (?, ?, ?, 'pendiente', ?, ?)
      `);
      const info = insertStmt.run(deviceId, descripcion, imageUrl || null, ip, userAgent);
      const newId = Number(info.lastInsertRowid);

      // 5. Insert initial message in chat thread
      db.prepare(`
        INSERT INTO mensajes_soporte (reporte_id, remitente, mensaje, imagen_url)
        VALUES (?, 'usuario', ?, ?)
      `).run(newId, descripcion, imageUrl || null);

      // 6. Create Telegram Forum Topic using device_id as topic title
      const tgConfig = getTelegramManualConfig();
      let topicId: number | null = null;
      let telegramError: string | null = null;

      if (tgConfig.enabled && tgConfig.token && tgConfig.chatId) {
        // Name topic strictly with device_id (truncated to max 120 chars for Telegram)
        const cleanDev = deviceId.trim();
        const topicName = cleanDev.length <= 120 ? cleanDev : cleanDev.slice(0, 115) + '...';

        const topicRes = await createForumTopic(topicName, tgConfig.chatId, tgConfig.token);
        if (topicRes.success && topicRes.messageThreadId) {
          topicId = topicRes.messageThreadId;

          // Save topic ID in ticket
          db.prepare('UPDATE reportes_soporte SET telegram_topic_id = ?, telegram_chat_id = ? WHERE id = ?').run(
            topicId,
            tgConfig.chatId,
            newId
          );

          // Telegram Caption
          const caption =
            `🚨 <b>Nuevo Reporte de Soporte Técnico</b>\n\n` +
            `📱 <b>Dispositivo:</b> <code>${escapeHtml(deviceId)}</code>\n` +
            `🆔 <b>Ticket ID:</b> #${newId}\n` +
            `💬 <b>Descripción del problema:</b>\n${escapeHtml(descripcion)}\n\n` +
            `🕐 <b>Fecha:</b> ${new Date().toLocaleString()}\n` +
            `📌 <b>Estado:</b> 🟡 Pendiente de atención`;

          if (imageBuffer) {
            await sendPhotoToTopic(imageBuffer, imageFilename, imageMimeType, caption, topicId, tgConfig.chatId, tgConfig.token);
          } else {
            await sendMessageToTopic(caption, topicId, tgConfig.chatId, tgConfig.token);
          }
        } else {
          telegramError = topicRes.error || 'No se pudo crear el tema en Telegram.';
        }
      }

      // Return clean response
      return res.status(200).json({
        codigo: 0,
        mensaje: 'Reporte de soporte enviado con éxito. Un administrador te responderá a la brevedad.',
        data: {
          id: newId,
          device_id: deviceId,
          descripcion,
          imagen_url: imageUrl || null,
          telegram_topic_id: topicId,
          estado: 'pendiente',
          creado_en: new Date().toISOString(),
          telegram_aviso: telegramError
        }
      });
    } catch (err: any) {
      console.error('[SoporteRoutes] Error al crear reporte:', err);
      return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar reporte de soporte: ' + err.message });
    }
  }
);

/**
 * GET /api/Soporte/Conversacion
 * Get latest active ticket and chat messages for a specific device_id
 */
soporteRoutes.get(['/Conversacion', '/conversacion', '/chat'], (req: Request, res: Response) => {
  try {
    const deviceId = (
      req.query.device_id ||
      req.query.deviceId ||
      req.headers['x-device-id'] ||
      req.headers['device-id'] ||
      ''
    ).toString().trim();

    if (!deviceId) {
      return res.status(400).json({ codigo: 1, mensaje: 'device_id requerido' });
    }

    const db = getDb();
    const active = db.prepare(`
      SELECT * FROM reportes_soporte
      WHERE device_id = ?
      ORDER BY id DESC
      LIMIT 1
    `).get(deviceId) as any;

    if (!active) {
      return res.json({
        codigo: 0,
        mensaje: 'No hay tickets de soporte activos para este dispositivo.',
        data: null
      });
    }

    const messages = db.prepare(`
      SELECT id, reporte_id, remitente, mensaje, imagen_url, creado_en
      FROM mensajes_soporte
      WHERE reporte_id = ?
      ORDER BY id ASC
    `).all(active.id);

    return res.json({
      codigo: 0,
      mensaje: 'Conversación de soporte recuperada.',
      data: {
        ...active,
        mensajes: messages
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar conversación: ' + err.message });
  }
});

/**
 * POST /api/Soporte/Mensaje
 * User sends a follow-up message in the chat thread
 */
soporteRoutes.post(
  ['/Mensaje', '/mensaje', '/chat/mensaje'],
  upload.single('imagen'),
  async (req: Request, res: Response) => {
    try {
      const deviceId = (
        req.body.device_id ||
        req.body.idDevice ||
        req.body.deviceId ||
        req.headers['x-device-id'] ||
        req.headers['device-id'] ||
        ''
      ).toString().trim();

      const mensaje = (req.body.mensaje || req.body.texto || '').toString().trim();

      if (!deviceId) {
        return res.status(400).json({ codigo: 1, mensaje: 'device_id requerido.' });
      }
      if (!mensaje && !req.file) {
        return res.status(400).json({ codigo: 1, mensaje: 'El mensaje no puede estar vacío.' });
      }

      const db = getDb();
      const ticket = db.prepare(`
        SELECT * FROM reportes_soporte
        WHERE device_id = ?
        ORDER BY id DESC
        LIMIT 1
      `).get(deviceId) as any;

      if (!ticket) {
        return res.status(404).json({ codigo: 1, mensaje: 'No hay ticket activo para este dispositivo.' });
      }

      let imageUrl = '';
      let imageBuffer: Buffer | null = null;
      let imageMimeType = 'image/jpeg';
      let imageFilename = '';

      if (req.file) {
        imageBuffer = req.file.buffer;
        imageMimeType = req.file.mimetype || 'image/jpeg';
        const saved = saveImageLocally(imageBuffer, imageMimeType);
        imageUrl = saved.url;
        imageFilename = saved.filename;
      }

      // Insert message
      const info = db.prepare(`
        INSERT INTO mensajes_soporte (reporte_id, remitente, mensaje, imagen_url)
        VALUES (?, 'usuario', ?, ?)
      `).run(ticket.id, mensaje, imageUrl || null);

      const msgId = Number(info.lastInsertRowid);

      // Forward to Telegram topic thread
      const tgConfig = getTelegramManualConfig();
      if (tgConfig.enabled && tgConfig.token && tgConfig.chatId && ticket.telegram_topic_id) {
        const textFormatted = `📱 <b>Usuario (${escapeHtml(deviceId.slice(-6))}):</b>\n${escapeHtml(mensaje || '(Imagen adjunta)')}`;
        if (imageBuffer) {
          await sendPhotoToTopic(imageBuffer, imageFilename, imageMimeType, textFormatted, ticket.telegram_topic_id, tgConfig.chatId, tgConfig.token);
        } else {
          await sendMessageToTopic(textFormatted, ticket.telegram_topic_id, tgConfig.chatId, tgConfig.token);
        }
      }

      return res.status(200).json({
        codigo: 0,
        mensaje: 'Mensaje enviado con éxito.',
        data: {
          id: msgId,
          reporte_id: ticket.id,
          remitente: 'usuario',
          mensaje,
          imagen_url: imageUrl || null,
          creado_en: new Date().toISOString()
        }
      });
    } catch (err: any) {
      return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar mensaje: ' + err.message });
    }
  }
);

// ============================================================================
// ADMIN ENDPOINTS (WEB PANEL WORKSPACE)
// ============================================================================

/**
 * GET /api/admin/soporte/reportes
 * List all support tickets with filtering and counts
 */
adminSoporteRouter.get('/reportes', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { estado, q, page = '1', limit = '50' } = req.query;
    const db = getDb();

    // Summary counts
    const counts = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END) as pendientes,
        SUM(CASE WHEN estado = 'en_atencion' THEN 1 ELSE 0 END) as en_atencion,
        SUM(CASE WHEN estado = 'resuelto' THEN 1 ELSE 0 END) as resueltos,
        SUM(CASE WHEN estado = 'cerrado' THEN 1 ELSE 0 END) as cerrados
      FROM reportes_soporte
    `).get() as any;

    let sql = `
      SELECT 
        rs.*,
        (SELECT COUNT(*) FROM mensajes_soporte ms WHERE ms.reporte_id = rs.id) as total_mensajes,
        (SELECT mensaje FROM mensajes_soporte ms WHERE ms.reporte_id = rs.id ORDER BY ms.id DESC LIMIT 1) as ultimo_mensaje,
        (SELECT creado_en FROM mensajes_soporte ms WHERE ms.reporte_id = rs.id ORDER BY ms.id DESC LIMIT 1) as ultimo_mensaje_fecha
      FROM reportes_soporte rs
      WHERE 1=1
    `;
    const params: any[] = [];

    if (estado && estado !== 'all') {
      sql += ' AND rs.estado = ?';
      params.push(String(estado));
    }

    if (q && String(q).trim()) {
      const term = `%${String(q).trim()}%`;
      sql += ' AND (rs.device_id LIKE ? OR rs.descripcion LIKE ?)';
      params.push(term, term);
    }

    sql += " ORDER BY CASE WHEN rs.estado = 'pendiente' THEN 1 WHEN rs.estado = 'en_atencion' THEN 2 WHEN rs.estado = 'resuelto' THEN 3 ELSE 4 END ASC, rs.id DESC";

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit as string, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    const countSql = `SELECT COUNT(*) as count FROM (${sql}) as subq`;
    const totalFiltered = (db.prepare(countSql).get(...params) as any)?.count || 0;

    sql += ` LIMIT ${limitNum} OFFSET ${offset}`;
    const items = db.prepare(sql).all(...params);

    return res.json({
      codigo: 0,
      mensaje: 'Reportes de soporte recuperados.',
      data: {
        summary: {
          total: counts?.total || 0,
          pendientes: counts?.pendientes || 0,
          en_atencion: counts?.en_atencion || 0,
          resueltos: counts?.resueltos || 0,
          cerrados: counts?.cerrados || 0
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
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar reportes: ' + err.message });
  }
});

/**
 * GET /api/admin/soporte/reportes/:id
 * Get full support report details with chat messages
 */
adminSoporteRouter.get('/reportes/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de reporte no válido.' });

    const db = getDb();
    const item = db.prepare('SELECT * FROM reportes_soporte WHERE id = ?').get(id) as any;
    if (!item) {
      return res.status(404).json({ codigo: 1, mensaje: 'Reporte de soporte no encontrado.' });
    }

    const messages = db.prepare(`
      SELECT id, reporte_id, remitente, mensaje, imagen_url, creado_en
      FROM mensajes_soporte
      WHERE reporte_id = ?
      ORDER BY id ASC
    `).all(id);

    return res.json({
      codigo: 0,
      mensaje: 'Detalles del reporte recuperados.',
      data: {
        ...item,
        mensajes: messages
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al recuperar reporte: ' + err.message });
  }
});

/**
 * POST /api/admin/soporte/reportes/:id/mensaje
 * Admin replies in the support chat -> forwarded to Telegram topic thread
 */
adminSoporteRouter.post('/reportes/:id/mensaje', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { mensaje } = req.body;

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID de reporte no válido.' });
    if (!mensaje || !String(mensaje).trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El mensaje no puede estar vacío.' });
    }

    const db = getDb();
    const ticket = db.prepare('SELECT * FROM reportes_soporte WHERE id = ?').get(id) as any;
    if (!ticket) {
      return res.status(404).json({ codigo: 1, mensaje: 'Reporte de soporte no encontrado.' });
    }

    // Save message
    const cleanMsg = String(mensaje).trim();
    const info = db.prepare(`
      INSERT INTO mensajes_soporte (reporte_id, remitente, mensaje)
      VALUES (?, 'admin', ?)
    `).run(id, cleanMsg);

    // Update status to en_atencion if pending
    if (ticket.estado === 'pendiente') {
      db.prepare("UPDATE reportes_soporte SET estado = 'en_atencion', actualizado_en = datetime('now', 'localtime') WHERE id = ?").run(id);
    }

    // Forward to Telegram topic thread
    const tgConfig = getTelegramManualConfig();
    let sentToTelegram = false;
    if (tgConfig.enabled && tgConfig.token && tgConfig.chatId && ticket.telegram_topic_id) {
      const textFormatted = `🛡️ <b>Soporte AVG (Admin):</b>\n${escapeHtml(cleanMsg)}`;
      const tgRes = await sendMessageToTopic(textFormatted, ticket.telegram_topic_id, tgConfig.chatId, tgConfig.token);
      sentToTelegram = Boolean(tgRes.success);
    }

    return res.json({
      codigo: 0,
      mensaje: 'Respuesta de soporte enviada con éxito.',
      data: {
        id: Number(info.lastInsertRowid),
        reporte_id: id,
        remitente: 'admin',
        mensaje: cleanMsg,
        telegram_enviado: sentToTelegram,
        creado_en: new Date().toISOString()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar mensaje de soporte: ' + err.message });
  }
});

/**
 * PUT /api/admin/soporte/reportes/:id/estado
 * Update ticket status
 */
adminSoporteRouter.put('/reportes/:id/estado', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { estado } = req.body;
    const allowed = ['pendiente', 'en_atencion', 'resuelto', 'cerrado'];

    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });
    if (!allowed.includes(estado)) {
      return res.status(400).json({ codigo: 1, mensaje: 'Estado no válido.' });
    }

    const db = getDb();
    db.prepare("UPDATE reportes_soporte SET estado = ?, actualizado_en = datetime('now', 'localtime') WHERE id = ?").run(estado, id);

    return res.json({ codigo: 0, mensaje: 'Estado actualizado correctamente.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar estado: ' + err.message });
  }
});

/**
 * POST /api/admin/soporte/reportes/:id/cerrar
 * Close ticket and close topic in Telegram
 */
adminSoporteRouter.post('/reportes/:id/cerrar', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ codigo: 1, mensaje: 'ID no válido.' });

    const db = getDb();
    const ticket = db.prepare('SELECT * FROM reportes_soporte WHERE id = ?').get(id) as any;
    if (!ticket) {
      return res.status(404).json({ codigo: 1, mensaje: 'Reporte no encontrado.' });
    }

    db.prepare("UPDATE reportes_soporte SET estado = 'resuelto', actualizado_en = datetime('now', 'localtime') WHERE id = ?").run(id);

    // Send closing message to Telegram and close topic
    const tgConfig = getTelegramManualConfig();
    if (tgConfig.enabled && tgConfig.token && tgConfig.chatId && ticket.telegram_topic_id) {
      await sendMessageToTopic('🔒 <b>Caso de soporte marcado como RESUELTO por el equipo de administración.</b>', ticket.telegram_topic_id, tgConfig.chatId, tgConfig.token);
      await closeForumTopic(ticket.telegram_topic_id, tgConfig.chatId, tgConfig.token);
    }

    return res.json({ codigo: 0, mensaje: 'Reporte de soporte resuelto y tema cerrado en Telegram con éxito.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al cerrar reporte: ' + err.message });
  }
});

/**
 * GET /api/admin/soporte/telegram-settings
 * Get current Telegram Support Bot & Group settings
 */
adminSoporteRouter.get('/telegram-settings', requireAdminAuth, (_req: AuthenticatedRequest, res: Response) => {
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
 * PUT /api/admin/soporte/telegram-settings
 * Update Telegram Support Bot & Group settings
 */
adminSoporteRouter.put('/telegram-settings', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { token, chatId, enabled } = req.body;
    const db = getDb();

    if (token !== undefined && typeof token === 'string') {
      const cleanToken = token.trim();
      if (cleanToken !== '' && !cleanToken.startsWith('••••')) {
        db.prepare(`
          INSERT INTO configuracion (clave, valor, descripcion)
          VALUES ('telegram_manual_bot_token', ?, 'Token de Telegram para soporte y reportes')
          ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor
        `).run(cleanToken);
      }
    }

    if (chatId !== undefined && typeof chatId === 'string') {
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('telegram_manual_chat_id', ?, 'ID del supergrupo con Temas/Foros para soporte y reportes')
        ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor
      `).run(chatId.trim());
    }

    if (enabled !== undefined) {
      db.prepare(`
        INSERT INTO configuracion (clave, valor, descripcion)
        VALUES ('telegram_manual_enabled', ?, 'Crear tema en Telegram para cada reporte de soporte')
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
 * POST /api/admin/soporte/telegram-settings/test
 * Test Telegram bot credentials and check if Supergroup has Topics enabled
 */
adminSoporteRouter.post('/telegram-settings/test', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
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

export default soporteRoutes;
