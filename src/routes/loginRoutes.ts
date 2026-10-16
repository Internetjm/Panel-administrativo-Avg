import { Router, Request, Response } from 'express';
import { validateSqlInjection } from '../common/functions';
import * as loginRepo from '../repositories/loginRepository';
import * as plantillaRepo from '../repositories/plantillaRepository';
import * as tokenService from '../common/tokenService';
import * as correoService from '../common/correoService';
import * as telegramService from '../common/telegramService';
import * as refreshTokenStore from '../common/refreshTokenStore';
import { LoginRequest, VerificarCodigoRequest, RenovarRequest, CorreoDto } from '../types/dto';

const router = Router();

// Date formatter helper (dd/MM/yyyy HH:mm:ss)
function formatDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// Generate secure random code of 6 chars uppercase alphanumeric
function generateRandomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// POST /api/Login/Ingreso
router.post('/Ingreso', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';
  
  // 1. SQL Injection guard
  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { usuario, clave, idDevice, valAutorize } = req.body as LoginRequest;

  // 2. Validate fields
  if (!usuario || !clave || !idDevice || valAutorize === undefined) {
    return res.status(400).json({ codigo: 1, mensaje: 'Datos inválidos', data: null });
  }

  try {
    // 3. Check user existence
    const user = loginRepo.validarUsuario(usuario);
    if (!user) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'Usuario o contraseña incorrectos.',
        data: {
          codResponse: 1,
          desResponse: 'Usuario o contraseña incorrectos.'
        }
      });
    }

    // Check password
    if (user.password !== clave) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'Usuario o contraseña incorrectos.',
        data: {
          codResponse: 1,
          desResponse: 'Usuario o contraseña incorrectos.'
        }
      });
    }

    // Check device match (ignore trailing/leading spaces)
    const dbDevice = (user.idDevice || '').trim();
    const inputDevice = idDevice.trim();

    if (dbDevice !== inputDevice) {
      // CODE 2: Device is new, authorization code required
      const template = plantillaRepo.consultarPlantillaPorNombre('AUTORIZACION');
      if (!template) {
        return res.status(500).json({ codigo: 1, mensaje: 'No se encontró la plantilla de autorización. Contacte a soporte.', traceId });
      }

      const code = generateRandomCode();
      const inserted = plantillaRepo.insertarCodigoCorreo('AUTORIZACION', code, user.correoUsuario, '', user.codigoUsuario);
      if (!inserted) {
        return res.status(500).json({ codigo: 1, mensaje: 'No se pudo generar el código de verificación.', traceId });
      }

      // Customize template placeholders
      const currentYear = new Date().getFullYear().toString();
      let emailBody = template.cuerpoCorreo;
      emailBody = emailBody.replace(/\[CODIGOCORREO\]/g, code);
      emailBody = emailBody.replace(/\[NOMBRE_USUARIO\]/g, user.nombreUsuario || usuario);
      emailBody = emailBody.replace(/\[ANO_ACTUAL\]/g, currentYear);

      // Create Mail details
      const mailDto: CorreoDto = {
        ...template,
        cuerpoCorreo: emailBody,
        correoReceptor: user.correoUsuario,
        idDevice: inputDevice
      };

      const sent = await correoService.enviarCorreo(mailDto, traceId);
      if (!sent) {
        return res.status(200).json({
          codigo: 1,
          mensaje: 'No se pudo enviar el correo de autorización. Intente de nuevo.',
          data: {
            codResponse: 1,
            desResponse: 'No se pudo enviar el correo de autorización. Intente de nuevo.'
          }
        });
      }

      return res.status(200).json({
        codigo: 0,
        mensaje: 'Código enviado.',
        data: {
          codResponse: 2,
          desResponse: 'Código de verificación enviado al correo.',
          correoUsuario: user.correoUsuario
        }
      });
    }

    // CODE 0: Device matches, login successful
    const accessToken = tokenService.generarAccessToken(user);
    const refreshToken = tokenService.generarRefreshToken(user);
    const expiresIn = parseInt(process.env.JWT_ACCESS_MINUTES || '60', 10) * 60;

    // Remove password from response for security
    const cleanUser = { ...user };
    delete cleanUser.password;

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Inicio exitoso',
      data: {
        codResponse: 0,
        desResponse: 'Inicio de sesión exitoso.',
        dataUsuario: cleanUser,
        token: accessToken,
        refreshToken: refreshToken,
        expiresIn
      }
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /Ingreso:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

// POST /api/Login/VerificarCodigo
router.post('/VerificarCodigo', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { usuario, codigo, idDevice } = req.body as VerificarCodigoRequest;

  if (!usuario || !codigo) {
    return res.status(400).json({ codigo: 1, mensaje: 'Datos inválidos.', data: null });
  }

  try {
    const user = loginRepo.obtenerDatosUsuarioPorUsuario(usuario);
    if (!user) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'Usuario no encontrado.',
        data: {
          codResponse: 1,
          desResponse: 'Usuario no encontrado.'
        }
      });
    }

    // Verify verification code
    const verifyResult = plantillaRepo.verificarCodigo('AUTORIZACION', codigo, user.correoUsuario, 'usu_correos');

    // 4. If codRespuesta is 2 (Exceeded 5 tries) -> Send alarm to Telegram Support chat
    if (verifyResult.codRespuesta === 2) {
      const nowFormatted = formatDateTime(new Date());
      let alertMessage = `🚨 *Reporte AVG TUNNEL VPN*\n\n`;
      alertMessage += `📋 *TraceId:* \`${traceId}\`\n`;
      alertMessage += `📱 *Device:* \`${idDevice || 'N/A'}\`\n`;
      alertMessage += `💬 *Mensaje:* ${verifyResult.desRespuesta}\n`;
      alertMessage += `🕐 *Hora:* ${nowFormatted}\n`;
      alertMessage += `📌 *Estado:* P\n`;
      if (user.telegramUsuario) {
        alertMessage += `👤 *Usuario:* [${user.telegramUsuario}](https://t.me/${user.telegramUsuario})\n`;
      }

      await telegramService.enviarMensajeAsync(alertMessage);
    }

    if (verifyResult.codRespuesta !== 0) {
      return res.status(200).json({
        codigo: 1,
        mensaje: verifyResult.desRespuesta,
        data: {
          codResponse: verifyResult.codRespuesta,
          desResponse: verifyResult.desRespuesta
        }
      });
    }

    // 6. Update authorized device if it differs
    const inputDevice = (idDevice || '').trim();
    if (user.idDevice !== inputDevice) {
      const updated = loginRepo.actualizarDispositivoUsuario(user.codigoUsuario, user.codigoEmpresa, inputDevice);
      if (!updated) {
        return res.status(200).json({
          codigo: 1,
          mensaje: 'Error al registrar el dispositivo. Intente de nuevo.',
          data: {
            codResponse: 1,
            desResponse: 'Error al registrar el dispositivo. Intente de nuevo.'
          }
        });
      }
      user.idDevice = inputDevice;
    }

    // Generate tokens
    const accessToken = tokenService.generarAccessToken(user);
    const refreshToken = tokenService.generarRefreshToken(user);
    const expiresIn = parseInt(process.env.JWT_ACCESS_MINUTES || '60', 10) * 60;

    const cleanUser = { ...user };
    delete cleanUser.password;

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Autorización exitosa.',
      data: {
        codResponse: 0,
        desResponse: 'Dispositivo autorizado exitosamente.',
        dataUsuario: cleanUser,
        token: accessToken,
        refreshToken: refreshToken,
        expiresIn
      }
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /VerificarCodigo:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

// POST /api/Login/RenovarAcceso
router.post('/RenovarAcceso', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { correoReceptor, idDevice } = req.body as Partial<CorreoDto>;

  if (!correoReceptor) {
    return res.status(400).json({ codigo: 1, mensaje: 'El correo es obligatorio.', data: null });
  }

  try {
    const user = loginRepo.obtenerDatosUsuarioPorCorreo(correoReceptor);
    if (!user) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'El correo no está asociado a ningún usuario.',
        data: null
      });
    }

    // Temporarily assign device to model
    user.idDevice = idDevice || '';

    const template = plantillaRepo.consultarPlantillaPorNombre('RECUPERAR');
    if (!template) {
      return res.status(500).json({ codigo: 1, mensaje: 'No se encontró la plantilla de recuperación. Contacte a soporte.', traceId });
    }

    // Generate token for reset
    const token = tokenService.generarTokenEmail(user);
    if (!token) {
      return res.status(500).json({ codigo: 1, mensaje: 'Error al generar el enlace de recuperación. Intente de nuevo.', traceId });
    }

    const resetBaseUrl = 'https://avgwallpapers.com/reset?token=';
    const linkApp = resetBaseUrl + token;

    // Format body
    const currentYear = new Date().getFullYear().toString();
    let emailBody = template.cuerpoCorreo;
    emailBody = emailBody.replace(/\[LINK_RECUPERACION\]/g, linkApp);
    emailBody = emailBody.replace(/\[NOMBRE_USUARIO\]/g, user.nombreUsuario || user.identificacionUsuario);
    emailBody = emailBody.replace(/\[ANO_ACTUAL\]/g, currentYear);

    const mailDto: CorreoDto = {
      ...template,
      cuerpoCorreo: emailBody,
      correoReceptor: user.correoUsuario,
      idDevice: user.idDevice
    };

    const sent = await correoService.enviarCorreo(mailDto, traceId);
    if (!sent) {
      return res.status(500).json({ codigo: 1, mensaje: 'No se pudo enviar el correo de recuperación. Intente de nuevo.', traceId });
    }

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Correo enviado exitosamente.',
      data: true
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /RenovarAcceso:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

// POST /api/Login/RenovarToken
router.post('/RenovarToken', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { refreshToken } = req.body as RenovarRequest;

  if (!refreshToken) {
    return res.status(401).json({ codigo: 1, mensaje: 'Refresh token requerido.', data: null });
  }

  try {
    const decoded = tokenService.decodeTokenUnverified(refreshToken);
    if (!decoded || !decoded.jti) {
      return res.status(401).json({ codigo: 1, mensaje: 'Refresh token inválido.', data: null });
    }

    const jti = decoded.jti;

    // 3. Check if JTI already used
    if (refreshTokenStore.isTokenUsed(jti)) {
      return res.status(401).json({ codigo: 1, mensaje: 'Refresh token ya utilizado. Inicie sesión nuevamente.', data: null });
    }

    // 4. Full validation
    const isValid = tokenService.validarRefreshToken(refreshToken);
    if (!isValid) {
      return res.status(401).json({ codigo: 1, mensaje: 'Refresh token inválido o expirado.', data: null });
    }

    // 5. Extract user data
    const user = tokenService.getUserDataFromToken(refreshToken);
    if (!user) {
      return res.status(401).json({ codigo: 1, mensaje: 'No se pudo obtener la información del usuario.', data: null });
    }

    // 6. Generate new tokens
    const newAccessToken = tokenService.generarAccessToken(user);
    const newRefreshToken = tokenService.generarRefreshToken(user);
    const expiresIn = parseInt(process.env.JWT_ACCESS_MINUTES || '60', 10) * 60;

    // 7. Mark current token as used
    const ttlSeconds = parseInt(process.env.JWT_REFRESH_DAYS || '7', 10) * 24 * 3600;
    refreshTokenStore.markAsUsed(jti, ttlSeconds);

    // Return both PascalCase and camelCase for flawless compatibility
    return res.status(200).json({
      codigo: 0,
      mensaje: 'Token renovado exitosamente.',
      data: {
        AccessToken: newAccessToken,
        RefreshToken: newRefreshToken,
        ExpiresIn: expiresIn,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn
      }
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /RenovarToken:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

export default router;
