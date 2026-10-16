import { Router, Response } from 'express';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import { testTelegramBot, isTelegramConfigured, getTelegramConfig } from '../services/telegramService';
import { getDb } from '../config/db';

const router = Router();

// GET /api/admin/telegram/config - Get current Telegram configuration
router.get('/config', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const config = getTelegramConfig();
  return res.json({
    codigo: 0,
    mensaje: 'Configuración de Telegram recuperada.',
    data: {
      botToken: config.token,
      chatId: config.chatId,
      storageMode: config.storageMode,
      configured: isTelegramConfigured()
    }
  });
});

// PUT /api/admin/telegram/config - Update Telegram configuration in database (SUPERADMIN ONLY)
router.put('/config', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para modificar la configuración del Bot de Telegram.'
    });
  }

  const { botToken, chatId, storageMode } = req.body;

  try {
    const db = getDb();
    const updateStmt = db.prepare(`
      INSERT INTO configuracion (clave, valor, actualizado_en)
      VALUES (?, ?, datetime('now', 'localtime'))
      ON CONFLICT(clave) DO UPDATE SET
        valor = excluded.valor,
        actualizado_en = datetime('now', 'localtime')
    `);

    db.transaction(() => {
      if (botToken !== undefined) {
        updateStmt.run('telegram_bot_token', String(botToken).trim());
      }
      if (chatId !== undefined) {
        updateStmt.run('telegram_chat_id', String(chatId).trim());
      }
      if (storageMode !== undefined) {
        updateStmt.run('telegram_storage_mode', storageMode === 'photo' ? 'photo' : 'document');
      }
    })();

    const updatedConfig = getTelegramConfig();
    return res.json({
      codigo: 0,
      mensaje: 'Configuración de Telegram actualizada con éxito.',
      data: {
        botToken: updatedConfig.token,
        chatId: updatedConfig.chatId,
        storageMode: updatedConfig.storageMode,
        configured: isTelegramConfigured()
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al guardar configuración de Telegram: ${err.message}` });
  }
});

// GET /api/admin/telegram/status - Status and bot validation
router.get('/status', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const tgConfig = getTelegramConfig();
  const configured = isTelegramConfigured();

  if (!configured) {
    return res.json({
      codigo: 0,
      mensaje: 'Telegram Bot no configurado o con valor de muestra.',
      data: {
        configured: false,
        storageMode: tgConfig.storageMode,
        chatIdConfigured: Boolean(tgConfig.chatId),
        note: 'Ingresa el Bot Token y Chat ID en la configuración para activar la sincronización con Telegram.'
      }
    });
  }

  const testResult = await testTelegramBot();

  return res.json({
    codigo: 0,
    mensaje: testResult.ok ? 'Conexión con Telegram Bot exitosa.' : 'Fallo en la comunicación con Telegram Bot.',
    data: {
      configured: true,
      botValid: testResult.ok,
      botInfo: testResult.botInfo,
      chatIdConfigured: Boolean(tgConfig.chatId),
      storageMode: tgConfig.storageMode,
      error: testResult.error
    }
  });
});

// POST /api/admin/telegram/test-ping - Send test message (SUPERADMIN ONLY)
router.post('/test-ping', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN puede enviar mensajes de prueba a Telegram.'
    });
  }

  const tgConfig = getTelegramConfig();

  if (!isTelegramConfigured()) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'Telegram Bot Token no está configurado.'
    });
  }

  const token = tgConfig.token;
  const chatId = req.body.chat_id || tgConfig.chatId;
  const threadId = req.body.thread_id;

  if (!chatId) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'Chat ID requerido para enviar mensaje de prueba.'
    });
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const payload: any = {
      chat_id: chatId,
      text: `🚀 *AVG WALLPAPERS - Prueba de Conexión*\n\nConexión exitosa desde el panel de administración a las ${new Date().toLocaleTimeString()}.\nAlmacenamiento: \`${tgConfig.storageMode}\`\n\n_Sistema listo para sincronización de wallpapers y temas._`,
      parse_mode: 'Markdown'
    };

    if (threadId) {
      payload.message_thread_id = parseInt(threadId, 10);
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data: any = await response.json();

    if (response.ok && data.ok) {
      return res.json({
        codigo: 0,
        mensaje: 'Mensaje de prueba enviado con éxito a Telegram.',
        data: data.result
      });
    }

    return res.status(400).json({
      codigo: 1,
      mensaje: `Telegram API error: ${data.description || 'Error desconocido'}`
    });
  } catch (err: any) {
    return res.status(500).json({
      codigo: 1,
      mensaje: `Fallo de red al conectar con Telegram: ${err.message}`
    });
  }
});

export default router;
