import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { getDb } from '../config/db';

export interface AdminPayload {
  id: number;
  usuario: string;
  nombre: string;
  email: string;
  rol: string;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminPayload;
  deviceId?: string;
  traceId?: string;
}

export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      codigo: 1,
      mensaje: 'Acceso no autorizado. Token de administración ausente o malformado.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT_KEY, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE
    }) as any;

    if (!decoded || decoded.tipo !== 'admin_access') {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'Token inválido para acceso administrativo.'
      });
    }

    const db = getDb();
    const admin = db.prepare('SELECT id, usuario, nombre, email, rol, activo FROM usuarios_admin WHERE id = ?').get(decoded.sub) as (AdminPayload & { activo: number }) | undefined;

    if (!admin) {
      return res.status(401).json({
        codigo: 1,
        mensaje: 'La cuenta administrativa asociada ya no existe.'
      });
    }

    if (admin.activo !== 1) {
      return res.status(403).json({
        codigo: 1,
        mensaje: 'La cuenta administrativa se encuentra suspendida o inactiva.'
      });
    }

    req.admin = {
      id: admin.id,
      usuario: admin.usuario,
      nombre: admin.nombre,
      email: admin.email,
      rol: admin.rol
    };

    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        codigo: 2,
        mensaje: 'El token de administración ha expirado. Utilice el endpoint de refresco.'
      });
    }

    return res.status(401).json({
      codigo: 1,
      mensaje: 'Token de autenticación inválido o alterado.'
    });
  }
}

export function optionalClientIdentity(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const deviceId = (req.headers['x-device-id'] as string) || (req.query.device_id as string) || '';
  req.deviceId = deviceId.trim();
  next();
}
