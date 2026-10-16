import { Router, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  createForumTopic,
  editForumTopic,
  deleteForumTopic,
  getTelegramConfig,
  isTelegramConfigured,
  syncTopicsFromTelegram
} from '../services/telegramService';
import { env } from '../config/env';

const router = Router();

// POST /api/admin/categories/sync-telegram - Disabled to prevent reviving deleted topics
router.post('/sync-telegram', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const categories = db.prepare('SELECT * FROM categorias ORDER BY orden ASC, nombre ASC').all();
    return res.json({
      codigo: 0,
      mensaje: 'Las categorías se administran y vinculan directamente desde el panel.',
      data: {
        categories,
        stats: { syncedWallpapers: 0, syncedAccounts: 0, totalFound: 0 }
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar categorías: ' + err.message });
  }
});

// GET /api/admin/categories - List categories with wallpaper count
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const categories = db.prepare(`
      SELECT 
        c.*,
        u.nombre as creador_nombre,
        u.rol as creador_rol,
        COUNT(w.cod_wallpaper) as total_wallpapers,
        COALESCE(SUM(CASE WHEN w.activo = 1 THEN 1 ELSE 0 END), 0) as active_wallpapers,
        COALESCE(SUM(CASE WHEN w.es_premium = 0 THEN 1 ELSE 0 END), 0) as free_wallpapers,
        COALESCE(SUM(CASE WHEN w.es_premium = 1 THEN 1 ELSE 0 END), 0) as premium_wallpapers
      FROM categorias c
      LEFT JOIN usuarios_admin u ON (u.usuario = c.creada_por OR u.id = c.usuario_id)
      LEFT JOIN wallpapers w ON (w.categoria = c.nombre OR LOWER(TRIM(w.categoria)) = LOWER(TRIM(c.nombre)))
      GROUP BY c.cod_categoria
      ORDER BY c.orden ASC, c.nombre ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Categorías recuperadas con éxito.',
      data: categories
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar categorías.' });
  }
});

// POST /api/admin/categories - Create category and forum topic in Telegram with confirmation
router.post('/', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { nombre, descripcion, icono, orden, chat_id, sync_telegram } = req.body;

  if (!nombre || nombre.trim() === '') {
    return res.status(400).json({ codigo: 1, mensaje: 'El nombre de la categoría es requerido.' });
  }

  try {
    const db = getDb();
    const trimmedName = nombre.trim();

    const existing = db.prepare('SELECT cod_categoria FROM categorias WHERE nombre = ?').get(trimmedName);
    if (existing) {
      return res.status(400).json({ codigo: 1, mensaje: `La categoría "${trimmedName}" ya existe en la base de datos.` });
    }

    const tgConfig = getTelegramConfig(chat_id);
    const targetChatId = chat_id || tgConfig.chatId || '';

    // Telegram topic creation is 100% MANDATORY before registering category
    if (!isTelegramConfigured() || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'No se puede registrar la categoría: Telegram no está configurado. Configura el Bot Token y el Chat ID en la sección "Telegram" antes de crear categorías.'
      });
    }

    const tgResult = await createForumTopic(trimmedName, targetChatId);
    if (!tgResult.success || !tgResult.messageThreadId) {
      let advice = '';
      if (tgResult.error?.includes('the chat is not a forum')) {
        advice = ' El chat no tiene activados los "Temas" (Forum Topics) o es un canal. En Telegram, ve a Ajustes del Grupo > Tipo y activa "Temas".';
      } else if (tgResult.error?.includes('not enough rights') || tgResult.error?.includes('admin')) {
        advice = ' Asegúrate de que el Bot sea Administrador del Supergrupo con permisos para gestionar temas.';
      }
      return res.status(400).json({
        codigo: 1,
        mensaje: `No se pudo registrar la categoría en el sistema porque Telegram rechazó la creación del tema: "${tgResult.error || 'Fallo desconocido'}".${advice}`
      });
    }

    const messageThreadId = tgResult.messageThreadId;
    const telegramSynced = true;

    const stmt = db.prepare(`
      INSERT INTO categorias (nombre, descripcion, icono, orden, chat_id, message_thread_id, activo, creada_por, usuario_id)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    const creatorUser = req.admin?.usuario || 'admin';
    const creatorId = req.admin?.id || null;

    const result = stmt.run(
      trimmedName,
      descripcion || '',
      icono || 'Sparkles',
      orden !== undefined ? parseInt(orden, 10) : 0,
      targetChatId,
      messageThreadId,
      creatorUser,
      creatorId
    );

    const newCategory = {
      cod_categoria: result.lastInsertRowid,
      nombre: trimmedName,
      descripcion: descripcion || '',
      icono: icono || 'Sparkles',
      orden: orden || 0,
      chat_id: targetChatId,
      message_thread_id: messageThreadId,
      creada_por: creatorUser,
      usuario_id: creatorId,
      telegramSynced
    };

    return res.status(201).json({
      codigo: 0,
      mensaje: telegramSynced
        ? `Categoría creada exitosamente y tema #${messageThreadId} confirmado en Telegram.`
        : 'Categoría creada exitosamente.',
      data: newCategory
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al crear categoría: ${err.message}` });
  }
});

// POST /api/admin/categories/:id/sync-telegram - Create or re-sync Telegram forum topic for existing category
router.post('/:id/sync-telegram', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const cat = db.prepare('SELECT * FROM categorias WHERE cod_categoria = ?').get(id) as any;
    if (!cat) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría no encontrada.' });
    }

    const tgConfig = getTelegramConfig(cat.chat_id);
    const targetChatId = cat.chat_id || tgConfig.chatId;

    if (!isTelegramConfigured() || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Telegram no está configurado. Ingrese el Bot Token y Chat ID en la pestaña Telegram.'
      });
    }

    const tgResult = await createForumTopic(cat.nombre, targetChatId);
    if (!tgResult.success || !tgResult.messageThreadId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: `Error al crear tema en Telegram: ${tgResult.error}. Asegúrate de que el bot sea administrador del grupo y que tenga la opción de Temas activada.`
      });
    }

    db.prepare('UPDATE categorias SET message_thread_id = ?, chat_id = ? WHERE cod_categoria = ?')
      .run(tgResult.messageThreadId, targetChatId, id);

    const updated = db.prepare('SELECT * FROM categorias WHERE cod_categoria = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: `Tema sincronizado con éxito en Telegram (Topic #${tgResult.messageThreadId}).`,
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al sincronizar con Telegram: ${err.message}` });
  }
});

// PUT /api/admin/categories/:id - Update category with Telegram topic rename & permission check
router.put('/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, icono, orden, chat_id, message_thread_id, activo } = req.body;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM categorias WHERE cod_categoria = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría no encontrada.' });
    }

    const trimmedNewName = nombre !== undefined ? String(nombre).trim() : undefined;
    const isRenaming = trimmedNewName !== undefined && trimmedNewName !== '' && trimmedNewName !== existing.nombre;

    // Strict Permission: ONLY SUPERADMIN can rename categories
    if (isRenaming && req.admin?.rol !== 'SUPERADMIN') {
      return res.status(403).json({
        codigo: 1,
        mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para cambiar el nombre de las categorías.'
      });
    }

    let telegramRenameMsg = '';

    // If name changed, update associated wallpapers & Telegram Forum Topic
    if (isRenaming) {
      const duplicate = db.prepare('SELECT cod_categoria FROM categorias WHERE nombre = ? AND cod_categoria != ?')
        .get(trimmedNewName, id);
      if (duplicate) {
        return res.status(400).json({
          codigo: 1,
          mensaje: `Ya existe otra categoría con el nombre "${trimmedNewName}".`
        });
      }

      // 1. Cascade update wallpapers category name
      db.prepare('UPDATE wallpapers SET categoria = ? WHERE categoria = ?').run(trimmedNewName, existing.nombre);

      // 2. Synchronize rename in Telegram supergroup if topic exists
      const tgConfig = getTelegramConfig(chat_id || existing.chat_id);
      const targetChatId = chat_id || existing.chat_id || tgConfig.chatId;
      const targetThreadId = message_thread_id !== undefined ? message_thread_id : existing.message_thread_id;

      if (targetThreadId && Number(targetThreadId) > 0) {
        const tgEditResult = await editForumTopic(trimmedNewName!, targetChatId, targetThreadId);
        if (tgEditResult.success) {
          telegramRenameMsg = ` y tema #${targetThreadId} renombrado en Telegram.`;
        } else {
          telegramRenameMsg = ` (Nota: No se pudo renombrar en Telegram: ${tgEditResult.error || 'error desconocido'}).`;
        }
      }
    }

    db.prepare(`
      UPDATE categorias SET
        nombre = COALESCE(?, nombre),
        descripcion = COALESCE(?, descripcion),
        icono = COALESCE(?, icono),
        orden = COALESCE(?, orden),
        chat_id = COALESCE(?, chat_id),
        message_thread_id = COALESCE(?, message_thread_id),
        activo = COALESCE(?, activo)
      WHERE cod_categoria = ?
    `).run(
      trimmedNewName !== undefined ? trimmedNewName : existing.nombre,
      descripcion !== undefined ? descripcion : existing.descripcion,
      icono !== undefined ? icono : existing.icono,
      orden !== undefined ? parseInt(orden, 10) : existing.orden,
      chat_id !== undefined ? chat_id : existing.chat_id,
      message_thread_id !== undefined ? parseInt(message_thread_id, 10) : existing.message_thread_id,
      activo !== undefined ? (activo ? 1 : 0) : existing.activo,
      id
    );

    const updated = db.prepare('SELECT * FROM categorias WHERE cod_categoria = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: `Categoría actualizada con éxito${telegramRenameMsg}`,
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al actualizar categoría: ${err.message}` });
  }
});

// DELETE /api/admin/categories/:id - Delete category (SUPERADMIN ONLY)
router.delete('/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  // Strict Permission: ONLY SUPERADMIN can delete categories
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar categorías.'
    });
  }

  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM categorias WHERE cod_categoria = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría no encontrada.' });
    }

    // Check wallpapers in this category
    const wallsCount = db.prepare('SELECT COUNT(*) as count FROM wallpapers WHERE categoria = ?').get(existing.nombre) as { count: number };
    if (wallsCount.count > 0) {
      // Reassign to 'General' to prevent orphaned foreign records
      db.prepare("UPDATE wallpapers SET categoria = 'General' WHERE categoria = ?").run(existing.nombre);
    }

    // Try deleting Telegram Forum Topic if exists
    let tgMsg = '';
    if (existing.message_thread_id && Number(existing.message_thread_id) > 0) {
      const tgConfig = getTelegramConfig(existing.chat_id);
      const targetChatId = existing.chat_id || tgConfig.chatId;
      const tgDel = await deleteForumTopic(targetChatId, existing.message_thread_id);
      if (tgDel.success) {
        tgMsg = ` y tema #${existing.message_thread_id} eliminado de Telegram.`;
      }
    }

    db.prepare('DELETE FROM categorias WHERE cod_categoria = ?').run(id);

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_CATEGORIA', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Categoría eliminada: "${existing.nombre}". Reasignados ${wallsCount.count} fondos.`);

    return res.json({
      codigo: 0,
      mensaje: `Categoría "${existing.nombre}" eliminada exitosamente${wallsCount.count > 0 ? ` (Se reasignaron ${wallsCount.count} fondos a 'General')` : ''}${tgMsg}`,
      data: { id: Number(id), nombre: existing.nombre }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al eliminar categoría: ${err.message}` });
  }
});

export default router;
