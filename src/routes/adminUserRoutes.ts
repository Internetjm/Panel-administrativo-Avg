import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../config/db';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';

const router = Router();

// GET /api/admin/users - Get all admin accounts, mobile app users, and permissions matrix
router.get('/', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = getDb();
    
    // Administrative team members
    const admins = db.prepare(`
      SELECT id, usuario, nombre, email, rol, activo, creado_en, ultimo_login
      FROM usuarios_admin
      ORDER BY id ASC
    `).all();

    // App registered users
    const appUsers = db.prepare(`
      SELECT cod_usuario, ide_usuario, nom_usuario, cor_usuario, est_usuario, cod_rolusua, ide_devices
      FROM usuarios
      ORDER BY cod_usuario DESC
      LIMIT 100
    `).all();

    // Permissions matrix definition for transparency across the platform
    const permissionsMatrix = [
      {
        action: 'Renombrar Categorías & Sincronizar Temas Telegram',
        description: 'Cambiar el nombre de las categorías existentes y actualizar automáticamente el título del tema en Telegram',
        superadmin: true,
        editor: false,
        moderador: false,
        contenido: false
      },
      {
        action: 'Eliminar Categorías',
        description: 'Borrar categorías del catálogo y reasignar fondos vinculados',
        superadmin: true,
        editor: false,
        moderador: false,
        contenido: false
      },
      {
        action: 'Configuración de Telegram Bot & API Keys',
        description: 'Modificar tokens del bot, chat ID del supergrupo y clave de Gemini AI',
        superadmin: true,
        editor: false,
        moderador: false,
        contenido: false
      },
      {
        action: 'Gestión de Cuentas Administrativas & Roles',
        description: 'Crear, editar roles, suspender o dar de baja a usuarios administradores',
        superadmin: true,
        editor: false,
        moderador: false,
        contenido: false
      },
      {
        action: 'Eliminación Exclusiva de Recursos (Wallpapers, Cuentas, Categorías)',
        description: 'Eliminar fondos de pantalla, cuentas de regalo, categorías e inventario (Restringido)',
        superadmin: true,
        editor: false,
        moderador: false,
        contenido: false
      },
      {
        action: 'Crear Nuevas Categorías',
        description: 'Registrar nuevas categorías en el catálogo con creación de temas',
        superadmin: true,
        editor: true,
        moderador: false,
        contenido: false
      },
      {
        action: 'Subida y Gestión de Wallpapers',
        description: 'Subir fondos individuales o por paquetes, asignar etiquetas y categorías',
        superadmin: true,
        editor: true,
        moderador: true,
        contenido: true
      },
      {
        action: 'Generación de Descripciones con Gemini AI',
        description: 'Autocompletar títulos, descripciones y tags visuales usando inteligencia artificial',
        superadmin: true,
        editor: true,
        moderador: false,
        contenido: true
      },
      {
        action: 'Ver Estadísticas & Auditoría de Seguridad',
        description: 'Métricas de descargas, conversión y registro de actividad del sistema',
        superadmin: true,
        editor: true,
        moderador: true,
        contenido: false
      }
    ];

    return res.json({
      codigo: 0,
      mensaje: 'Listado de usuarios y matriz de permisos obtenido.',
      data: {
        admins,
        appUsers,
        permissionsMatrix
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al listar usuarios.' });
  }
});

// POST /api/admin/users/admins - Create a new admin user (SUPERADMIN ONLY)
router.post('/admins', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  // Only SUPERADMIN can create other admin accounts
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({ codigo: 1, mensaje: 'Acceso denegado: Solo el SUPERADMIN puede crear cuentas de usuario.' });
  }

  const { usuario, password, nombre, email, rol } = req.body;

  if (!usuario || !password || password.length < 6) {
    return res.status(400).json({ codigo: 1, mensaje: 'Usuario y contraseña (mínimo 6 caracteres) son requeridos.' });
  }

  const allowedRoles = ['SUPERADMIN', 'EDITOR', 'MODERADOR', 'CONTENIDO'];
  const assignedRole = allowedRoles.includes(rol) ? rol : 'EDITOR';

  try {
    const db = getDb();
    const existing = db.prepare('SELECT id FROM usuarios_admin WHERE usuario = ?').get(usuario.trim());
    if (existing) {
      return res.status(400).json({ codigo: 1, mensaje: `El nombre de usuario "${usuario}" ya está en uso.` });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const result = db.prepare(`
      INSERT INTO usuarios_admin (usuario, password_hash, nombre, email, rol, activo)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(
      usuario.trim(),
      passwordHash,
      nombre ? nombre.trim() : 'Administrador',
      email ? email.trim() : '',
      assignedRole
    );

    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('CREAR_USUARIO_ADMIN', ?, ?, ?)
    `).run(req.admin.usuario, req.ip || '127.0.0.1', `Creado usuario ${usuario} con rol ${assignedRole}`);

    return res.status(201).json({
      codigo: 0,
      mensaje: `Usuario "${usuario}" creado con éxito con rol "${assignedRole}".`,
      data: {
        id: result.lastInsertRowid,
        usuario: usuario.trim(),
        nombre: nombre || 'Administrador',
        email: email || '',
        rol: assignedRole,
        activo: 1
      }
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al registrar administrador: ${err.message}` });
  }
});

// PUT /api/admin/users/admins/:id - Update admin details or role (SUPERADMIN ONLY)
router.put('/admins/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({ codigo: 1, mensaje: 'Acceso denegado: Solo el SUPERADMIN puede editar cuentas administrativas.' });
  }

  const { id } = req.params;
  const { nombre, email, rol, password } = req.body;

  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM usuarios_admin WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Usuario no encontrado.' });
    }

    // Prevent changing own role if logged in
    if (Number(id) === req.admin.id && rol && rol !== 'SUPERADMIN') {
      return res.status(400).json({ codigo: 1, mensaje: 'No puedes degradar tu propio rol de SUPERADMIN en la sesión actual.' });
    }

    const allowedRoles = ['SUPERADMIN', 'EDITOR', 'MODERADOR', 'CONTENIDO'];
    const updatedRole = rol && allowedRoles.includes(rol) ? rol : existing.rol;

    let updatedHash = existing.password_hash;
    if (password && password.trim().length >= 6) {
      const salt = bcrypt.genSaltSync(10);
      updatedHash = bcrypt.hashSync(password.trim(), salt);
    }

    db.prepare(`
      UPDATE usuarios_admin SET
        nombre = COALESCE(?, nombre),
        email = COALESCE(?, email),
        rol = ?,
        password_hash = ?
      WHERE id = ?
    `).run(
      nombre !== undefined ? nombre.trim() : existing.nombre,
      email !== undefined ? email.trim() : existing.email,
      updatedRole,
      updatedHash,
      id
    );

    return res.json({
      codigo: 0,
      mensaje: `Usuario "${existing.usuario}" actualizado con éxito.`
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al actualizar usuario: ${err.message}` });
  }
});

// PUT /api/admin/users/admins/:id/status - Toggle active/inactive status
router.put('/admins/:id/status', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({ codigo: 1, mensaje: 'Solo los SUPERADMIN pueden modificar estados de administradores.' });
  }

  const { id } = req.params;
  const { activo } = req.body;

  if (Number(id) === req.admin?.id && !activo) {
    return res.status(400).json({ codigo: 1, mensaje: 'No puede desactivar su propia cuenta en sesión.' });
  }

  try {
    const db = getDb();
    db.prepare('UPDATE usuarios_admin SET activo = ? WHERE id = ?').run(activo ? 1 : 0, id);
    return res.json({ codigo: 0, mensaje: 'Estado administrativo actualizado con éxito.' });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: 'Error al actualizar estado.' });
  }
});

// DELETE /api/admin/users/admins/:id - Delete admin user (SUPERADMIN ONLY)
router.delete('/admins/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.admin?.rol !== 'SUPERADMIN') {
    return res.status(403).json({ codigo: 1, mensaje: 'Acceso denegado: Solo el SUPERADMIN puede eliminar usuarios.' });
  }

  const { id } = req.params;

  if (Number(id) === req.admin?.id) {
    return res.status(400).json({ codigo: 1, mensaje: 'No puedes eliminar tu propia cuenta en sesión.' });
  }

  try {
    const db = getDb();
    const existing = db.prepare('SELECT usuario FROM usuarios_admin WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ codigo: 1, mensaje: 'Usuario no encontrado.' });
    }

    db.prepare('DELETE FROM usuarios_admin WHERE id = ?').run(id);

    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('ELIMINAR_USUARIO_ADMIN', ?, ?, ?)
    `).run(req.admin.usuario, req.ip || '127.0.0.1', `Eliminado usuario admin: ${existing.usuario}`);

    return res.json({
      codigo: 0,
      mensaje: `Usuario "${existing.usuario}" eliminado correctamente.`
    });
  } catch (err: any) {
    return res.status(500).json({ codigo: 1, mensaje: `Error al eliminar usuario: ${err.message}` });
  }
});

export default router;
