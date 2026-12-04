import { Router, Response } from 'express';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  getTelegramAccountsConfig,
  testTelegramAccountsBot,
  createAccountsForumTopic,
  editAccountsForumTopic,
  deleteAccountsForumTopic,
  publishAccountToTelegramTopic
} from '../services/telegramService';

const router = Router();

// ==============================================================================
// 1. STATS OVERVIEW FOR ACCOUNTS & REWARDS
// ==============================================================================
router.get('/stats', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const totalAccounts = (db.prepare('SELECT COUNT(*) as count FROM cuentas_regalo WHERE activo = 1').get() as any)?.count || 0;
    const availableAccounts = (db.prepare("SELECT COUNT(*) as count FROM cuentas_regalo WHERE activo = 1 AND (total_entregas < limite_entregas AND estado != 'AGOTADA' AND estado != 'ENTREGADA')").get() as any)?.count || 0;
    const deliveredAccounts = (db.prepare("SELECT COUNT(*) as count FROM cuentas_regalo WHERE activo = 1 AND (total_entregas >= limite_entregas OR estado = 'AGOTADA' OR estado = 'ENTREGADA')").get() as any)?.count || 0;
    const totalCategories = (db.prepare('SELECT COUNT(*) as count FROM categorias_cuentas WHERE activo = 1').get() as any)?.count || 0;
    const totalDeliveries = (db.prepare('SELECT COUNT(*) as count FROM historial_entregas_cuentas').get() as any)?.count || 0;
    const premiumWallpapers = (db.prepare('SELECT COUNT(*) as count FROM wallpapers WHERE es_premium = 1 AND activo = 1').get() as any)?.count || 0;
    const totalEntregasCount = (db.prepare('SELECT COALESCE(SUM(total_entregas), 0) as count FROM cuentas_regalo WHERE activo = 1').get() as any)?.count || 0;
    const totalCupos = (db.prepare('SELECT COALESCE(SUM(limite_entregas), 0) as count FROM cuentas_regalo WHERE activo = 1').get() as any)?.count || 0;

    return res.json({
      codigo: 0,
      mensaje: 'Estadísticas de cuentas obtenidas.',
      data: {
        totalAccounts,
        availableAccounts,
        deliveredAccounts,
        totalCategories,
        totalDeliveries,
        premiumWallpapers,
        totalEntregasCount,
        totalCupos
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener estadísticas de cuentas: ' + err.message });
  }
});

// ==============================================================================
// 1.1 TELEGRAM CONFIGURATION & STATUS FOR ACCOUNTS SUPERGROUP
// ==============================================================================
router.get('/telegram/config', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const config = getTelegramAccountsConfig();
    const testResult = await testTelegramAccountsBot();
    return res.json({
      codigo: 0,
      mensaje: 'Configuración de Telegram para cuentas recuperada.',
      data: {
        botToken: config.token,
        chatId: config.chatId,
        syncActive: config.active,
        configured: Boolean(config.token && config.token !== '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN'),
        botValid: testResult.ok,
        botInfo: testResult.botInfo,
        chatInfo: testResult.chatInfo,
        isForum: testResult.isForum,
        error: testResult.error
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener config de Telegram para cuentas: ' + err.message });
  }
});

router.put('/telegram/config', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { botToken, chatId, syncActive } = req.body;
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
        updateStmt.run('telegram_accounts_bot_token', String(botToken).trim());
      }
      if (chatId !== undefined) {
        updateStmt.run('telegram_accounts_chat_id', String(chatId).trim());
      }
      if (syncActive !== undefined) {
        updateStmt.run('telegram_accounts_sync_active', syncActive ? 'true' : 'false');
      }
    })();

    const config = getTelegramAccountsConfig();
    const testResult = await testTelegramAccountsBot();

    return res.json({
      codigo: 0,
      mensaje: 'Configuración del Supergrupo de Telegram para Cuentas guardada con éxito.',
      data: {
        botToken: config.token,
        chatId: config.chatId,
        syncActive: config.active,
        configured: Boolean(config.token),
        botValid: testResult.ok,
        botInfo: testResult.botInfo,
        chatInfo: testResult.chatInfo,
        isForum: testResult.isForum,
        error: testResult.error
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al guardar configuración de Telegram para cuentas: ' + err.message });
  }
});

router.post('/telegram/test-ping', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const config = getTelegramAccountsConfig(req.body.chat_id);
    if (!config.token || config.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
      return res.status(400).json({ codigo: 1, mensaje: 'Bot Token de Telegram no configurado para cuentas.' });
    }
    const targetChatId = req.body.chat_id || config.chatId;
    if (!targetChatId) {
      return res.status(400).json({ codigo: 1, mensaje: 'Chat ID del Supergrupo de Cuentas no configurado.' });
    }

    const payload: any = {
      chat_id: targetChatId,
      text: `🎁 *AVG PREMIOS & CUENTAS - Verificación de Supergrupo*\n\n✅ Conexión exitosa desde el Panel de Administración.\n🕒 Hora: ${new Date().toLocaleTimeString('es-ES')}\n\n_El Supergrupo está listo para alojar temas/categorías (NETFLIX, SPOTIFY, etc.) y registrar cuentas automáticamente._`,
      parse_mode: 'Markdown'
    };
    if (req.body.thread_id) {
      payload.message_thread_id = parseInt(req.body.thread_id, 10);
    }

    const resp = await fetch(`https://api.telegram.org/bot${config.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data: any = await resp.json();
    if (!resp.ok || !data.ok) {
      return res.status(400).json({
        codigo: 1,
        mensaje: `Error de Telegram API al enviar mensaje: ${data.description || 'Fallo desconocido'}`
      });
    }

    // Verify chat type and forum capabilities
    let isForum = false;
    let chatTitle = '';
    let chatType = '';
    try {
      const chatRes = await fetch(`https://api.telegram.org/bot${config.token}/getChat?chat_id=${targetChatId}`);
      const chatData: any = await chatRes.json();
      if (chatRes.ok && chatData.ok) {
        isForum = Boolean(chatData.result?.is_forum);
        chatTitle = chatData.result?.title || '';
        chatType = chatData.result?.type || '';
      }
    } catch (_) {}

    if (chatType === 'channel') {
      return res.json({
        codigo: 0,
        mensaje: `Mensaje enviado al canal "${chatTitle}", pero ATENCIÓN: Es un Canal, no un Supergrupo. Para crear categorías (NETFLIX, SPOTIFY...), debes usar un Supergrupo con la opción "Temas" activada.`,
        data: data.result,
        warning: true,
        isForum: false
      });
    } else if (!isForum) {
      return res.json({
        codigo: 0,
        mensaje: `Mensaje enviado al grupo "${chatTitle}", pero ATENCIÓN: La opción de "Temas" (Topics) está desactivada en este grupo. Ve a Ajustes del Grupo en Telegram y activa "Temas" para que el bot pueda crear categorías.`,
        data: data.result,
        warning: true,
        isForum: false
      });
    }

    return res.json({
      codigo: 0,
      mensaje: `¡Mensaje enviado con éxito al Supergrupo "${chatTitle}"! Temas (Topics) verificados y activos para crear categorías.`,
      data: data.result,
      isForum: true
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al enviar mensaje de prueba: ' + err.message });
  }
});

// ==============================================================================
// 2. CATEGORÍAS DE CUENTAS (TEMAS / FORUM TOPICS EN EL SUPERGRUPO DE TELEGRAM)
// ==============================================================================
router.get('/categories', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const categories = db.prepare(`
      SELECT 
        c.*,
        (SELECT COUNT(*) FROM cuentas_regalo cr WHERE cr.categoria_cuenta_id = c.id AND cr.activo = 1) as total_cuentas,
        (SELECT COUNT(*) FROM cuentas_regalo cr WHERE cr.categoria_cuenta_id = c.id AND cr.activo = 1 AND cr.estado = 'DISPONIBLE') as cuentas_disponibles,
        (SELECT COUNT(*) FROM cuentas_regalo cr WHERE cr.categoria_cuenta_id = c.id AND cr.activo = 1 AND cr.estado = 'ENTREGADA') as cuentas_entregadas
      FROM categorias_cuentas c
      WHERE c.activo = 1
      ORDER BY c.orden ASC, c.id ASC
    `).all();

    return res.json({
      codigo: 0,
      mensaje: 'Categorías de cuentas obtenidas.',
      data: categories
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar categorías de cuentas: ' + err.message });
  }
});

router.post('/categories', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { nombre, descripcion, icono, color, orden, sync_telegram, chat_id } = req.body;
    if (!nombre || !nombre.trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El nombre de la categoría es obligatorio.' });
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM categorias_cuentas WHERE LOWER(nombre) = LOWER(?)').get(nombre.trim());
    if (existing) {
      return res.status(400).json({ codigo: 1, mensaje: 'Ya existe una categoría de cuentas con este nombre.' });
    }

    const tgAccountsConfig = getTelegramAccountsConfig(chat_id);
    const targetChatId = chat_id || tgAccountsConfig.chatId || '';

    // Telegram verification is mandatory: must be configured
    if (!tgAccountsConfig.token || tgAccountsConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN' || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'No se puede crear la categoría porque Telegram no está configurado. Ve a la subpestaña "Supergrupo Telegram" e ingresa el Bot Token y Chat ID del Supergrupo antes de crear categorías.'
      });
    }

    // Must confirm topic creation in Telegram supergroup
    const tgRes = await createAccountsForumTopic(nombre.trim(), targetChatId);
    if (!tgRes.success || !tgRes.messageThreadId) {
      let advice = '';
      if (tgRes.error?.includes('the chat is not a forum')) {
        advice = ' El chat configurado no tiene habilitada la opción de "Temas" (Forum Topics) o es un Canal. En Telegram, ve a Ajustes del Grupo > Tipo de Grupo y activa la opción "Temas" (Topics), o asegúrate de que sea un Supergrupo.';
      } else if (tgRes.error?.includes('chat not found')) {
        advice = ' Verifica que el Chat ID del Supergrupo sea correcto y que el Bot haya sido añadido al grupo.';
      } else if (tgRes.error?.includes('not enough rights') || tgRes.error?.includes('admin')) {
        advice = ' Asegúrate de que el Bot sea Administrador del Supergrupo con permiso para "Gestionar temas" (Manage Topics).';
      }
      return res.status(400).json({
        codigo: 1,
        mensaje: `No se pudo registrar la categoría porque Telegram no confirmó la creación del tema: "${tgRes.error || 'Fallo desconocido'}".${advice} Corrige la configuración de Telegram antes de registrar la categoría.`
      });
    }

    const messageThreadId = tgRes.messageThreadId;
    const telegramSynced = true;

    const maxOrderRow = db.prepare('SELECT MAX(orden) as max_ord FROM categorias_cuentas').get() as any;
    const defaultOrder = (maxOrderRow?.max_ord || 0) + 1;

    const result = db.prepare(`
      INSERT INTO categorias_cuentas (nombre, descripcion, icono, color, orden, message_thread_id, chat_id, creada_por)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      nombre.trim(),
      descripcion ? descripcion.trim() : '',
      icono || 'Gift',
      color || '#f43f5e',
      orden !== undefined ? parseInt(orden, 10) : defaultOrder,
      messageThreadId,
      targetChatId,
      req.admin?.usuario || 'admin'
    );

    const created = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      codigo: 0,
      mensaje: `Categoría creada exitosamente y tema #${messageThreadId} confirmado en el Supergrupo de Telegram.`,
      data: created,
      telegramSynced
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al crear categoría de cuentas: ' + err.message });
  }
});

router.post('/categories/:id/sync-telegram', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const cat = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(id) as any;
    if (!cat) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría no encontrada.' });
    }

    const tgAccountsConfig = getTelegramAccountsConfig(cat.chat_id);
    const targetChatId = cat.chat_id || tgAccountsConfig.chatId;

    if (!tgAccountsConfig.token || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Telegram no está configurado para cuentas. Configura el Bot Token y Chat ID en la sección de Telegram de Cuentas.'
      });
    }

    const tgRes = await createAccountsForumTopic(cat.nombre, targetChatId);
    if (!tgRes.success || !tgRes.messageThreadId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: `Error al crear tema en el Supergrupo de Telegram: ${tgRes.error || 'Verifica que el bot sea administrador con permiso para administrar temas'}.`
      });
    }

    db.prepare('UPDATE categorias_cuentas SET message_thread_id = ?, chat_id = ? WHERE id = ?')
      .run(tgRes.messageThreadId, targetChatId, id);

    const updated = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(id);
    return res.json({
      codigo: 0,
      mensaje: `Tema sincronizado con éxito en Telegram (Topic #${tgRes.messageThreadId} para ${cat.nombre}).`,
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al sincronizar tema: ' + err.message });
  }
});

router.put('/categories/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, icono, color, orden, activo } = req.body;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría de cuenta no encontrada.' });
    }

    if (nombre && nombre.trim().toLowerCase() !== existing.nombre.toLowerCase()) {
      const duplicate = db.prepare('SELECT id FROM categorias_cuentas WHERE LOWER(nombre) = LOWER(?) AND id != ?').get(nombre.trim(), id);
      if (duplicate) {
        return res.status(400).json({ codigo: 1, mensaje: 'Ya existe otra categoría con este nombre.' });
      }

      // Rename topic in Telegram if it exists
      if (existing.message_thread_id && Number(existing.message_thread_id) > 0) {
        try {
          await editAccountsForumTopic(nombre.trim(), existing.chat_id, existing.message_thread_id);
        } catch (_) {}
      }
    }

    db.prepare(`
      UPDATE categorias_cuentas SET
        nombre = COALESCE(?, nombre),
        descripcion = COALESCE(?, descripcion),
        icono = COALESCE(?, icono),
        color = COALESCE(?, color),
        orden = COALESCE(?, orden),
        activo = COALESCE(?, activo)
      WHERE id = ?
    `).run(
      nombre ? nombre.trim() : null,
      descripcion !== undefined ? descripcion.trim() : null,
      icono || null,
      color || null,
      orden !== undefined ? parseInt(orden, 10) : null,
      activo !== undefined ? (activo ? 1 : 0) : null,
      id
    );

    // Also sync categoria_nombre in cuentas_regalo if name changed
    if (nombre && nombre.trim() !== existing.nombre) {
      db.prepare('UPDATE cuentas_regalo SET categoria_nombre = ? WHERE categoria_cuenta_id = ?').run(nombre.trim(), id);
    }

    const updated = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(id);
    return res.json({ codigo: 0, mensaje: 'Categoría de cuenta actualizada con éxito.', data: updated });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar categoría de cuentas: ' + err.message });
  }
});

// DELETE /api/admin/accounts/categories/:id - Delete account category (SUPERADMIN ONLY)
router.delete('/categories/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  // Strict Permission: ONLY SUPERADMIN can delete account categories
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar categorías de cuentas.'
    });
  }

  try {
    const { id } = req.params;
    const force = req.query.force === 'true';
    const db = getDb();

    const existing = db.prepare('SELECT * FROM categorias_cuentas WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Categoría de cuenta no encontrada o ya eliminada.' });
    }

    // Check if there are active accounts inside
    const accountsCount = (db.prepare('SELECT COUNT(*) as count FROM cuentas_regalo WHERE categoria_cuenta_id = ?').get(id) as any)?.count || 0;
    if (accountsCount > 0 && !force) {
      return res.status(400).json({
        codigo: 1,
        hasAccounts: true,
        accountsCount,
        mensaje: `La categoría contiene ${accountsCount} cuenta(s) registradas. Para eliminarla junto con todas sus cuentas asociadas, confirma la eliminación completa.`
      });
    }

    if (existing.message_thread_id && Number(existing.message_thread_id) > 0) {
      try {
        await deleteAccountsForumTopic(existing.chat_id, existing.message_thread_id);
      } catch (_) {}
    }

    db.transaction(() => {
      // 1. Delete from junction table cuentas_wallpapers
      db.prepare(`
        DELETE FROM cuentas_wallpapers 
        WHERE cuenta_id IN (SELECT id FROM cuentas_regalo WHERE categoria_cuenta_id = ?)
      `).run(id);

      // 2. Unlink wallpapers pointing to accounts in this category
      db.prepare(`
        UPDATE wallpapers 
        SET cuenta_id = NULL, tiene_regalo = 0 
        WHERE cuenta_id IN (SELECT id FROM cuentas_regalo WHERE categoria_cuenta_id = ?)
      `).run(id);

      // 3. Delete accounts and category
      db.prepare('DELETE FROM cuentas_regalo WHERE categoria_cuenta_id = ?').run(id);
      db.prepare('DELETE FROM categorias_cuentas WHERE id = ?').run(id);
    })();

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_CATEGORIA_CUENTA', ?, ?, ?)
    `).run(
      req.admin?.usuario || 'admin',
      req.ip || '127.0.0.1',
      `Categoría de cuentas eliminada ID: ${id}, Nombre: "${existing.nombre}", Cuentas eliminadas: ${accountsCount}`
    );

    return res.json({ codigo: 0, mensaje: `Categoría "${existing.nombre}" eliminada con éxito.` });
  } catch (err: any) {
    console.error('Error in DELETE /api/admin/accounts/categories/:id:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar categoría de cuenta: ' + err.message });
  }
});

// ==============================================================================
// 3. INVENTARIO DE CUENTAS DE REGALO
// ==============================================================================
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt((req.query.limit as string) || '25', 10)));
    const offset = (page - 1) * limit;

    const categoryId = req.query.categoria_id as string | undefined;
    const estado = req.query.estado as string | undefined; // 'all', 'DISPONIBLE', 'ENTREGADA'
    const search = req.query.search as string | undefined;

    let whereClauses: string[] = ['cr.activo = 1'];
    let params: any[] = [];

    if (categoryId && categoryId !== 'all' && categoryId.trim() !== '') {
      whereClauses.push('cr.categoria_cuenta_id = ?');
      params.push(parseInt(categoryId, 10));
    }

    if (estado && estado !== 'all' && estado.trim() !== '') {
      whereClauses.push('cr.estado = ?');
      params.push(estado.trim());
    }

    if (search && search.trim() !== '') {
      whereClauses.push('(cr.correo LIKE ? OR cr.notas LIKE ? OR cr.entregada_a_email LIKE ? OR cc.nombre LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const countRow = db.prepare(`
      SELECT COUNT(*) as total
      FROM cuentas_regalo cr
      LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      ${whereSql}
    `).get(...params) as { total: number };

    const total = countRow.total;
    const totalPages = Math.ceil(total / limit);

    const items = db.prepare(`
      SELECT 
        cr.*,
        cc.nombre as categoria_nombre,
        cc.icono as categoria_icono,
        cc.color as categoria_color,
        w.nombre as wallpaper_nombre,
        w.url_imagen as wallpaper_imagen,
        w.es_premium as wallpaper_premium
      FROM cuentas_regalo cr
      LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      LEFT JOIN wallpapers w ON w.cod_wallpaper = cr.wallpaper_id
      ${whereSql}
      ORDER BY cr.id DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as any[];

    // Fetch many-to-many associated wallpapers for these accounts
    const accountIds = items.map((it: any) => it.id);
    let wallpapersByAccount: Record<number, any[]> = {};
    if (accountIds.length > 0) {
      const placeholders = accountIds.map(() => '?').join(',');
      const links = db.prepare(`
        SELECT 
          cw.cuenta_id,
          w.cod_wallpaper,
          w.nombre,
          w.categoria,
          w.url_imagen,
          w.es_premium
        FROM cuentas_wallpapers cw
        JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
        WHERE cw.cuenta_id IN (${placeholders})
        ORDER BY w.nombre ASC
      `).all(...accountIds) as any[];

      for (const link of links) {
        if (!wallpapersByAccount[link.cuenta_id]) {
          wallpapersByAccount[link.cuenta_id] = [];
        }
        wallpapersByAccount[link.cuenta_id].push({
          cod_wallpaper: link.cod_wallpaper,
          nombre: link.nombre,
          categoria: link.categoria,
          url_imagen: `/api/wallpapers/${link.cod_wallpaper}/image`,
          es_premium: link.es_premium
        });
      }
    }

    const enrichedItems = items.map((it: any) => {
      const associatedWallpapers = wallpapersByAccount[it.id] || [];
      // Fallback if older singular link exists and not yet in junction table
      if (associatedWallpapers.length === 0 && it.wallpaper_id && it.wallpaper_nombre) {
        associatedWallpapers.push({
          cod_wallpaper: it.wallpaper_id,
          nombre: it.wallpaper_nombre,
          categoria: '',
          url_imagen: `/api/wallpapers/${it.wallpaper_id}/image`,
          es_premium: it.wallpaper_premium || 1
        });
      }

      const totalEntregas = it.total_entregas || 0;
      const limiteEntregas = it.limite_entregas !== null && it.limite_entregas !== undefined ? it.limite_entregas : 1;
      const cuposRestantes = Math.max(0, limiteEntregas - totalEntregas);

      return {
        ...it,
        total_entregas: totalEntregas,
        limite_entregas: limiteEntregas,
        cupos_restantes: cuposRestantes,
        wallpaper_ids: associatedWallpapers.map(w => w.cod_wallpaper),
        wallpapers: associatedWallpapers
      };
    });

    return res.json({
      codigo: 0,
      mensaje: 'Cuentas recuperadas exitosamente.',
      data: {
        items: enrichedItems,
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar cuentas: ' + err.message });
  }
});

// Helper: checks if a wallpaper already has active accounts from a specific service/category
function getWallpaperExistingService(
  db: ReturnType<typeof getDb>,
  wallpaperId: number,
  excludeAccountId?: number
): { categoria_cuenta_id: number; servicio: string } | null {
  const params: any[] = [wallpaperId, wallpaperId, wallpaperId];
  let excludeSql = '';
  if (excludeAccountId && Number.isInteger(excludeAccountId) && excludeAccountId > 0) {
    excludeSql = 'AND cr.id != ?';
    params.push(excludeAccountId);
  }
  const row = db.prepare(`
    SELECT
      cr.categoria_cuenta_id,
      COALESCE(cc.nombre, cr.categoria_nombre, 'Servicio') AS servicio
    FROM (
      SELECT cw.cuenta_id AS cuenta_id FROM cuentas_wallpapers cw WHERE cw.wallpaper_id = ?
      UNION
      SELECT cr_dir.id AS cuenta_id FROM cuentas_regalo cr_dir WHERE cr_dir.wallpaper_id = ?
      UNION
      SELECT w_dir.cuenta_id AS cuenta_id FROM wallpapers w_dir WHERE w_dir.cod_wallpaper = ? AND w_dir.cuenta_id IS NOT NULL
    ) link
    JOIN cuentas_regalo cr ON cr.id = link.cuenta_id AND cr.activo = 1
    LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
    WHERE cr.categoria_cuenta_id IS NOT NULL
      ${excludeSql}
    LIMIT 1
  `).get(...params) as { categoria_cuenta_id: number; servicio: string } | undefined;

  return row || null;
}

// List premium wallpapers available for linking (with category and current linked service metadata)
router.get('/premium-wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        w.cod_wallpaper,
        w.nombre,
        w.categoria,
        w.url_imagen,
        w.es_premium,
        w.cuenta_id,
        w.tiene_regalo,
        w.creado_en
      FROM wallpapers w
      WHERE w.es_premium = 1 AND w.activo = 1
      ORDER BY w.categoria ASC, w.nombre ASC
    `).all() as any[];

    const enriched = rows.map(w => {
      const existingSvc = getWallpaperExistingService(db, w.cod_wallpaper);
      const countRow = db.prepare(`
        SELECT COUNT(DISTINCT cr.id) AS total
        FROM (
          SELECT cw.cuenta_id AS cuenta_id FROM cuentas_wallpapers cw WHERE cw.wallpaper_id = ?
          UNION
          SELECT cr_dir.id AS cuenta_id FROM cuentas_regalo cr_dir WHERE cr_dir.wallpaper_id = ?
          UNION
          SELECT w_dir.cuenta_id AS cuenta_id FROM wallpapers w_dir WHERE w_dir.cod_wallpaper = ? AND w_dir.cuenta_id IS NOT NULL
        ) link
        JOIN cuentas_regalo cr ON cr.id = link.cuenta_id AND cr.activo = 1
      `).get(w.cod_wallpaper, w.cod_wallpaper, w.cod_wallpaper) as { total: number };

      return {
        ...w,
        servicio_actual_id: existingSvc?.categoria_cuenta_id || null,
        servicio_actual_nombre: existingSvc?.servicio || null,
        cuentas_asociadas_count: countRow?.total || 0
      };
    });

    return res.json({ codigo: 0, data: enriched });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener wallpapers premium: ' + err.message });
  }
});

// ==============================================================================
// 3.1 BULK CREATE ACCOUNTS (MANUAL MULTI-ROW OR JSON BATCH)
// ==============================================================================
router.post('/bulk', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      categoria_cuenta_id,
      accounts,
      default_wallpaper_ids,
      estado,
      sync_telegram
    } = req.body || {};

    if (!Array.isArray(accounts) || accounts.length === 0) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Debes enviar al menos una cuenta en el arreglo "accounts".'
      });
    }

    if (accounts.length > 100) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Máximo 100 cuentas por lote para proteger el rendimiento del servidor.'
      });
    }

    const db = getDb();
    const allCategories = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas WHERE activo = 1').all() as Array<{
      id: number;
      nombre: string;
      chat_id: string;
      message_thread_id: number;
    }>;
    const catById = new Map(allCategories.map(c => [Number(c.id), c]));
    const catByName = new Map(allCategories.map(c => [c.nombre.trim().toLowerCase(), c]));

    const globalCatId = categoria_cuenta_id ? parseInt(String(categoria_cuenta_id), 10) : null;
    const globalCat = globalCatId ? catById.get(globalCatId) : undefined;

    if (globalCatId && !globalCat) {
      return res.status(404).json({
        codigo: 1,
        mensaje: 'La categoría de cuenta seleccionada no existe.'
      });
    }

    const parseWallpaperIdList = (raw: unknown): number[] => {
      if (!Array.isArray(raw)) return [];
      const unique: number[] = [];
      for (const v of raw) {
        const num = parseInt(String(v), 10);
        if (Number.isInteger(num) && num > 0 && !unique.includes(num)) {
          unique.push(num);
        }
      }
      return unique;
    };

    const globalWallpaperIds = parseWallpaperIdList(default_wallpaper_ids);

    // Pre-fetch all premium wallpapers for O(1) validation
    const premiumWallRows = db
      .prepare('SELECT cod_wallpaper, nombre, es_premium FROM wallpapers WHERE activo = 1')
      .all() as Array<{ cod_wallpaper: number; nombre: string; es_premium: number }>;
    const wallById = new Map(premiumWallRows.map(w => [Number(w.cod_wallpaper), w]));

    const validStates = new Set(['DISPONIBLE', 'ENTREGADA', 'AGOTADA', 'RESERVADA']);
    const globalEstado = typeof estado === 'string' && validStates.has(estado.trim().toUpperCase())
      ? estado.trim().toUpperCase()
      : 'DISPONIBLE';

    interface NormalizedAccountInput {
      index: number;
      cat: { id: number; nombre: string; chat_id: string; message_thread_id: number };
      correo: string;
      password: string;
      pin: string;
      notas: string;
      limite_entregas: number;
      estado: string;
      wallpaperIds: number[];
      wallpaperSummary: string;
    }

    const normalizedItems: NormalizedAccountInput[] = [];
    const validationErrors: Array<{ index: number; correo: string; error: string }> = [];

    for (let i = 0; i < accounts.length; i++) {
      const raw = accounts[i] || {};
      const correo = String(raw.correo ?? raw.usuario ?? raw.email ?? '').trim();
      const password = String(raw.password ?? raw.contrasena ?? raw.contraseña ?? raw.clave ?? '').trim();
      const pin = String(raw.pin ?? '').trim().slice(0, 64);
      const notas = String(raw.notas ?? raw.nota ?? '').trim().slice(0, 1000);
      const rawLimit = raw.limite_entregas ?? raw.limite ?? raw.cupo ?? 1;
      const parsedLimit = parseInt(String(rawLimit), 10);
      const limiteEntregas = Number.isInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(10000, parsedLimit) : 1;

      if (!correo) {
        validationErrors.push({ index: i, correo: '', error: `Fila #${i + 1}: falta correo / usuario.` });
        continue;
      }
      if (!password) {
        validationErrors.push({ index: i, correo, error: `Fila #${i + 1} (${correo}): falta contraseña.` });
        continue;
      }

      // Resolve category per item or fallback to global category
      let itemCat = globalCat;
      if (raw.categoria_cuenta_id) {
        itemCat = catById.get(parseInt(String(raw.categoria_cuenta_id), 10));
      } else if (typeof raw.categoria === 'string' && raw.categoria.trim()) {
        itemCat = catByName.get(raw.categoria.trim().toLowerCase()) || globalCat;
      }

      if (!itemCat) {
        validationErrors.push({
          index: i,
          correo,
          error: `Fila #${i + 1} (${correo}): selecciona una categoría de cuenta válida.`
        });
        continue;
      }

      const itemWallpaperIds = Array.isArray(raw.wallpaper_ids)
        ? parseWallpaperIdList(raw.wallpaper_ids)
        : globalWallpaperIds;

      const invalidWall = itemWallpaperIds.find(wid => {
        const w = wallById.get(wid);
        return !w || !w.es_premium;
      });
      if (invalidWall !== undefined) {
        const w = wallById.get(invalidWall);
        validationErrors.push({
          index: i,
          correo,
          error: w
            ? `Fila #${i + 1}: el wallpaper "${w.nombre}" no es Premium.`
            : `Fila #${i + 1}: el wallpaper #${invalidWall} no existe o está inactivo.`
        });
        continue;
      }

      // Enforce single service per wallpaper (against existing DB links and earlier rows in this batch)
      let serviceConflictMsg = '';
      for (const wid of itemWallpaperIds) {
        const existingSvc = getWallpaperExistingService(db, wid);
        if (existingSvc && Number(existingSvc.categoria_cuenta_id) !== Number(itemCat.id)) {
          const w = wallById.get(wid);
          serviceConflictMsg = `Fila #${i + 1}: el wallpaper "${w?.nombre || '#' + wid}" ya tiene cuentas del servicio ${existingSvc.servicio}. Un wallpaper solo puede tener un único servicio asociado.`;
          break;
        }
        const batchConflict = normalizedItems.find(
          prev => prev.wallpaperIds.includes(wid) && Number(prev.cat.id) !== Number(itemCat.id)
        );
        if (batchConflict) {
          const w = wallById.get(wid);
          serviceConflictMsg = `Fila #${i + 1}: no puedes mezclar ${itemCat.nombre} y ${batchConflict.cat.nombre} en el mismo wallpaper "${w?.nombre || '#' + wid}". Un wallpaper solo puede tener un servicio.`;
          break;
        }
      }
      if (serviceConflictMsg) {
        validationErrors.push({ index: i, correo, error: serviceConflictMsg });
        continue;
      }

      const wallNames = itemWallpaperIds.map(wid => wallById.get(wid)?.nombre || '').filter(Boolean);
      const wallpaperSummary = wallNames.length > 1
        ? `${wallNames[0]} (+${wallNames.length - 1} wallpapers)`
        : (wallNames[0] || '');

      const itemEstado = typeof raw.estado === 'string' && validStates.has(raw.estado.trim().toUpperCase())
        ? raw.estado.trim().toUpperCase()
        : globalEstado;

      normalizedItems.push({
        index: i,
        cat: itemCat,
        correo: correo.slice(0, 255),
        password: password.slice(0, 255),
        pin,
        notas,
        limite_entregas: limiteEntregas,
        estado: itemEstado,
        wallpaperIds: itemWallpaperIds,
        wallpaperSummary
      });
    }

    if (normalizedItems.length === 0) {
      return res.status(400).json({
        codigo: 1,
        mensaje: validationErrors[0]?.error || 'Ninguna cuenta válida para registrar.',
        errors: validationErrors
      });
    }

    const createdAccounts: any[] = [];
    const insertAccountStmt = db.prepare(`
      INSERT INTO cuentas_regalo (
        categoria_cuenta_id, categoria_nombre, correo, password, pin,
        notas, wallpaper_id, estado, creado_por, telegram_message_id,
        telegram_chat_id, telegram_thread_id, limite_entregas, total_entregas, activo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, 0, 1)
    `);
    const insertCwStmt = db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)');
    const markWallGiftStmt = db.prepare('UPDATE wallpapers SET tiene_regalo = 1 WHERE cod_wallpaper = ?');
    const setWallPrimaryAccStmt = db.prepare('UPDATE wallpapers SET cuenta_id = ? WHERE cod_wallpaper = ? AND cuenta_id IS NULL');

    const adminUser = req.admin?.usuario || 'admin';

    db.transaction(() => {
      for (const item of normalizedItems) {
        const tgConf = getTelegramAccountsConfig(item.cat.chat_id);
        const targetChatId = item.cat.chat_id || tgConf.chatId || '';

        const resInsert = insertAccountStmt.run(
          item.cat.id,
          item.cat.nombre,
          item.correo,
          item.password,
          item.pin,
          item.notas,
          item.wallpaperIds[0] || null,
          item.estado,
          adminUser,
          targetChatId,
          item.cat.message_thread_id || 0,
          item.limite_entregas
        );

        const newId = Number(resInsert.lastInsertRowid);
        for (const wid of item.wallpaperIds) {
          insertCwStmt.run(newId, wid);
          markWallGiftStmt.run(wid);
          setWallPrimaryAccStmt.run(newId, wid);
        }

        createdAccounts.push({
          id: newId,
          categoria_cuenta_id: item.cat.id,
          categoria_nombre: item.cat.nombre,
          correo: item.correo,
          pin: item.pin,
          notas: item.notas,
          limite_entregas: item.limite_entregas,
          estado: item.estado,
          wallpaper_ids: item.wallpaperIds,
          _tg: {
            cat: item.cat,
            password: item.password,
            wallpaperSummary: item.wallpaperSummary,
            targetChatId
          }
        });
      }
    })();

    // Best-effort publish to Telegram topic when configured (never loses DB records on Telegram rate limits)
    let telegramPublished = 0;
    const telegramWarnings: string[] = [];
    const shouldSyncTelegram = sync_telegram !== false;

    if (shouldSyncTelegram) {
      const updateTgMsgStmt = db.prepare('UPDATE cuentas_regalo SET telegram_message_id = ? WHERE id = ?');
      for (const acc of createdAccounts) {
        const tgInfo = acc._tg;
        const tgConf = getTelegramAccountsConfig(tgInfo.cat.chat_id);
        if (
          tgConf.token &&
          tgConf.token !== '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN' &&
          tgInfo.targetChatId
        ) {
          try {
            const pubRes = await publishAccountToTelegramTopic({
              accountId: acc.id,
              categoriaNombre: acc.categoria_nombre,
              correo: acc.correo,
              password: tgInfo.password,
              pin: acc.pin,
              notas: acc.notas,
              limiteEntregas: acc.limite_entregas,
              wallpaperNombre: tgInfo.wallpaperSummary,
              creadoPor: adminUser,
              customChatId: tgInfo.targetChatId,
              messageThreadId: tgInfo.cat.message_thread_id ? Number(tgInfo.cat.message_thread_id) : undefined
            });
            if (pubRes.success && pubRes.messageId) {
              updateTgMsgStmt.run(String(pubRes.messageId), acc.id);
              acc.telegram_message_id = String(pubRes.messageId);
              telegramPublished++;
            } else if (pubRes.error) {
              telegramWarnings.push(`${acc.correo}: ${pubRes.error}`);
            }
          } catch (tgErr: any) {
            telegramWarnings.push(`${acc.correo}: ${tgErr?.message || 'Error Telegram'}`);
          }
        }
        delete acc._tg;
      }
    } else {
      for (const acc of createdAccounts) {
        delete acc._tg;
      }
    }

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('CREAR_CUENTAS_LOTE', ?, ?, ?)
    `).run(
      adminUser,
      req.ip || '127.0.0.1',
      `Registradas ${createdAccounts.length} cuenta(s) en lote (${validationErrors.length} omitidas, ${telegramPublished} publicadas en Telegram)`
    );

    return res.status(201).json({
      codigo: 0,
      mensaje: `Se registraron ${createdAccounts.length} cuenta(s) correctamente${validationErrors.length > 0 ? ` (${validationErrors.length} fila(s) omitidas)` : ''}.`,
      data: {
        created: createdAccounts,
        createdCount: createdAccounts.length,
        skippedCount: validationErrors.length,
        errors: validationErrors,
        telegramPublished,
        telegramWarnings
      }
    });
  } catch (err: any) {
    console.error('[AdminAccounts] Error en POST /bulk:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al registrar cuentas en lote: ' + err.message });
  }
});

// ==============================================================================
// 3.2 BULK ASSIGN WALLPAPERS TO EXISTING ACCOUNTS
// ==============================================================================
router.post('/bulk-assign-wallpapers', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { account_ids, wallpaper_ids, mode } = req.body || {};
    if (!Array.isArray(account_ids) || account_ids.length === 0) {
      return res.status(400).json({ codigo: 1, mensaje: 'Debes indicar al menos una cuenta en account_ids.' });
    }
    if (!Array.isArray(wallpaper_ids)) {
      return res.status(400).json({ codigo: 1, mensaje: 'wallpaper_ids debe ser una lista de IDs.' });
    }

    const cleanAccountIds = [...new Set(account_ids.map(v => parseInt(String(v), 10)).filter(n => Number.isInteger(n) && n > 0))];
    const cleanWallIds = [...new Set(wallpaper_ids.map(v => parseInt(String(v), 10)).filter(n => Number.isInteger(n) && n > 0))];

    if (cleanAccountIds.length === 0) {
      return res.status(400).json({ codigo: 1, mensaje: 'No se encontraron IDs de cuentas válidos.' });
    }

    const db = getDb();

    // Validate target accounts all share the same service when linking to the same wallpaper(s)
    const accPlaceholders = cleanAccountIds.map(() => '?').join(',');
    const targetAccounts = db.prepare(`
      SELECT id, categoria_cuenta_id, categoria_nombre
      FROM cuentas_regalo
      WHERE id IN (${accPlaceholders}) AND activo = 1
    `).all(...cleanAccountIds) as Array<{ id: number; categoria_cuenta_id: number; categoria_nombre: string }>;

    const distinctServiceIds = new Set(targetAccounts.map(a => Number(a.categoria_cuenta_id)).filter(Boolean));
    if (cleanWallIds.length > 0 && distinctServiceIds.size > 1) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'No puedes asociar cuentas de distintos servicios al mismo wallpaper. Un wallpaper solo puede tener un único servicio.'
      });
    }
    const batchServiceId = targetAccounts[0]?.categoria_cuenta_id;

    // Validate all target wallpapers are premium and do not belong to a different service
    for (const wid of cleanWallIds) {
      const w = db.prepare('SELECT cod_wallpaper, nombre, es_premium FROM wallpapers WHERE cod_wallpaper = ? AND activo = 1').get(wid) as any;
      if (!w) {
        return res.status(404).json({ codigo: 1, mensaje: `El wallpaper #${wid} no existe o está inactivo.` });
      }
      if (!w.es_premium) {
        return res.status(400).json({ codigo: 1, mensaje: `El wallpaper "${w.nombre}" es gratuito. Solo los Premium admiten cuentas.` });
      }
      if (batchServiceId) {
        const existingSvc = getWallpaperExistingService(db, wid);
        if (existingSvc && Number(existingSvc.categoria_cuenta_id) !== Number(batchServiceId)) {
          return res.status(400).json({
            codigo: 1,
            mensaje: `El wallpaper "${w.nombre}" ya tiene cuentas del servicio ${existingSvc.servicio}. Un wallpaper solo puede tener un único servicio asociado.`
          });
        }
      }
    }

    const replaceMode = mode === 'replace';
    const delCw = db.prepare('DELETE FROM cuentas_wallpapers WHERE cuenta_id = ?');
    const insCw = db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)');
    const updAccWall = db.prepare('UPDATE cuentas_regalo SET wallpaper_id = ? WHERE id = ?');
    const markWallGift = db.prepare('UPDATE wallpapers SET tiene_regalo = 1 WHERE cod_wallpaper = ?');

    db.transaction(() => {
      for (const accId of cleanAccountIds) {
        if (replaceMode) {
          delCw.run(accId);
          updAccWall.run(cleanWallIds[0] || null, accId);
        } else if (cleanWallIds.length > 0) {
          db.prepare('UPDATE cuentas_regalo SET wallpaper_id = COALESCE(wallpaper_id, ?) WHERE id = ?').run(cleanWallIds[0], accId);
        }
        for (const wid of cleanWallIds) {
          insCw.run(accId, wid);
          markWallGift.run(wid);
        }
      }
    })();

    return res.json({
      codigo: 0,
      mensaje: cleanWallIds.length === 0
        ? `Se configuraron ${cleanAccountIds.length} cuenta(s) como Generales (disponibles para todos los wallpapers Premium).`
        : `Se asociaron ${cleanAccountIds.length} cuenta(s) con ${cleanWallIds.length} wallpaper(s) Premium.`
    });
  } catch (err: any) {
    console.error('[AdminAccounts] Error en POST /bulk-assign-wallpapers:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al asociar wallpapers en lote: ' + err.message });
  }
});

// List available accounts for a category that can still be assigned (has not reached limit)
router.get('/available-by-category/:catId?', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const catIdParam = (req.params.catId || (req.query.categoria_id as string) || (req.query.categoria as string) || '').trim();

    let sql = `
      SELECT 
        cr.id,
        cr.categoria_cuenta_id,
        cr.categoria_nombre,
        cr.correo,
        cr.password,
        cr.pin,
        cr.notas,
        cr.limite_entregas,
        cr.total_entregas,
        cr.estado,
        cr.wallpaper_id,
        (SELECT COUNT(*) FROM cuentas_wallpapers cw WHERE cw.cuenta_id = cr.id) as total_wallpapers_asociados
      FROM cuentas_regalo cr
      WHERE cr.activo = 1
        AND (UPPER(COALESCE(cr.estado, 'DISPONIBLE')) = 'DISPONIBLE' OR cr.estado = '')
        AND (cr.limite_entregas <= 0 OR cr.limite_entregas IS NULL OR cr.total_entregas < cr.limite_entregas)
    `;
    const params: any[] = [];
    if (catIdParam) {
      const numId = parseInt(catIdParam, 10);
      if (!isNaN(numId) && numId > 0) {
        sql += ` AND (cr.categoria_cuenta_id = ? OR UPPER(cr.categoria_nombre) = (SELECT UPPER(nombre) FROM categorias_cuentas WHERE id = ?))`;
        params.push(numId, numId);
      } else {
        sql += ` AND (UPPER(cr.categoria_nombre) = UPPER(?) OR cr.categoria_cuenta_id = (SELECT id FROM categorias_cuentas WHERE UPPER(nombre) = UPPER(?)))`;
        params.push(catIdParam, catIdParam);
      }
    }
    sql += ' ORDER BY cr.id DESC';

    const rows = db.prepare(sql).all(...params) as any[];

    // Collect linked wallpapers for these accounts
    const accountIds = rows.map(r => r.id);
    const wallpapersMap: Record<number, Array<{ id: number; nombre: string }>> = {};

    if (accountIds.length > 0) {
      try {
        const placeholders = accountIds.map(() => '?').join(',');
        const cwRows = db.prepare(`
          SELECT cw.cuenta_id, w.cod_wallpaper, w.nombre
          FROM cuentas_wallpapers cw
          JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
          WHERE cw.cuenta_id IN (${placeholders})
        `).all(...accountIds) as Array<{ cuenta_id: number; cod_wallpaper: number; nombre: string }>;

        for (const cwr of cwRows) {
          if (!wallpapersMap[cwr.cuenta_id]) wallpapersMap[cwr.cuenta_id] = [];
          wallpapersMap[cwr.cuenta_id].push({ id: cwr.cod_wallpaper, nombre: cwr.nombre });
        }
      } catch (_) {}
    }

    const enriched = rows.map((r: any) => {
      const limitVal = r.limite_entregas !== null && r.limite_entregas !== undefined ? r.limite_entregas : 1;
      const totalEnt = r.total_entregas || 0;
      const linkedWalls = wallpapersMap[r.id] || [];
      return {
        ...r,
        limite_entregas: limitVal,
        total_entregas: totalEnt,
        cupos_restantes: Math.max(0, limitVal - totalEnt),
        wallpapers_asociados: linkedWalls,
        total_wallpapers_asociados: Math.max(r.total_wallpapers_asociados || 0, linkedWalls.length)
      };
    });

    return res.json({
      codigo: 0,
      mensaje: 'Cuentas disponibles recuperadas.',
      data: enriched
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar cuentas disponibles: ' + err.message });
  }
});

// Create new account
router.post('/', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      categoria_cuenta_id,
      correo,
      password,
      pin,
      notas,
      wallpaper_id,
      wallpaper_ids,
      limite_entregas,
      estado,
      sync_telegram
    } = req.body;

    if (!categoria_cuenta_id) {
      return res.status(400).json({ codigo: 1, mensaje: 'Debe seleccionar una categoría de cuenta.' });
    }
    if (!correo || !correo.trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'El correo de la cuenta es obligatorio.' });
    }
    if (!password || !password.trim()) {
      return res.status(400).json({ codigo: 1, mensaje: 'La contraseña de la cuenta es obligatoria.' });
    }

    const db = getDb();
    const cat = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas WHERE id = ?').get(categoria_cuenta_id) as any;
    if (!cat) {
      return res.status(404).json({ codigo: 1, mensaje: 'La categoría de cuenta especificada no existe.' });
    }

    const tgAccountsConfig = getTelegramAccountsConfig(cat.chat_id);
    const targetChatId = cat.chat_id || tgAccountsConfig.chatId;

    if (!tgAccountsConfig.token || tgAccountsConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN' || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'No se puede registrar la cuenta porque Telegram no está configurado. Ve a la subpestaña "Supergrupo Telegram" e ingresa las credenciales del Bot y Supergrupo.'
      });
    }

    // Collect and validate associated wallpapers (many-to-many)
    const targetWallpaperIds: number[] = [];
    if (Array.isArray(wallpaper_ids)) {
      for (const wid of wallpaper_ids) {
        const num = parseInt(wid, 10);
        if (!isNaN(num) && num > 0 && !targetWallpaperIds.includes(num)) {
          targetWallpaperIds.push(num);
        }
      }
    } else if (wallpaper_id) {
      const num = parseInt(wallpaper_id, 10);
      if (!isNaN(num) && num > 0) {
        targetWallpaperIds.push(num);
      }
    }

    // Validate wallpapers are premium and single-service consistent
    let firstWallpaperNombre = '';
    let wallpaperNombresList: string[] = [];
    for (const wid of targetWallpaperIds) {
      const w = db.prepare('SELECT cod_wallpaper, nombre, es_premium FROM wallpapers WHERE cod_wallpaper = ?').get(wid) as any;
      if (w) {
        if (!w.es_premium) {
          return res.status(400).json({
            codigo: 1,
            mensaje: `El wallpaper "${w.nombre}" es gratuito. Solo los wallpapers Premium admiten regalos.`
          });
        }
        const existingSvc = getWallpaperExistingService(db, wid);
        if (existingSvc && Number(existingSvc.categoria_cuenta_id) !== Number(cat.id)) {
          return res.status(400).json({
            codigo: 1,
            mensaje: `El wallpaper "${w.nombre}" ya tiene cuentas del servicio ${existingSvc.servicio}. Un wallpaper solo puede tener un único servicio asociado.`
          });
        }
        wallpaperNombresList.push(w.nombre);
        if (!firstWallpaperNombre) firstWallpaperNombre = w.nombre;
      }
    }

    const summaryWallpaperText = wallpaperNombresList.length > 1
      ? `${wallpaperNombresList[0]} (+${wallpaperNombresList.length - 1} wallpapers)`
      : firstWallpaperNombre;

    // Delivery limit: default 1
    const deliveryLimit = limite_entregas !== undefined && limite_entregas !== null && limite_entregas !== ''
      ? Math.max(1, parseInt(limite_entregas, 10))
      : 1;

    // Publish to Telegram topic first to confirm delivery
    const pubResult = await publishAccountToTelegramTopic({
      accountId: 0,
      categoriaNombre: cat.nombre,
      correo: correo.trim(),
      password: password.trim(),
      pin: pin ? String(pin).trim() : '',
      notas: notas ? String(notas).trim() : '',
      limiteEntregas: deliveryLimit,
      wallpaperNombre: summaryWallpaperText,
      creadoPor: req.admin?.usuario || 'admin',
      customChatId: targetChatId,
      messageThreadId: cat.message_thread_id ? Number(cat.message_thread_id) : undefined
    });

    if (!pubResult.success || !pubResult.messageId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: `No se pudo registrar la cuenta. Telegram rechazó la publicación: "${pubResult.error || 'Error desconocido'}". Verifica que el supergrupo y el tema sigan activos.`
      });
    }

    const tgMessageId = String(pubResult.messageId);

    const insertResult = db.prepare(`
      INSERT INTO cuentas_regalo (
        categoria_cuenta_id, categoria_nombre, correo, password, pin,
        notas, wallpaper_id, estado, creado_por, telegram_message_id,
        telegram_chat_id, telegram_thread_id, limite_entregas, total_entregas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(
      cat.id,
      cat.nombre,
      correo.trim(),
      password.trim(),
      pin ? String(pin).trim() : '',
      notas ? String(notas).trim() : '',
      targetWallpaperIds[0] || null,
      estado || 'DISPONIBLE',
      req.admin?.usuario || 'admin',
      tgMessageId,
      targetChatId,
      cat.message_thread_id || 0,
      deliveryLimit
    );

    const newId = Number(insertResult.lastInsertRowid);

    // Save in junction table cuentas_wallpapers for each linked wallpaper
    const insertCw = db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)');
    for (const wid of targetWallpaperIds) {
      insertCw.run(newId, wid);
      db.prepare('UPDATE wallpapers SET tiene_regalo = 1 WHERE cod_wallpaper = ?').run(wid);
    }

    if (targetWallpaperIds.length > 0) {
      db.prepare('UPDATE wallpapers SET cuenta_id = ? WHERE cod_wallpaper = ?').run(newId, targetWallpaperIds[0]);
    }

    const created = db.prepare(`
      SELECT cr.*, cc.nombre as categoria_nombre, cc.color as categoria_color
      FROM cuentas_regalo cr
      JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      WHERE cr.id = ?
    `).get(newId) as any;

    return res.status(201).json({
      codigo: 0,
      mensaje: `Cuenta registrada y confirmada en Telegram (#${cat.nombre} - Msg #${tgMessageId}).`,
      data: {
        ...created,
        wallpaper_ids: targetWallpaperIds,
        limite_entregas: deliveryLimit,
        total_entregas: 0,
        cupos_restantes: deliveryLimit
      },
      telegramSent: true
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al registrar cuenta: ' + err.message });
  }
});

// Re-sync or Publish account to Telegram Topic
router.post('/:id/sync-telegram', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();
    const account = db.prepare(`
      SELECT cr.*, cc.nombre as cat_nom, cc.chat_id as cat_chat_id, cc.message_thread_id as cat_thread_id
      FROM cuentas_regalo cr
      JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      WHERE cr.id = ?
    `).get(id) as any;

    if (!account) {
      return res.status(404).json({ codigo: 1, mensaje: 'Cuenta no encontrada.' });
    }

    let wallpaperNombre = '';
    if (account.wallpaper_id) {
      const w = db.prepare('SELECT nombre FROM wallpapers WHERE cod_wallpaper = ?').get(account.wallpaper_id) as any;
      if (w) wallpaperNombre = w.nombre;
    }

    const tgAccountsConfig = getTelegramAccountsConfig(account.cat_chat_id);
    const targetChatId = account.cat_chat_id || tgAccountsConfig.chatId;

    if (!tgAccountsConfig.token || !targetChatId) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Telegram no está configurado para cuentas. Configura el Bot Token y Chat ID en la sección de Telegram de Cuentas.'
      });
    }

    const pubResult = await publishAccountToTelegramTopic({
      accountId: Number(account.id),
      categoriaNombre: account.cat_nom || account.categoria_nombre,
      correo: account.correo,
      password: account.password,
      pin: account.pin,
      notas: account.notas,
      wallpaperNombre,
      creadoPor: account.creado_por || req.admin?.usuario || 'admin',
      customChatId: targetChatId,
      messageThreadId: account.cat_thread_id ? Number(account.cat_thread_id) : undefined
    });

    if (!pubResult.success) {
      return res.status(400).json({
        codigo: 1,
        mensaje: `Error al publicar en Telegram: ${pubResult.error || 'Fallo desconocido'}`
      });
    }

    db.prepare(`
      UPDATE cuentas_regalo SET
        telegram_message_id = ?,
        telegram_chat_id = ?,
        telegram_thread_id = ?
      WHERE id = ?
    `).run(
      String(pubResult.messageId),
      targetChatId,
      account.cat_thread_id || 0,
      account.id
    );

    const updated = db.prepare(`
      SELECT cr.*, cc.nombre as categoria_nombre, cc.color as categoria_color
      FROM cuentas_regalo cr
      JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      WHERE cr.id = ?
    `).get(account.id);

    return res.json({
      codigo: 0,
      mensaje: `Cuenta publicada con éxito en el tema "${account.cat_nom}" de Telegram (Mensaje #${pubResult.messageId}).`,
      data: updated
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al sincronizar cuenta con Telegram: ' + err.message });
  }
});

// Update account
router.put('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const {
      categoria_cuenta_id,
      correo,
      password,
      pin,
      notas,
      wallpaper_id,
      wallpaper_ids,
      limite_entregas,
      estado,
      reset_entregas
    } = req.body;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM cuentas_regalo WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Cuenta no encontrada.' });
    }

    // Determine target wallpapers
    let targetWallpaperIds: number[] | null = null;
    if (Array.isArray(wallpaper_ids)) {
      targetWallpaperIds = [];
      for (const wid of wallpaper_ids) {
        const num = parseInt(wid, 10);
        if (!isNaN(num) && num > 0 && !targetWallpaperIds.includes(num)) {
          targetWallpaperIds.push(num);
        }
      }
    } else if (wallpaper_id !== undefined) {
      targetWallpaperIds = [];
      const num = parseInt(wallpaper_id, 10);
      if (!isNaN(num) && num > 0) {
        targetWallpaperIds.push(num);
      }
    }

    const effectiveCatId = categoria_cuenta_id ? Number(categoria_cuenta_id) : Number(existing.categoria_cuenta_id);
    if (targetWallpaperIds) {
      for (const wid of targetWallpaperIds) {
        const w = db.prepare('SELECT cod_wallpaper, nombre, es_premium FROM wallpapers WHERE cod_wallpaper = ?').get(wid) as any;
        if (!w) {
          return res.status(400).json({ codigo: 1, mensaje: `El wallpaper #${wid} no existe.` });
        }
        if (!w.es_premium) {
          return res.status(400).json({
            codigo: 1,
            mensaje: `El wallpaper "${w.nombre}" es gratuito. Solo los wallpapers Premium admiten regalos.`
          });
        }
        const existingSvc = getWallpaperExistingService(db, wid, Number(id));
        if (existingSvc && Number(existingSvc.categoria_cuenta_id) !== effectiveCatId) {
          return res.status(400).json({
            codigo: 1,
            mensaje: `El wallpaper "${w.nombre}" ya tiene cuentas del servicio ${existingSvc.servicio}. Un wallpaper solo puede tener un único servicio asociado.`
          });
        }
      }
    }

    let catNombre = existing.categoria_nombre;
    if (categoria_cuenta_id && categoria_cuenta_id !== existing.categoria_cuenta_id) {
      const cat = db.prepare('SELECT nombre FROM categorias_cuentas WHERE id = ?').get(categoria_cuenta_id) as any;
      if (cat) catNombre = cat.nombre;
    }

    const currentTotal = reset_entregas ? 0 : (existing.total_entregas || 0);
    const limitNum = limite_entregas !== undefined && limite_entregas !== null && limite_entregas !== ''
      ? Math.max(1, parseInt(limite_entregas, 10))
      : (existing.limite_entregas || 1);

    let updatedEstado = estado !== undefined ? estado : existing.estado;
    if (currentTotal >= limitNum && updatedEstado === 'DISPONIBLE') {
      updatedEstado = 'AGOTADA';
    } else if (currentTotal < limitNum && updatedEstado === 'AGOTADA' && estado === undefined) {
      // Auto reactivate if limit was expanded
      updatedEstado = 'DISPONIBLE';
    }

    const firstWallpaperId = targetWallpaperIds !== null
      ? (targetWallpaperIds[0] || null)
      : existing.wallpaper_id;

    db.prepare(`
      UPDATE cuentas_regalo SET
        categoria_cuenta_id = COALESCE(?, categoria_cuenta_id),
        categoria_nombre = COALESCE(?, categoria_nombre),
        correo = COALESCE(?, correo),
        password = COALESCE(?, password),
        pin = COALESCE(?, pin),
        notas = COALESCE(?, notas),
        wallpaper_id = ?,
        limite_entregas = ?,
        total_entregas = ?,
        estado = ?
      WHERE id = ?
    `).run(
      categoria_cuenta_id || null,
      catNombre,
      correo ? correo.trim() : null,
      password ? password.trim() : null,
      pin !== undefined ? String(pin).trim() : null,
      notas !== undefined ? String(notas).trim() : null,
      firstWallpaperId,
      limitNum,
      currentTotal,
      updatedEstado,
      id
    );

    // Sync junction table cuentas_wallpapers if wallpaper_ids was provided
    if (targetWallpaperIds !== null) {
      db.transaction(() => {
        db.prepare('DELETE FROM cuentas_wallpapers WHERE cuenta_id = ?').run(id);
        const insertCw = db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)');
        for (const wid of targetWallpaperIds!) {
          insertCw.run(id, wid);
          db.prepare('UPDATE wallpapers SET tiene_regalo = 1 WHERE cod_wallpaper = ?').run(wid);
        }
      })();
    }

    const updated = db.prepare(`
      SELECT cr.*, cc.nombre as categoria_nombre, cc.color as categoria_color
      FROM cuentas_regalo cr
      JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      WHERE cr.id = ?
    `).get(id) as any;

    const links = db.prepare(`
      SELECT w.cod_wallpaper, w.nombre, w.categoria, w.url_imagen, w.es_premium
      FROM cuentas_wallpapers cw
      JOIN wallpapers w ON w.cod_wallpaper = cw.wallpaper_id
      WHERE cw.cuenta_id = ?
      ORDER BY w.nombre ASC
    `).all(id) as any[];

    return res.json({
      codigo: 0,
      mensaje: 'Cuenta actualizada exitosamente.',
      data: {
        ...updated,
        wallpapers: links,
        wallpaper_ids: links.map(l => l.cod_wallpaper),
        cupos_restantes: Math.max(0, limitNum - currentTotal)
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar cuenta: ' + err.message });
  }
});

// Delete account (SUPERADMIN ONLY)
router.delete('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  // Strict Permission: ONLY SUPERADMIN can delete gift accounts
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar cuentas de regalo.'
    });
  }

  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM cuentas_regalo WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Cuenta no encontrada o ya fue eliminada.' });
    }

    db.transaction(() => {
      // Unlink in wallpapers table if it was directly assigned
      db.prepare('UPDATE wallpapers SET cuenta_id = NULL WHERE cuenta_id = ?').run(id);
      // Remove from junction table
      db.prepare('DELETE FROM cuentas_wallpapers WHERE cuenta_id = ?').run(id);
      // Delete account
      db.prepare('DELETE FROM cuentas_regalo WHERE id = ?').run(id);
    })();

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_CUENTA_REGALO', ?, ?, ?)
    `).run(
      req.admin?.usuario || 'admin',
      req.ip || '127.0.0.1',
      `Cuenta eliminada ID: ${id}, Correo: "${existing.correo}", Categoría: "${existing.categoria_nombre}"`
    );

    return res.json({ codigo: 0, mensaje: `Cuenta "${existing.correo}" eliminada exitosamente.` });
  } catch (err: any) {
    console.error('Error in DELETE /api/admin/accounts/:id:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar cuenta: ' + err.message });
  }
});

// ==============================================================================
// 4. TEST DIRECT DELIVERY DISPATCH
// ==============================================================================
router.post(['/:id/test-delivery', '/:id/test-email'], requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const db = getDb();
    const account = db.prepare(`
      SELECT cr.*, cc.nombre as cat_nom
      FROM cuentas_regalo cr
      JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
      WHERE cr.id = ?
    `).get(id) as any;

    if (!account) {
      return res.status(404).json({ codigo: 1, mensaje: 'Cuenta no encontrada.' });
    }

    let wallpaperNombre = 'Wallpaper AVG';
    if (account.wallpaper_id) {
      const w = db.prepare('SELECT nombre FROM wallpapers WHERE cod_wallpaper = ?').get(account.wallpaper_id) as any;
      if (w) wallpaperNombre = w.nombre;
    }

    const payload = {
      servicio: account.cat_nom || account.categoria_nombre,
      correo: account.correo,
      usuario: account.correo,
      clave: account.password,
      pin: account.pin || '',
      nota: account.notas || '',
      wallpaper: wallpaperNombre,
      cupo_maximo: account.limite_entregas || 1,
      entregas_actuales: account.total_entregas || 0,
      estado: account.estado || 'DISPONIBLE'
    };

    return res.json({
      codigo: 0,
      mensaje: `Datos de entrega directa recuperados exitosamente.`,
      data: payload
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener datos de prueba: ' + err.message });
  }
});

// ==============================================================================
// 5. DELIVERY HISTORY (HISTORIAL DE RECLAMOS)
// ==============================================================================
router.get('/deliveries', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt((req.query.limit as string) || '30', 10)));
    const offset = (page - 1) * limit;

    const count = (db.prepare('SELECT COUNT(*) as total FROM historial_entregas_cuentas').get() as any)?.total || 0;

    const items = db.prepare(`
      SELECT *
      FROM historial_entregas_cuentas
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset);

    return res.json({
      codigo: 0,
      mensaje: 'Historial de entregas recuperado.',
      data: {
        items,
        page,
        limit,
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al obtener historial de entregas: ' + err.message });
  }
});

// ==============================================================================
// 6. REINICIAR DATOS DESDE CERO (RESET INVENTARIO & CATEGORÍAS) (SUPERADMIN ONLY)
// ==============================================================================
router.post('/reset-all', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  // Strict Permission: ONLY SUPERADMIN can reset entire accounts catalog
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para reiniciar el inventario.'
    });
  }

  try {
    const db = getDb();
    db.transaction(() => {
      // 1. Unlink from junction table
      db.prepare('DELETE FROM cuentas_wallpapers').run();
      // 2. Unlink wallpapers from direct account relations
      db.prepare('UPDATE wallpapers SET cuenta_id = NULL, tiene_regalo = 0').run();
      // 3. Delete accounts and categories
      db.prepare('DELETE FROM cuentas_regalo').run();
      db.prepare('DELETE FROM categorias_cuentas').run();
      try {
        db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('cuentas_regalo', 'categorias_cuentas', 'cuentas_wallpapers')").run();
      } catch (_) {}
    })();

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('RESET_INVENTARIO_CUENTAS', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', 'Reinicio total de cuentas de regalo y categorías de cuentas');

    return res.json({
      codigo: 0,
      mensaje: 'Todo el inventario de cuentas y categorías ha sido reiniciado desde cero exitosamente.'
    });
  } catch (err: any) {
    console.error('Error in POST /api/admin/accounts/reset-all:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al reiniciar datos: ' + err.message });
  }
});

export default router;
