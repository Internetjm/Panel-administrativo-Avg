import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { getDb } from '../config/db';
import { env } from '../config/env';
import { requireAdminAuth, AuthenticatedRequest } from '../middlewares/authMiddleware';
import { authRateLimiter } from '../middlewares/rateLimit';

const router = Router();

function generateTokens(admin: { id: number; usuario: string; nombre: string; rol: string }) {
  const accessPayload = {
    sub: admin.id,
    usuario: admin.usuario,
    nombre: admin.nombre,
    rol: admin.rol,
    tipo: 'admin_access'
  };

  const accessToken = jwt.sign(accessPayload, env.JWT_KEY, {
    algorithm: 'HS256',
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: `${env.JWT_ACCESS_MINUTES}m`
  });

  const rawRefreshToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + env.JWT_REFRESH_DAYS);

  const db = getDb();
  db.prepare(`
    INSERT INTO refresh_tokens (user_id, token_hash, tipo, expiracion, revocado)
    VALUES (?, ?, 'ADMIN', ?, 0)
  `).run(admin.id, tokenHash, expiryDate.toISOString());

  return { accessToken, refreshToken: rawRefreshToken, expiresInMinutes: env.JWT_ACCESS_MINUTES };
}

// POST /api/admin/auth/login
router.post('/login', authRateLimiter, (req: AuthenticatedRequest, res: Response) => {
  const { usuario, password } = req.body;
  const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

  if (!usuario || !password) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'Usuario y contraseña son requeridos.'
    });
  }

  try {
    const db = getDb();
    const admin = db.prepare(`
      SELECT id, usuario, password_hash, nombre, email, rol, activo
      FROM usuarios_admin
      WHERE usuario = ?
    `).get(usuario) as any;

    if (!admin) {
      db.prepare(`
        INSERT INTO auditoria (accion, usuario, ip, detalles)
        VALUES ('LOGIN_FALLIDO_USUARIO_INEXISTENTE', ?, ?, 'Intento con usuario inexistente')
      `).run(usuario, ip);

      return res.status(401).json({
        codigo: 1,
        mensaje: 'Credenciales administrativas incorrectas.'
      });
    }

    if (admin.activo !== 1) {
      return res.status(403).json({
        codigo: 1,
        mensaje: 'Esta cuenta administrativa ha sido desactivada.'
      });
    }

    const passwordMatches = bcrypt.compareSync(password, admin.password_hash);
    if (!passwordMatches) {
      db.prepare(`
        INSERT INTO auditoria (accion, usuario, ip, detalles)
        VALUES ('LOGIN_FALLIDO_PASSWORD', ?, ?, 'Contraseña errónea')
      `).run(usuario, ip);

      return res.status(401).json({
        codigo: 1,
        mensaje: 'Credenciales administrativas incorrectas.'
      });
    }

    // Update last login
    db.prepare(`
      UPDATE usuarios_admin SET ultimo_login = datetime('now', 'localtime') WHERE id = ?
    `).run(admin.id);

    // Audit log
    db.prepare(`
      INSERT INTO auditoria (accion, usuario, ip, detalles)
      VALUES ('LOGIN_EXITOSO', ?, ?, 'Inicio de sesión exitoso')
    `).run(admin.usuario, ip);

    const { accessToken, refreshToken, expiresInMinutes } = generateTokens(admin);

    return res.json({
      codigo: 0,
      mensaje: 'Autenticación administrativa exitosa.',
      data: {
        admin: {
          id: admin.id,
          usuario: admin.usuario,
          nombre: admin.nombre,
          email: admin.email,
          rol: admin.rol
        },
        accessToken,
        refreshToken,
        expiresInMinutes
      }
    });
  } catch (err: any) {
    console.error('[AdminAuth] Error en login:', err);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno en el servidor de autenticación.'
    });
  }
});

// POST /api/admin/auth/refresh
router.post('/refresh', (req: AuthenticatedRequest, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'Refresh token requerido.'
    });
  }

  try {
    const db = getDb();
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const tokenRecord = db.prepare(`
      SELECT id, user_id, expiracion, revocado
      FROM refresh_tokens
      WHERE token_hash = ? AND tipo = 'ADMIN'
    `).get(tokenHash) as any;

    if (!tokenRecord) {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'Refresh token inválido o desconocido.'
      });
    }

    if (tokenRecord.revocado === 1) {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'Este token ha sido revocado. Inicie sesión nuevamente.'
      });
    }

    if (new Date(tokenRecord.expiracion) < new Date()) {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'El refresh token ha expirado. Inicie sesión nuevamente.'
      });
    }

    const admin = db.prepare(`
      SELECT id, usuario, nombre, email, rol, activo
      FROM usuarios_admin
      WHERE id = ?
    `).get(tokenRecord.user_id) as any;

    if (!admin || admin.activo !== 1) {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'Usuario administrativo inválido o inactivo.'
      });
    }

    // Revoke old refresh token for token-rotation security
    db.prepare('UPDATE refresh_tokens SET revocado = 1 WHERE id = ?').run(tokenRecord.id);

    // Issue new pair
    const tokens = generateTokens(admin);

    return res.json({
      codigo: 0,
      mensaje: 'Token renovado con éxito.',
      data: tokens
    });
  } catch (err: any) {
    console.error('[AdminAuth] Error en refresh token:', err);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error al renovar sesión.'
    });
  }
});

// POST /api/admin/auth/logout
router.post('/logout', (req: AuthenticatedRequest, res: Response) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    try {
      const db = getDb();
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      db.prepare('UPDATE refresh_tokens SET revocado = 1 WHERE token_hash = ?').run(tokenHash);
    } catch (err) {
      console.warn('[AdminAuth] Error al revocar token:', err);
    }
  }

  return res.json({
    codigo: 0,
    mensaje: 'Sesión cerrada exitosamente.'
  });
});

// GET /api/admin/auth/me
router.get('/me', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({
    codigo: 0,
    mensaje: 'Perfil de administrador obtenido.',
    data: req.admin
  });
});

// PUT /api/admin/auth/change-password
router.put('/change-password', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  const adminId = req.admin!.id;

  if (!currentPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({
      codigo: 1,
      mensaje: 'La nueva contraseña debe tener un mínimo de 8 caracteres.'
    });
  }

  try {
    const db = getDb();
    const admin = db.prepare('SELECT password_hash FROM usuarios_admin WHERE id = ?').get(adminId) as any;

    if (!bcrypt.compareSync(currentPassword, admin.password_hash)) {
      return res.status(400).json({
        codigo: 1,
        mensaje: 'La contraseña actual no coincide.'
      });
    }

    const salt = bcrypt.genSaltSync(12);
    const newHash = bcrypt.hashSync(newPassword, salt);

    db.prepare('UPDATE usuarios_admin SET password_hash = ? WHERE id = ?').run(newHash, adminId);

    // Invalidate previous refresh tokens
    db.prepare('UPDATE refresh_tokens SET revocado = 1 WHERE user_id = ? AND tipo = "ADMIN"').run(adminId);

    return res.json({
      codigo: 0,
      mensaje: 'Contraseña actualizada exitosamente. Sus sesiones anteriores han sido revocadas por seguridad.'
    });
  } catch (err: any) {
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error al cambiar contraseña.'
    });
  }
});

export default router;
