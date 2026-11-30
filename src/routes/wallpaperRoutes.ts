import { Router, Request, Response } from 'express';
import { getDb } from '../config/db';
import { validateSqlInjection, responseOk, responseError } from '../common/functions';
import * as telegramService from '../services/telegramService';
import { env } from '../config/env';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';

const router = Router();

// GET /api/Wallpapers - Get all wallpapers
router.get('/', (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const db = getDb();
    const category = req.query.category as string | undefined;
    
    let query = 'SELECT * FROM wallpapers WHERE activo = 1 ORDER BY cod_wallpaper DESC';
    let params: any[] = [];
    
    if (category && category !== 'all') {
      query = 'SELECT * FROM wallpapers WHERE activo = 1 AND categoria = ? ORDER BY cod_wallpaper DESC';
      params = [category];
    }
    
    const wallpapers = (db.prepare(query).all(...params) as any[]).map(w => ({
      ...w,
      profile_id: w.avg_profile_id || null,
    }));
    return responseOk(res, 'Wallpapers recuperados con éxito.', wallpapers);
  } catch (error: any) {
    console.error(`[${traceId}] Error in GET /api/Wallpapers:`, error);
    return responseError(res, 'Error al recuperar wallpapers.', 500, traceId, error.message);
  }
});

// GET /api/Wallpapers/categories - Get registered list of categories
router.get('/categories', (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const db = getDb();
    const categories = db.prepare('SELECT * FROM categorias WHERE activo = 1 ORDER BY orden ASC, nombre ASC').all();
    return responseOk(res, 'Categorías recuperadas con éxito.', categories);
  } catch (error: any) {
    console.error(`[${traceId}] Error in GET /api/Wallpapers/categories:`, error);
    return responseError(res, 'Error al recuperar categorías.', 500, traceId, error.message);
  }
});

// POST /api/Wallpapers/categories - Create category and Telegram forum topic
router.post('/categories', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const { nombre, chat_id } = req.body;
    if (!nombre) {
      return responseError(res, 'El nombre de la categoría es requerido.', 400, traceId);
    }

    const db = getDb();
    const existing = db.prepare('SELECT * FROM categorias WHERE nombre = ?').get(nombre);
    if (existing) {
      return responseError(res, `La categoría "${nombre}" ya existe en la base de datos.`, 400, traceId);
    }

    const tgConfig = telegramService.getTelegramConfig(chat_id);
    const targetChatId = chat_id || tgConfig.chatId;
    let messageThreadId = 0;

    if (!telegramService.isTelegramConfigured() || !targetChatId) {
      return responseError(
        res,
        'No se puede crear la categoría: El Bot Token o Chat ID de Telegram no están configurados. Por favor configúralos en el panel de administración antes de crear categorías.',
        400,
        traceId
      );
    }

    const tgResult = await telegramService.createForumTopic(nombre, targetChatId);
    if (!tgResult.success || !tgResult.messageThreadId) {
      return responseError(
        res,
        `No se pudo confirmar el tema en Telegram: "${tgResult.error || 'Error desconocido'}". Asegúrate de que el bot sea Administrador del Supergrupo y tenga la opción de Temas (Forum Topics) habilitada.`,
        400,
        traceId
      );
    }
    messageThreadId = tgResult.messageThreadId;

    const stmt = db.prepare(`
      INSERT INTO categorias (nombre, message_thread_id, chat_id, activo)
      VALUES (?, ?, ?, 1)
    `);
    const result = stmt.run(nombre, messageThreadId, targetChatId || '');

    const newCategory = {
      cod_categoria: result.lastInsertRowid,
      nombre,
      message_thread_id: messageThreadId,
      chat_id: targetChatId
    };

    return responseOk(res, 'Categoría creada con éxito.', newCategory, 201);
  } catch (error: any) {
    console.error(`[${traceId}] Error in POST /api/Wallpapers/categories:`, error);
    return responseError(res, 'Error al registrar la categoría.', 500, traceId, error.message);
  }
});

// POST /api/Wallpapers/:id/view - Explicit view tracking
router.post(['/:id/view', '/:id/vista'], (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const { id } = req.params;
    const db = getDb();
    
    db.prepare('UPDATE wallpapers SET vistas = vistas + 1 WHERE cod_wallpaper = ?').run(id);
    const row = db.prepare('SELECT cod_wallpaper, vistas FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!row) {
      return responseError(res, 'El wallpaper no existe.', 404, traceId);
    }
    
    return responseOk(res, 'Vista registrada.', row);
  } catch (error: any) {
    return responseError(res, 'Error al registrar vista.', 500, traceId, error.message);
  }
});

// GET /api/Wallpapers/:id - Get wallpaper details
router.get('/:id', (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const { id } = req.params;
    const db = getDb();
    
    db.prepare('UPDATE wallpapers SET vistas = vistas + 1 WHERE cod_wallpaper = ?').run(id);
    
    const wallpaper = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!wallpaper) {
      return responseError(res, 'El wallpaper no existe.', 404, traceId);
    }
    
    return responseOk(res, 'Wallpaper recuperado con éxito.', {
      ...wallpaper,
      profile_id: wallpaper.avg_profile_id || null,
    });
  } catch (error: any) {
    console.error(`[${traceId}] Error in GET /api/Wallpapers/:id:`, error);
    return responseError(res, 'Error al recuperar detalles del wallpaper.', 500, traceId, error.message);
  }
});

// POST /api/Wallpapers - Upload wallpaper (backward compatibility)
router.post('/', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  
  const sqlError = validateSqlInjection(req.body, res, traceId, ['imagen_base64', 'url_imagen']);
  if (sqlError) return;

  const { nombre, categoria, url_imagen, imagen_base64, es_premium, telegram_chat_id, telegram_thread_id } = req.body;

  if (!nombre || !categoria) {
    return responseError(res, 'El nombre y la categoría son requeridos.', 400, traceId);
  }

  try {
    const db = getDb();
    let finalImageUrl = url_imagen || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1080&q=80';
    let telegramFileId = '';
    let sentToTelegram = false;

    let targetChatId = telegram_chat_id;
    let threadNum = telegram_thread_id ? Number(telegram_thread_id) : undefined;
    
    try {
      const catRow = db.prepare('SELECT chat_id, message_thread_id FROM categorias WHERE nombre = ?').get(categoria) as any;
      if (catRow) {
        if (!targetChatId) targetChatId = catRow.chat_id;
        if (threadNum === undefined || isNaN(threadNum)) threadNum = catRow.message_thread_id;
      }
    } catch (err: any) {
      console.warn('Error fetching category routing details:', err.message);
    }

    if (imagen_base64) {
      try {
        let cleanBase64 = imagen_base64;
        let mimeType = 'image/jpeg';
        const matches = imagen_base64.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,(.+)$/);
        if (matches) {
          mimeType = matches[1];
          cleanBase64 = matches[2];
        }
        const buffer = Buffer.from(cleanBase64, 'base64');
        const caption = `🌅 *Nuevo Wallpaper AVG*\n\n📛 *Nombre:* ${nombre}\n📁 *Categoría:* #${categoria.replace(/[^a-zA-Z0-9]/g, '')}\n💎 *Tipo:* ${es_premium ? '🔒 Premium' : '🆓 Gratuito'}`;
        
        const tgRes = await telegramService.uploadWallpaperToTelegram(buffer, 'wallpaper.jpg', mimeType, caption, targetChatId, threadNum);
        if (tgRes.success && tgRes.fileId) {
          sentToTelegram = true;
          telegramFileId = tgRes.fileId;
        }
      } catch (tgError: any) {
        console.warn('Error al enviar foto a Telegram:', tgError.message);
      }
    }

    const premiumVal = es_premium ? 1 : 0;
    const stmt = db.prepare(`
       INSERT INTO wallpapers (nombre, categoria, url_imagen, telegram_file_id, es_premium)
       VALUES (?, ?, ?, ?, ?)
    `);
    const result = stmt.run(nombre, categoria, finalImageUrl, telegramFileId, premiumVal);
    const newId = result.lastInsertRowid;

    if (telegramFileId) {
      finalImageUrl = `/api/wallpapers/${newId}/image`;
      db.prepare('UPDATE wallpapers SET url_imagen = ? WHERE cod_wallpaper = ?').run(finalImageUrl, newId);
    }

    const newWallpaper = {
      cod_wallpaper: newId,
      nombre,
      categoria,
      url_imagen: finalImageUrl,
      telegram_file_id: telegramFileId,
      es_premium: premiumVal,
      sent_to_telegram: sentToTelegram
    };

    return responseOk(res, 'Wallpaper subido y registrado exitosamente.', newWallpaper, 201);
  } catch (error: any) {
    console.error(`[${traceId}] Error in POST /api/Wallpapers:`, error);
    return responseError(res, 'Error al guardar el wallpaper.', 500, traceId, error.message);
  }
});

// POST /api/Wallpapers/:id/unlock - Unlock / Download Increment
router.post('/:id/unlock', (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  try {
    const { id } = req.params;
    const db = getDb();
    
    const wallpaper = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id);
    if (!wallpaper) {
      return responseError(res, 'El wallpaper no existe.', 404, traceId);
    }
    
    db.prepare('UPDATE wallpapers SET descargas = descargas + 1 WHERE cod_wallpaper = ?').run(id);
    const updated = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id);
    return responseOk(res, 'Wallpaper desbloqueado/descargado con éxito.', updated);
  } catch (error: any) {
    console.error(`[${traceId}] Error in POST /api/Wallpapers/:id/unlock:`, error);
    return responseError(res, 'Error al registrar el desbloqueo del wallpaper.', 500, traceId, error.message);
  }
});

// DELETE /api/Wallpapers/:id - Delete wallpaper (SUPERADMIN ONLY)
router.delete('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  if (req.admin?.rol !== 'SUPERADMIN') {
    return responseError(res, 'Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar fondos de pantalla.', 403, traceId);
  }

  try {
    const { id } = req.params;
    const db = getDb();
    
    const wallpaper = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!wallpaper) {
      return responseError(res, 'El wallpaper no existe o ya fue eliminado.', 404, traceId);
    }
    
    db.transaction(() => {
      db.prepare('DELETE FROM cuentas_wallpapers WHERE wallpaper_id = ?').run(id);
      db.prepare('UPDATE cuentas_regalo SET wallpaper_id = NULL WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpaper_favoritos WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpaper_vistas WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpaper_descargas WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpapers WHERE cod_wallpaper = ?').run(id);
    })();

    return responseOk(res, `Wallpaper "${wallpaper.nombre}" eliminado con éxito.`, { cod_wallpaper: Number(id) });
  } catch (error: any) {
    console.error(`[${traceId}] Error in DELETE /api/Wallpapers/:id:`, error);
    return responseError(res, 'Error al eliminar wallpaper.', 500, traceId, error.message);
  }
});

export default router;
