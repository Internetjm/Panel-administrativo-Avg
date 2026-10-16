import jwt from 'jsonwebtoken';
import nodeCrypto from 'crypto';
import { UsuarioDto } from '../types/dto';

// Get env values or defaults
const getJwtKey = () => process.env.JWT_KEY || 'default-jwt-secret-key-tunnelvpn';
const getIssuer = () => process.env.JWT_ISSUER || 'TunnelVpnApi';
const getAudience = () => process.env.JWT_AUDIENCE || 'TunnelVpnClients';
const getAccessMinutes = () => parseInt(process.env.JWT_ACCESS_MINUTES || '60', 10);
const getRefreshDays = () => parseInt(process.env.JWT_REFRESH_DAYS || '7', 10);
const getEmailMinutes = () => 10;

export function generarAccessToken(usuario: UsuarioDto): string {
  const payload = {
    sub: usuario.correoUsuario,
    jti: nodeCrypto.randomUUID(),
    identificacionUsuario: usuario.identificacionUsuario,
    codigoUsuario: usuario.codigoUsuario,
    codigoEmpresa: usuario.codigoEmpresa,
    codigoRol: usuario.rolUsuario,
    tipo: 'access'
  };

  return jwt.sign(payload, getJwtKey(), {
    algorithm: 'HS256',
    issuer: getIssuer(),
    audience: getAudience(),
    expiresIn: `${getAccessMinutes()}m`
  });
}

export function generarRefreshToken(usuario: UsuarioDto): string {
  const payload = {
    sub: usuario.correoUsuario,
    jti: nodeCrypto.randomUUID(),
    identificacionUsuario: usuario.identificacionUsuario,
    codigoUsuario: usuario.codigoUsuario,
    codigoEmpresa: usuario.codigoEmpresa,
    codigoRol: usuario.rolUsuario,
    tipo: 'refresh'
  };

  return jwt.sign(payload, getJwtKey(), {
    algorithm: 'HS256',
    issuer: getIssuer(),
    audience: getAudience(),
    expiresIn: `${getRefreshDays()}d`
  });
}

export function validarRefreshToken(token: string): boolean {
  try {
    const decoded = jwt.verify(token, getJwtKey(), {
      issuer: getIssuer(),
      audience: getAudience()
    }) as any;
    
    return decoded && decoded.tipo === 'refresh';
  } catch (err) {
    return false;
  }
}

export function getUserDataFromToken(token: string): UsuarioDto | null {
  try {
    // Decode without full validation first if needed, or verify
    const decoded = jwt.verify(token, getJwtKey(), {
      issuer: getIssuer(),
      audience: getAudience()
    }) as any;

    if (!decoded) return null;

    return {
      codigoUsuario: decoded.codigoUsuario,
      identificacionUsuario: decoded.identificacionUsuario,
      nombreUsuario: '', // will be fetched or left blank
      correoUsuario: decoded.sub,
      codigoEmpresa: decoded.codigoEmpresa,
      nombreEmpresa: '',
      imagenUsuario: '',
      estadoUsuario: '',
      rolUsuario: decoded.codigoRol,
      codRespuesta: 0,
      desRespuesta: '',
      idDevice: ''
    };
  } catch (err) {
    return null;
  }
}

export function decodeTokenUnverified(token: string): any {
  try {
    return jwt.decode(token);
  } catch (err) {
    return null;
  }
}

export function generarTokenEmail(usuario: UsuarioDto): string {
  const payload = {
    sub: usuario.correoUsuario,
    jti: nodeCrypto.randomUUID(),
    userId: usuario.codigoUsuario,
    tipo: 'email_reset'
  };

  return jwt.sign(payload, getJwtKey(), {
    algorithm: 'HS256',
    issuer: getIssuer(),
    audience: getAudience(),
    expiresIn: `${getEmailMinutes()}m`
  });
}
