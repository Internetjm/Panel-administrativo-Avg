import { Router, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import {
  uploadWallpaperToTelegram,
  getTelegramConfig,
  publishAccountToTelegramTopic,
  getTelegramAccountsConfig,
  escapeHtml,
  notifyAccountLinkedToWallpaper
} from '../services/telegramService';
import { env } from '../config/env';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024 }
});

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// GET /api/admin/wallpapers - List with pagination, search, and filters
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt((req.query.limit as string) || '20', 10)));
    const offset = (page - 1) * limit;

    const category = req.query.category as string | undefined;
    const search = req.query.search as string | undefined;
    const premium = req.query.premium as string | undefined; // '0', '1'
    const status = req.query.status as string | undefined; // '0', '1' (activo)
    const orientation = req.query.orientation as string | undefined;
    const uploader = req.query.uploader as string | undefined;

    let whereClauses: string[] = [];
    let params: any[] = [];

    if (category && category !== 'all' && category.trim() !== '') {
      whereClauses.push('w.categoria = ?');
      params.push(category.trim());
    }

    if (search && search.trim() !== '') {
      whereClauses.push('(w.nombre LIKE ? OR w.tags LIKE ? OR w.descripcion LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (premium !== undefined && premium !== 'all' && premium !== '') {
      whereClauses.push('w.es_premium = ?');
      params.push(parseInt(premium, 10));
    }

    if (status !== undefined && status !== 'all' && status !== '') {
      whereClauses.push('w.activo = ?');
      params.push(parseInt(status, 10));
    }

    if (orientation && orientation !== 'all') {
      whereClauses.push('w.orientacion = ?');
      params.push(orientation);
    }

    if (uploader && uploader !== 'all' && uploader.trim() !== '') {
      whereClauses.push('(w.creado_por = ? OR w.autor = ?)');
      params.push(uploader.trim(), uploader.trim());
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM wallpapers w ${whereSql}`).get(...params) as { total: number };
    const total = countRow.total;
    const totalPages = Math.ceil(total / limit);

    const items = db.prepare(`
      SELECT 
        w.*,
        u.nombre as creador_nombre,
        u.rol as creador_rol,
        cr.id as cuenta_id,
        cr.correo as cuenta_correo,
        cr.password as cuenta_password,
        cr.pin as cuenta_pin,
        cr.categoria_nombre as cuenta_categoria,
        cr.estado as cuenta_estado,
        cr.categoria_cuenta_id as cuenta_categoria_id,
        cr.notas as cuenta_notas,
        cr.limite_entregas as cuenta_limite_entregas,
        cr.total_entregas as cuenta_total_entregas,
        w.avg_profile_id as profile_id,
        ap.name as avg_profile_name,
        ap.country as avg_profile_country,
        ap.carrier as avg_profile_carrier,
        ap.method as avg_profile_method
      FROM wallpapers w
      LEFT JOIN usuarios_admin u ON (u.usuario = w.creado_por OR u.id = w.usuario_id)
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
      LEFT JOIN avg_vpn_profiles ap ON ap.id = w.avg_profile_id
      ${whereSql}
      GROUP BY w.cod_wallpaper
      ORDER BY w.cod_wallpaper DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    return res.json({
      codigo: 0,
      mensaje: 'Wallpapers administrativos recuperados.',
      data: {
        items,
        page,
        limit,
        total,
        totalPages
      }
    });
  } catch (err: any) {
    console.error('[AdminWallpapers] Error en GET /:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar wallpapers.' });
  }
});

// GET /api/admin/wallpapers/:id - Single wallpaper detail
router.get('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const item = db.prepare(`
      SELECT 
        w.*,
        u.nombre as creador_nombre,
        u.rol as creador_rol,
        cr.id as cuenta_id,
        cr.correo as cuenta_correo,
        cr.password as cuenta_password,
        cr.pin as cuenta_pin,
        cr.categoria_nombre as cuenta_categoria,
        cr.estado as cuenta_estado,
        cr.categoria_cuenta_id as cuenta_categoria_id,
        cr.notas as cuenta_notas,
        cr.limite_entregas as cuenta_limite_entregas,
        cr.total_entregas as cuenta_total_entregas,
        w.avg_profile_id as profile_id,
        ap.name as avg_profile_name,
        ap.country as avg_profile_country,
        ap.carrier as avg_profile_carrier,
        ap.method as avg_profile_method
      FROM wallpapers w
      LEFT JOIN usuarios_admin u ON (u.usuario = w.creado_por OR u.id = w.usuario_id)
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
      LEFT JOIN avg_vpn_profiles ap ON ap.id = w.avg_profile_id
      WHERE w.cod_wallpaper = ?
    `).get(req.params.id);
    if (!item) {
      return res.status(404).json({ codigo: 1, mensaje: 'Wallpaper no encontrado.' });
    }
    return res.json({ codigo: 0, mensaje: 'Wallpaper encontrado.', data: item });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al consultar wallpaper.' });
  }
});

// POST /api/admin/wallpapers - Create single wallpaper or batch pack
router.post('/', requireAdminAuth, upload.array('files', 20), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    const files = req.files as Express.Multer.File[] | undefined;

    // Support single file via body/json or files uploaded
    let itemsToProcess: Array<{
      nombre: string;
      descripcion?: string;
      categoria: string;
      tags?: string;
      url_imagen?: string;
      es_premium?: number;
      activo?: number;
      orientacion?: string;
      resolucion?: string;
      autor?: string;
      buffer?: Buffer;
      mimeType?: string;
      filename?: string;
    }> = [];

    // Pre-load active database categories for validation and routing
    const allDbCats = db.prepare('SELECT cod_categoria, nombre, chat_id, message_thread_id FROM categorias WHERE activo = 1 ORDER BY orden ASC, nombre ASC').all() as any[];
    const defaultCatName = allDbCats.length > 0 ? allDbCats[0].nombre : 'General';

    // Case 1: Multiple binary files uploaded as multipart
    if (files && files.length > 0) {
      // Body may contain common fields or an array of metadata
      const defaultCategory = req.body.categoria || defaultCatName;
      const defaultPremium = req.body.es_premium === '1' || req.body.es_premium === true ? 1 : 0;
      const defaultAuthor = req.body.autor || req.admin?.nombre || 'AVG Studios';
      const defaultTags = req.body.tags || '';

      // Check if metadata JSON list was sent for batch items
      let metadataList: any[] = [];
      if (req.body.pack_metadata) {
        try {
          metadataList = JSON.parse(req.body.pack_metadata);
        } catch (e) {
          // ignore parse error
        }
      }

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const meta = metadataList[i] || {};
        const cleanName = meta.nombre || (files.length === 1 && req.body.nombre ? req.body.nombre.trim() : file.originalname.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));

        itemsToProcess.push({
          nombre: cleanName,
          descripcion: meta.descripcion || req.body.descripcion || '',
          categoria: meta.categoria || defaultCategory,
          tags: meta.tags || defaultTags,
          es_premium: meta.es_premium !== undefined ? (meta.es_premium ? 1 : 0) : defaultPremium,
          activo: 1,
          orientacion: meta.orientacion || 'portrait',
          resolucion: meta.resolucion || '1080x1920',
          autor: meta.autor || defaultAuthor,
          buffer: file.buffer,
          mimeType: file.mimetype,
          filename: file.originalname
        });
      }
    } else if (req.body.nombre) {
      // Case 2: JSON payload (single wallpaper, either with url_imagen or imagen_base64)
      let buffer: Buffer | undefined;
      let mimeType = 'image/jpeg';
      let filename = 'wallpaper.jpg';

      if (req.body.imagen_base64) {
        const raw = req.body.imagen_base64;
        const matches = raw.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,(.+)$/);
        if (matches) {
          mimeType = matches[1];
          buffer = Buffer.from(matches[2], 'base64');
        } else {
          buffer = Buffer.from(raw, 'base64');
        }
      }

      itemsToProcess.push({
        nombre: req.body.nombre,
        descripcion: req.body.descripcion || '',
        categoria: req.body.categoria || defaultCatName,
        tags: req.body.tags || '',
        url_imagen: req.body.url_imagen || '',
        es_premium: req.body.es_premium === 1 || req.body.es_premium === '1' ? 1 : 0,
        activo: req.body.activo !== undefined ? (req.body.activo ? 1 : 0) : 1,
        orientacion: req.body.orientacion || 'portrait',
        resolucion: req.body.resolucion || '1080x1920',
        autor: req.body.autor || req.admin?.nombre || 'AVG Studios',
        buffer,
        mimeType,
        filename
      });
    } else {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'Debe adjuntar al menos una imagen o proporcionar nombre y categoría.'
      });
    }

    const createdItems: any[] = [];
    const insertStmt = db.prepare(`
      INSERT INTO wallpapers (
        nombre, descripcion, categoria, tags, url_imagen, telegram_file_id,
        telegram_chat_id, telegram_message_id, telegram_file_unique_id,
        es_premium, activo, orientacion, resolucion, autor, creado_por, usuario_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of itemsToProcess) {
      let finalFileId = '';
      let finalFileUniqueId = '';
      let finalChatId = '';
      let finalMessageId = '';
      let finalUrl = item.url_imagen || '';

      // Match category strictly against existing database categories
      const reqCat = (item.categoria || '').trim();
      let matchedCat = allDbCats.find(c => c.nombre.toLowerCase() === reqCat.toLowerCase());
      if (!matchedCat && reqCat) {
        matchedCat = db.prepare('SELECT cod_categoria, nombre, chat_id, message_thread_id FROM categorias WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?))').get(reqCat) as any;
      }
      if (!matchedCat && allDbCats.length > 0) {
        matchedCat = allDbCats[0];
      }

      const canonicalCategory = matchedCat ? matchedCat.nombre : (reqCat || defaultCatName);
      item.categoria = canonicalCategory;

      const tgConfig = getTelegramConfig(matchedCat?.chat_id);
      const targetChatId = matchedCat?.chat_id || tgConfig.chatId;
      const targetThreadId = matchedCat?.message_thread_id;

      if (item.buffer) {
        const caption = `🌅 <b>Nuevo Wallpaper AVG</b>\n\n📛 <b>Nombre:</b> ${escapeHtml(item.nombre)}\n📁 <b>Categoría:</b> #${escapeHtml(item.categoria.replace(/[^a-zA-Z0-9]/g, ''))}\n💎 <b>Tipo:</b> ${item.es_premium ? '🔒 Premium' : '🆓 Gratuito'}\n👤 <b>Autor:</b> ${escapeHtml(item.autor)}\n\n<i>Almacenado seguro por AVG API.</i>`;

        const tgResult = await uploadWallpaperToTelegram(
          item.buffer,
          item.filename || 'avg_wallpaper.jpg',
          item.mimeType || 'image/jpeg',
          caption,
          targetChatId,
          targetThreadId
        );

        if (tgResult.success && tgResult.fileId) {
          finalFileId = tgResult.fileId;
          finalFileUniqueId = tgResult.fileUniqueId || '';
          finalChatId = tgResult.chatId || '';
          finalMessageId = tgResult.messageId ? String(tgResult.messageId) : '';
        }
      }

      const resInsert = insertStmt.run(
        item.nombre,
        item.descripcion || '',
        item.categoria,
        item.tags || '',
        finalUrl || '/api/wallpapers/pending/image',
        finalFileId,
        finalChatId,
        finalMessageId,
        finalFileUniqueId,
        item.es_premium || 0,
        item.activo !== undefined ? item.activo : 1,
        item.orientacion || 'portrait',
        item.resolucion || '1080x1920',
        item.autor || 'AVG Studios',
        req.admin?.usuario || 'admin',
        req.admin?.id || 1
      );

      const newId = resInsert.lastInsertRowid;

      // Always save local backup of binary buffer if provided
      if (item.buffer) {
        try {
          const exts = ['.jpg', '.jpeg', '.png', '.webp'];
          for (const ext of exts) {
            const oldP = path.join(UPLOADS_DIR, `${newId}${ext}`);
            if (fs.existsSync(oldP)) {
              try { fs.unlinkSync(oldP); } catch (_) {}
            }
          }
          const localPath = path.join(UPLOADS_DIR, `${newId}.jpg`);
          fs.writeFileSync(localPath, item.buffer);
        } catch (fsErr) {
          console.warn('[AdminWallpapers] No se pudo guardar copia local en disco:', fsErr);
        }
      }

      // Canonical persistent image URL
      finalUrl = `/api/wallpapers/${newId}/image`;
      db.prepare('UPDATE wallpapers SET url_imagen = ? WHERE cod_wallpaper = ?').run(finalUrl, newId);

      // Account / Gift Association (Asociar cuenta con correo, contraseña, pin, nota y límite)
      // Solo para wallpapers premium: a los free no debe aparecerles regalo
      let linkedAccountId = (item.es_premium && req.body.cuenta_id) ? parseInt(req.body.cuenta_id, 10) : null;
      if (item.es_premium && !linkedAccountId && req.body.cuenta_correo && req.body.cuenta_password) {
        let catId = req.body.cuenta_categoria_id ? parseInt(req.body.cuenta_categoria_id, 10) : null;
        let catNombre = 'Netflix Premium';
        let catChatId = '';
        let catThreadId = 0;

        if (catId) {
          const catRow = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas WHERE id = ?').get(catId) as any;
          if (catRow) {
            catNombre = catRow.nombre;
            catChatId = catRow.chat_id || '';
            catThreadId = catRow.message_thread_id ? Number(catRow.message_thread_id) : 0;
          }
        } else {
          const firstCat = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas ORDER BY id ASC LIMIT 1').get() as any;
          if (firstCat) {
            catId = firstCat.id;
            catNombre = firstCat.nombre;
            catChatId = firstCat.chat_id || '';
            catThreadId = firstCat.message_thread_id ? Number(firstCat.message_thread_id) : 0;
          }
        }

        if (catId) {
          const limitVal = req.body.cuenta_limite_entregas ? Math.max(1, parseInt(req.body.cuenta_limite_entregas, 10)) : 1;
          const notasVal = req.body.cuenta_notas ? String(req.body.cuenta_notas).trim() : '';
          const pinVal = req.body.cuenta_pin ? String(req.body.cuenta_pin).trim() : '';
          const correoVal = String(req.body.cuenta_correo).trim();
          const passVal = String(req.body.cuenta_password).trim();

          const tgAccountsConfig = getTelegramAccountsConfig(catChatId);
          const targetChatId = catChatId || tgAccountsConfig.chatId;

          // 1. Insert into database first to get real account ID
          const insAcc = db.prepare(`
            INSERT INTO cuentas_regalo (
              categoria_cuenta_id, categoria_nombre, correo, password, pin,
              notas, wallpaper_id, estado, creado_por,
              telegram_message_id, telegram_chat_id, telegram_thread_id,
              limite_entregas, total_entregas, activo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'DISPONIBLE', ?, '', ?, ?, ?, 0, 1)
          `).run(
            catId,
            catNombre,
            correoVal,
            passVal,
            pinVal,
            notasVal,
            newId,
            req.admin?.usuario || 'admin',
            targetChatId,
            catThreadId,
            limitVal
          );
          linkedAccountId = Number(insAcc.lastInsertRowid);

          // 2. Publish account card to Telegram Topic
          let tgMessageId = '';
          if (tgAccountsConfig.token && targetChatId) {
            try {
              const pubResult = await publishAccountToTelegramTopic({
                accountId: linkedAccountId,
                categoriaNombre: catNombre,
                correo: correoVal,
                password: passVal,
                pin: pinVal,
                notas: notasVal,
                limiteEntregas: limitVal,
                wallpaperNombre: item.nombre,
                creadoPor: req.admin?.usuario || 'admin',
                customChatId: targetChatId,
                messageThreadId: catThreadId || undefined
              });
              if (pubResult.success && pubResult.messageId) {
                tgMessageId = String(pubResult.messageId);
                db.prepare('UPDATE cuentas_regalo SET telegram_message_id = ? WHERE id = ?').run(tgMessageId, linkedAccountId);
              }
            } catch (tgErr) {
              console.error('[AdminWallpapers] Error al publicar cuenta en Telegram:', tgErr);
            }
          }
        }
      }

      if (item.es_premium && linkedAccountId) {
        db.prepare('UPDATE wallpapers SET cuenta_id = ?, tiene_regalo = 1 WHERE cod_wallpaper = ?').run(linkedAccountId, newId);
        db.prepare('UPDATE cuentas_regalo SET wallpaper_id = ? WHERE id = ?').run(newId, linkedAccountId);
        // Also ensure relationship in junction table cuentas_wallpapers
        db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)').run(linkedAccountId, newId);

        // If existing account was linked, notify Telegram topic
        if (req.body.cuenta_id) {
          try {
            const existingAcc = db.prepare(`
              SELECT cr.*, cc.chat_id as cat_chat_id, cc.message_thread_id as cat_thread_id
              FROM cuentas_regalo cr
              LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
              WHERE cr.id = ?
            `).get(linkedAccountId) as any;
            if (existingAcc) {
              const tgAccConf = getTelegramAccountsConfig(existingAcc.cat_chat_id || existingAcc.telegram_chat_id);
              const tChatId = existingAcc.cat_chat_id || existingAcc.telegram_chat_id || tgAccConf.chatId;
              const tThreadId = existingAcc.cat_thread_id || existingAcc.telegram_thread_id;
              notifyAccountLinkedToWallpaper({
                accountId: existingAcc.id,
                categoriaNombre: existingAcc.categoria_nombre,
                correo: existingAcc.correo,
                wallpaperNombre: item.nombre,
                notas: existingAcc.notas,
                limiteEntregas: existingAcc.limite_entregas || 1,
                totalEntregas: existingAcc.total_entregas || 0,
                creadoPor: req.admin?.usuario || 'admin',
                customChatId: tChatId,
                messageThreadId: tThreadId ? Number(tThreadId) : undefined
              }).catch(err => console.warn('[AdminWallpapers] Error al notificar vinculación a Telegram:', err));
            }
          } catch (_) {}
        }
      } else {
        db.prepare('UPDATE wallpapers SET cuenta_id = NULL, tiene_regalo = ? WHERE cod_wallpaper = ?').run(item.es_premium ? 1 : 0, newId);
      }

      createdItems.push({
        cod_wallpaper: newId,
        nombre: item.nombre,
        categoria: item.categoria,
        url_imagen: finalUrl,
        es_premium: item.es_premium,
        cuenta_id: linkedAccountId,
        telegram_stored: Boolean(finalFileId)
      });
    }

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('CREAR_WALLPAPER', ?, ?, ?)
    `).run(req.admin?.usuario || 'admin', req.ip || '127.0.0.1', `Creados ${createdItems.length} wallpapers`);

    return res.status(201).json({
      codigo: 0,
      mensaje: createdItems.length === 1 ? 'Wallpaper creado con éxito.' : `Pack de ${createdItems.length} wallpapers subido con éxito.`,
      data: createdItems.length === 1 ? createdItems[0] : createdItems
    });
  } catch (err: any) {
    console.error('[AdminWallpapers] Error en POST /:', err);
    return res.status(500).json({ codigo: 1, mensaje: `Error al crear wallpaper: ${err.message}` });
  }
});

// PUT /api/admin/wallpapers/:id - Update wallpaper
router.put('/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'El wallpaper no existe.' });
    }

    const {
      nombre,
      descripcion,
      categoria,
      tags,
      url_imagen,
      es_premium,
      activo,
      orientacion,
      resolucion,
      autor,
      cuenta_id,
      cuenta_correo,
      cuenta_password,
      cuenta_pin,
      cuenta_categoria_id,
      cuenta_notas,
      cuenta_limite_entregas,
      crear_nueva_cuenta,
      tiene_regalo
    } = req.body;

    const hasCuentaIdField = Object.prototype.hasOwnProperty.call(req.body, 'cuenta_id');
    const createNewAccountRequested = Boolean(crear_nueva_cuenta);
    let finalCuentaId: number | null = createNewAccountRequested
      ? null
      : hasCuentaIdField
        ? (cuenta_id ? parseInt(String(cuenta_id), 10) : null)
        : existing.cuenta_id;

    if (finalCuentaId !== null && (!Number.isInteger(finalCuentaId) || finalCuentaId <= 0)) {
      finalCuentaId = null;
    }

    // If explicitly unlinking or changing the primary account, remove old link from this wallpaper
    if (
      (hasCuentaIdField && finalCuentaId !== existing.cuenta_id) ||
      (createNewAccountRequested && existing.cuenta_id)
    ) {
      if (existing.cuenta_id) {
        db.prepare('DELETE FROM cuentas_wallpapers WHERE cuenta_id = ? AND wallpaper_id = ?').run(existing.cuenta_id, id);
        db.prepare('UPDATE cuentas_regalo SET wallpaper_id = NULL WHERE id = ? AND wallpaper_id = ?').run(existing.cuenta_id, id);
      }
      if (hasCuentaIdField && finalCuentaId === null && !cuenta_correo) {
        // Explicit unlink requested: clear all direct account links on this wallpaper
        db.prepare('DELETE FROM cuentas_wallpapers WHERE wallpaper_id = ?').run(id);
        db.prepare('UPDATE cuentas_regalo SET wallpaper_id = NULL WHERE wallpaper_id = ?').run(id);
      }
    }

    // If new credentials submitted directly
    if (cuenta_correo && cuenta_password) {
      if (finalCuentaId && !createNewAccountRequested) {
        // Update existing account
        db.prepare(`
          UPDATE cuentas_regalo SET
            correo = ?,
            password = ?,
            pin = COALESCE(?, pin),
            categoria_cuenta_id = COALESCE(?, categoria_cuenta_id),
            notas = COALESCE(?, notas),
            limite_entregas = COALESCE(?, limite_entregas)
          WHERE id = ?
        `).run(
          String(cuenta_correo).trim(),
          String(cuenta_password).trim(),
          cuenta_pin !== undefined ? String(cuenta_pin).trim() : null,
          cuenta_categoria_id ? parseInt(cuenta_categoria_id, 10) : null,
          cuenta_notas !== undefined ? String(cuenta_notas).trim() : null,
          cuenta_limite_entregas ? Math.max(1, parseInt(cuenta_limite_entregas, 10)) : null,
          finalCuentaId
        );
        db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)').run(finalCuentaId, id);
      } else {
        // Create new account linked to this wallpaper
        let catId = cuenta_categoria_id ? parseInt(cuenta_categoria_id, 10) : null;
        let catNombre = 'Netflix Premium';
        let catChatId = '';
        let catThreadId = 0;

        if (catId) {
          const catRow = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas WHERE id = ?').get(catId) as any;
          if (catRow) {
            catNombre = catRow.nombre;
            catChatId = catRow.chat_id || '';
            catThreadId = catRow.message_thread_id ? Number(catRow.message_thread_id) : 0;
          }
        } else {
          const firstCat = db.prepare('SELECT id, nombre, chat_id, message_thread_id FROM categorias_cuentas ORDER BY id ASC LIMIT 1').get() as any;
          if (firstCat) {
            catId = firstCat.id;
            catNombre = firstCat.nombre;
            catChatId = firstCat.chat_id || '';
            catThreadId = firstCat.message_thread_id ? Number(firstCat.message_thread_id) : 0;
          }
        }

        if (!catId) {
          return res.status(400).json({
            codigo: 1,
            mensaje: 'No existe ninguna categoría de cuentas creada. Crea primero una categoría en "Cuentas & Regalos".'
          });
        }

        const limitVal = cuenta_limite_entregas ? Math.max(1, parseInt(cuenta_limite_entregas, 10)) : 1;
        const notasVal = cuenta_notas ? String(cuenta_notas).trim() : '';
        const pinVal = cuenta_pin ? String(cuenta_pin).trim() : '';
        const correoVal = String(cuenta_correo).trim();
        const passVal = String(cuenta_password).trim();

        const tgAccountsConfig = getTelegramAccountsConfig(catChatId);
        const targetChatId = catChatId || tgAccountsConfig.chatId;

        // 1. Insert into database first
        const insAcc = db.prepare(`
          INSERT INTO cuentas_regalo (
            categoria_cuenta_id, categoria_nombre, correo, password, pin,
            notas, wallpaper_id, estado, creado_por,
            telegram_message_id, telegram_chat_id, telegram_thread_id,
            limite_entregas, total_entregas, activo
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'DISPONIBLE', ?, '', ?, ?, ?, 0, 1)
        `).run(
          catId,
          catNombre,
          correoVal,
          passVal,
          pinVal,
          notasVal,
          id,
          req.admin?.usuario || 'admin',
          targetChatId,
          catThreadId,
          limitVal
        );
        finalCuentaId = Number(insAcc.lastInsertRowid);
        db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)').run(finalCuentaId, id);

        // 2. Publish account card to Telegram Topic (best effort)
        let tgMessageId = '';
        if (tgAccountsConfig.token && targetChatId) {
          try {
            const pubResult = await publishAccountToTelegramTopic({
              accountId: finalCuentaId,
              categoriaNombre: catNombre,
              correo: correoVal,
              password: passVal,
              pin: pinVal,
              notas: notasVal,
              limiteEntregas: limitVal,
              wallpaperNombre: nombre || existing.nombre,
              creadoPor: req.admin?.usuario || 'admin',
              customChatId: targetChatId,
              messageThreadId: catThreadId || undefined
            });
            if (pubResult.success && pubResult.messageId) {
              tgMessageId = String(pubResult.messageId);
              db.prepare('UPDATE cuentas_regalo SET telegram_message_id = ? WHERE id = ?').run(tgMessageId, finalCuentaId);
            }
          } catch (tgErr) {
            console.error('[AdminWallpapers] Error al publicar cuenta en Telegram:', tgErr);
          }
        }
      }
    } else if (finalCuentaId) {
      db.prepare('INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id) VALUES (?, ?)').run(finalCuentaId, id);
      if (hasCuentaIdField && finalCuentaId !== existing.cuenta_id) {
        try {
          const existingAcc = db.prepare(`
            SELECT cr.*, cc.chat_id as cat_chat_id, cc.message_thread_id as cat_thread_id
            FROM cuentas_regalo cr
            LEFT JOIN categorias_cuentas cc ON cc.id = cr.categoria_cuenta_id
            WHERE cr.id = ?
          `).get(finalCuentaId) as any;
          if (existingAcc) {
            const tgAccConf = getTelegramAccountsConfig(existingAcc.cat_chat_id || existingAcc.telegram_chat_id);
            const tChatId = existingAcc.cat_chat_id || existingAcc.telegram_chat_id || tgAccConf.chatId;
            const tThreadId = existingAcc.cat_thread_id || existingAcc.telegram_thread_id;
            notifyAccountLinkedToWallpaper({
              accountId: existingAcc.id,
              categoriaNombre: existingAcc.categoria_nombre,
              correo: existingAcc.correo,
              wallpaperNombre: nombre || existing.nombre,
              notas: existingAcc.notas,
              limiteEntregas: existingAcc.limite_entregas || 1,
              totalEntregas: existingAcc.total_entregas || 0,
              creadoPor: req.admin?.usuario || 'admin',
              customChatId: tChatId,
              messageThreadId: tThreadId ? Number(tThreadId) : undefined
            }).catch(err => console.warn('[AdminWallpapers] Error al notificar vinculación a Telegram en PUT:', err));
          }
        } catch (_) {}
      }
    }

    // Only premium wallpapers can have gifts or linked accounts
    const effectiveIsPremium = es_premium !== undefined ? (es_premium ? 1 : 0) : existing.es_premium;
    if (effectiveIsPremium === 0) {
      finalCuentaId = null;
      db.prepare('DELETE FROM cuentas_wallpapers WHERE wallpaper_id = ?').run(id);
      if (existing.cuenta_id) {
        db.prepare('UPDATE cuentas_regalo SET wallpaper_id = NULL WHERE wallpaper_id = ?').run(id);
      }
    }
    const finalTieneRegalo = effectiveIsPremium === 1 ? (tiene_regalo !== undefined ? (tiene_regalo ? 1 : 0) : 1) : 0;

    let finalCategoria = categoria;
    if (categoria !== undefined && categoria !== null && String(categoria).trim() !== '') {
      const trimmedCat = String(categoria).trim();
      const matched = db.prepare('SELECT nombre FROM categorias WHERE LOWER(TRIM(nombre)) = LOWER(TRIM(?))').get(trimmedCat) as any;
      finalCategoria = matched ? matched.nombre : trimmedCat;
    }

    // Optional 1-to-1 AVG VPN Profile association (profile_id / avg_profile_id)
    const hasProfileField =
      Object.prototype.hasOwnProperty.call(req.body, 'profile_id') ||
      Object.prototype.hasOwnProperty.call(req.body, 'avg_profile_id');
    let finalAvgProfileId: string | null = existing.avg_profile_id || null;

    if (hasProfileField) {
      const rawProfileId =
        req.body.profile_id !== undefined ? req.body.profile_id : req.body.avg_profile_id;
      const trimmedProfileId =
        rawProfileId === null || rawProfileId === undefined ? '' : String(rawProfileId).trim();

      if (!trimmedProfileId) {
        finalAvgProfileId = null;
      } else {
        const profileExists = db
          .prepare('SELECT id, name FROM avg_vpn_profiles WHERE id = ?')
          .get(trimmedProfileId) as { id: string; name: string } | undefined;
        if (!profileExists) {
          return res.status(404).json({
            codigo: 1,
            mensaje: `El perfil AVG "${trimmedProfileId}" no existe.`
          });
        }

        const conflictWall = db
          .prepare('SELECT cod_wallpaper, nombre FROM wallpapers WHERE avg_profile_id = ? AND cod_wallpaper != ?')
          .get(trimmedProfileId, id) as { cod_wallpaper: number; nombre: string } | undefined;
        if (conflictWall) {
          return res.status(409).json({
            codigo: 1,
            mensaje: `El perfil "${profileExists.name}" ya está asociado 1 a 1 al wallpaper #${conflictWall.cod_wallpaper} ("${conflictWall.nombre}"). Desasócialo primero.`
          });
        }

        finalAvgProfileId = trimmedProfileId;
      }
    }

    db.prepare(`
      UPDATE wallpapers SET
        nombre = COALESCE(?, nombre),
        descripcion = COALESCE(?, descripcion),
        categoria = COALESCE(?, categoria),
        tags = COALESCE(?, tags),
        url_imagen = COALESCE(?, url_imagen),
        es_premium = COALESCE(?, es_premium),
        activo = COALESCE(?, activo),
        orientacion = COALESCE(?, orientacion),
        resolucion = COALESCE(?, resolucion),
        autor = COALESCE(?, autor),
        cuenta_id = ?,
        tiene_regalo = ?,
        avg_profile_id = ?
      WHERE cod_wallpaper = ?
    `).run(
      nombre,
      descripcion,
      finalCategoria,
      tags,
      url_imagen,
      es_premium !== undefined ? (es_premium ? 1 : 0) : undefined,
      activo !== undefined ? (activo ? 1 : 0) : undefined,
      orientacion,
      resolucion,
      autor,
      finalCuentaId,
      finalTieneRegalo,
      finalAvgProfileId,
      id
    );

    const updated = db.prepare(`
      SELECT 
        w.*,
        cr.id as cuenta_id,
        cr.correo as cuenta_correo,
        cr.password as cuenta_password,
        cr.pin as cuenta_pin,
        cr.categoria_nombre as cuenta_categoria,
        cr.estado as cuenta_estado,
        cr.categoria_cuenta_id as cuenta_categoria_id,
        cr.notas as cuenta_notas,
        cr.limite_entregas as cuenta_limite_entregas,
        cr.total_entregas as cuenta_total_entregas,
        w.avg_profile_id as profile_id,
        ap.name as avg_profile_name,
        ap.country as avg_profile_country,
        ap.carrier as avg_profile_carrier,
        ap.method as avg_profile_method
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
      LEFT JOIN avg_vpn_profiles ap ON ap.id = w.avg_profile_id
      WHERE w.cod_wallpaper = ?
    `).get(id);

    return res.json({ codigo: 0, mensaje: 'Wallpaper actualizado exitosamente.', data: updated });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar wallpaper.' });
  }
});

// DELETE /api/admin/wallpapers/:id - Delete wallpaper (SUPERADMIN ONLY)
router.delete('/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  // Strict Permission: ONLY SUPERADMIN can delete wallpapers
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({
      codigo: 1,
      mensaje: 'Acceso denegado: Solo el SUPERADMIN tiene autorización para eliminar fondos de pantalla.'
    });
  }

  try {
    const { id } = req.params;
    const db = getDb();

    const existing = db.prepare('SELECT * FROM wallpapers WHERE cod_wallpaper = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'El wallpaper no existe o ya fue eliminado.' });
    }

    // Safe transaction cleanup: remove associated relations without touching Telegram content
    db.transaction(() => {
      // 1. Delete relations from junction table cuentas_wallpapers
      db.prepare('DELETE FROM cuentas_wallpapers WHERE wallpaper_id = ?').run(id);
      // 2. Unlink any direct reference in cuentas_regalo
      db.prepare('UPDATE cuentas_regalo SET wallpaper_id = NULL WHERE wallpaper_id = ?').run(id);
      // 3. Remove view, download and favorite tracking
      db.prepare('DELETE FROM wallpaper_favoritos WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpaper_vistas WHERE wallpaper_id = ?').run(id);
      db.prepare('DELETE FROM wallpaper_descargas WHERE wallpaper_id = ?').run(id);
      // 4. Finally delete the wallpaper record
      db.prepare('DELETE FROM wallpapers WHERE cod_wallpaper = ?').run(id);
    })();

    // Remove local file backup from disk if exists
    try {
      const exts = ['.jpg', '.jpeg', '.png', '.webp'];
      for (const ext of exts) {
        const oldP = path.join(UPLOADS_DIR, `${id}${ext}`);
        if (fs.existsSync(oldP)) {
          fs.unlinkSync(oldP);
        }
      }
    } catch (_) {}

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_WALLPAPER', ?, ?, ?)
    `).run(
      req.admin?.usuario || 'admin',
      req.ip || '127.0.0.1',
      `Fondo eliminado ID: ${id}, Nombre: "${existing.nombre}", Categoría: "${existing.categoria}"`
    );

    return res.json({
      codigo: 0,
      mensaje: `Wallpaper "${existing.nombre}" eliminado exitosamente.`,
      data: { id: Number(id) }
    });
  } catch (err: any) {
    console.error('Error in DELETE /api/admin/wallpapers/:id:', err);
    return res.status(500).json({ codigo: 1, mensaje: 'Error al eliminar wallpaper: ' + (err.message || '') });
  }
});

export default router;
