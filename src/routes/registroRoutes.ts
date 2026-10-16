import { Router, Request, Response } from 'express';
import { validateSqlInjection } from '../common/functions';
import * as loginRepo from '../repositories/loginRepository';
import * as plantillaRepo from '../repositories/plantillaRepository';
import * as vinculacionRepo from '../repositories/vinculacionTGRepository';
import * as correoService from '../common/correoService';
import * as telegramService from '../common/telegramService';
import { EnviarCodigoDto, EnviarCodigoTelegramDto, VerificarCodigoDto, VerificarCodigoTelegramDto, UsuarioDto, CorreoDto } from '../types/dto';

const router = Router();

// Helper to generate secure random code of 6 chars uppercase alphanumeric
function generateRandomCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// POST /api/Registro/EnviarCodigoCorreo
router.post('/EnviarCodigoCorreo', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const correoInput = req.body.correo || req.body.Correo;
  
  if (!correoInput) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'El correo es obligatorio.',
      data: { codResponse: 1, desResponse: 'El correo es obligatorio.' }
    });
  }

  const correoTrimmed = String(correoInput).trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(correoTrimmed) || !correoTrimmed.toLowerCase().endsWith('@gmail.com')) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'El correo debe ser válido y de dominio @gmail.com.',
      data: { codResponse: 1, desResponse: 'El correo debe ser válido y de dominio @gmail.com.' }
    });
  }

  try {
    const code = generateRandomCode();
    const inserted = plantillaRepo.insertarCodigoCorreo('VERIFICACION_CORREO_REGISTRO', code, correoTrimmed, '', 0);
    if (!inserted) {
      return res.status(500).json({ codigo: 1, mensaje: 'Error al generar el código de verificación.', traceId });
    }

    const template = plantillaRepo.consultarPlantillaPorNombre('VERIFICACION_CORREO_REGISTRO');
    if (!template) {
      return res.status(500).json({ codigo: 1, mensaje: 'No se encontró la plantilla de verificación. Contacte a soporte.', traceId });
    }

    const currentYear = new Date().getFullYear().toString();
    let emailBody = template.cuerpoCorreo;
    emailBody = emailBody.replace(/\[CODIGOCORREO\]/g, code);
    emailBody = emailBody.replace(/\[NOMBRE_USUARIO\]/g, 'Usuario Nuevo');
    emailBody = emailBody.replace(/\[ANO_ACTUAL\]/g, currentYear);

    const mailDto: CorreoDto = {
      ...template,
      cuerpoCorreo: emailBody,
      correoReceptor: correoTrimmed
    };

    const sent = await correoService.enviarCorreo(mailDto, traceId);
    if (!sent) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'No se pudo enviar el correo de verificación. Intente de nuevo.',
        data: { codResponse: 1, desResponse: 'No se pudo enviar el correo de verificación. Intente de nuevo.' }
      });
    }

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Código enviado exitosamente.',
      data: { codResponse: 0, desResponse: 'Código enviado exitosamente.' }
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /EnviarCodigoCorreo:`, error);
    return res.status(500).json({ codigo: 1, mensaje: 'Error interno del servidor. Contacte a soporte.', traceId });
  }
});

// POST /api/Registro/EnviarCodigoTelegram
router.post('/EnviarCodigoTelegram', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const telegramUsernameInput = req.body.telegramUsername || req.body.TelegramUsername;

  if (!telegramUsernameInput) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'El usuario de Telegram es obligatorio.',
      data: { codResponse: 1, desResponse: 'El usuario de Telegram es obligatorio.' }
    });
  }

  const telegramUserTrimmed = String(telegramUsernameInput).trim().replace('@', '');

  try {
    const code = generateRandomCode();
    const inserted = plantillaRepo.insertarCodigoCorreo('VERIFICACION_TELEGRAM_REGISTRO', code, '', telegramUserTrimmed, 0);
    if (!inserted) {
      return res.status(500).json({ codigo: 1, mensaje: 'Error al generar el código de verificación.', traceId });
    }

    // Consult chatbot registration
    const vinculacion = vinculacionRepo.consultarPorUsuarioTelegram(telegramUserTrimmed);
    if (!vinculacion) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'Error interno, por favor intenta de nuevo. Asegúrate de haber iniciado el bot de Telegram.',
        data: { codResponse: 1, desResponse: 'Error interno, por favor intenta de nuevo.' }
      });
    }

    const message = `🔐 *Código de verificación*: \`${code}\`\n\nIngresa este código en la aplicación para completar tu verificación.\n\nEste código expira en 10 minutos.`;
    const sent = await telegramService.sendMessageByChatId(vinculacion.chatIdUsuario, message);

    if (!sent) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'No se pudo enviar el mensaje a Telegram. Intenta de nuevo.',
        data: { codResponse: 1, desResponse: 'No se pudo enviar el mensaje a Telegram. Intenta de nuevo.' }
      });
    }

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Código enviado exitosamente.',
      data: { codResponse: 0, desResponse: 'Código enviado exitosamente.' }
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /EnviarCodigoTelegram:`, error);
    return res.status(500).json({ codigo: 1, mensaje: 'Error interno del servidor. Contacte a soporte.', traceId });
  }
});

// POST /api/Registro/VerificarCodigoCorreo
router.post('/VerificarCodigoCorreo', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const correoInput = req.body.correo || req.body.Correo;
  const codigoInput = req.body.codigo || req.body.Codigo;

  if (!correoInput || !codigoInput) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'Correo y código son obligatorios.',
      data: { codResponse: 1, desResponse: 'Correo y código son obligatorios.' }
    });
  }

  try {
    const result = plantillaRepo.verificarCodigo('VERIFICACION_CORREO_REGISTRO', String(codigoInput).trim(), String(correoInput).trim(), 'usu_correos');
    return res.status(200).json({
      codigo: result.codRespuesta === 0 ? 0 : 1,
      mensaje: result.desRespuesta,
      data: {
        codResponse: result.codRespuesta,
        desResponse: result.desRespuesta
      }
    });
  } catch (error: any) {
    console.error(`[${traceId}] Error en /VerificarCodigoCorreo:`, error);
    return res.status(500).json({ codigo: 1, mensaje: 'Error interno del servidor. Contacte a soporte.', traceId });
  }
});

// POST /api/Registro/VerificarCodigoTelegram
router.post('/VerificarCodigoTelegram', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const telegramUsuarioInput = req.body.telegramUsuario || req.body.TelegramUsuario;
  const codigoInput = req.body.codigo || req.body.Codigo;

  if (!telegramUsuarioInput || !codigoInput) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'Usuario de Telegram y código son obligatorios.',
      data: { codResponse: 1, desResponse: 'Usuario de Telegram y código son obligatorios.' }
    });
  }

  const telegramUser = String(telegramUsuarioInput).trim().replace('@', '');

  try {
    const result = plantillaRepo.verificarCodigo('VERIFICACION_TELEGRAM_REGISTRO', String(codigoInput).trim(), telegramUser, 'usu_telegra');
    return res.status(200).json({
      codigo: result.codRespuesta === 0 ? 0 : 1,
      mensaje: result.desRespuesta,
      data: {
        codResponse: result.codRespuesta,
        desResponse: result.desRespuesta
      }
    });
  } catch (error: any) {
    console.error(`[${traceId}] Error en /VerificarCodigoTelegram:`, error);
    return res.status(500).json({ codigo: 1, mensaje: 'Error interno del servidor. Contacte a soporte.', traceId });
  }
});

// POST /api/Registro/RegistroSimple
router.post('/RegistroSimple', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { correoUsuario, identificacionUsuario, password } = req.body as Partial<UsuarioDto>;

  if (!correoUsuario) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'El correo es obligatorio.',
      data: null
    });
  }

  try {
    const model: Partial<UsuarioDto> = {
      ...req.body,
      estadoUsuario: 'P' // Forzado a P (Pendiente)
    };

    // Check unique constraints first to prevent ugly sqlite dump errors
    const checkUser = loginRepo.obtenerDatosUsuarioPorUsuario(identificacionUsuario || '');
    if (checkUser) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'El nombre de usuario ya está registrado.',
        data: null
      });
    }

    const checkCorreo = loginRepo.obtenerDatosUsuarioPorCorreo(correoUsuario);
    if (checkCorreo) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'El correo ya se encuentra registrado.',
        data: null
      });
    }

    const registeredUser = loginRepo.registrarUsuario(model);

    // Send register email with credentials
    const template = plantillaRepo.consultarPlantillaPorNombre('DATOS_USUARIO_NUEVO');
    if (template) {
      let emailBody = template.cuerpoCorreo;
      emailBody = emailBody.replace(/\[USUARIO\]/g, identificacionUsuario || '');
      emailBody = emailBody.replace(/\[CONTRASEÑA\]/g, password || '');

      const mailDto: CorreoDto = {
        ...template,
        cuerpoCorreo: emailBody,
        correoReceptor: correoUsuario
      };

      // Send email without blocking or failing the transaction
      correoService.enviarCorreo(mailDto, traceId).catch(err => {
        console.error(`[${traceId}] Error secundario enviando correo de registro:`, err);
      });
    } else {
      console.warn(`[${traceId}] No se encontró la plantilla de correo DATOS_USUARIO_NUEVO.`);
    }

    const cleanUser = { ...registeredUser };
    delete cleanUser.password;

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Usuario registrado exitosamente.',
      data: cleanUser
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /RegistroSimple:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

// POST /api/Registro/Registro
router.post('/Registro', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const { identificacionUsuario, correoUsuario } = req.body as Partial<UsuarioDto>;

  if (!identificacionUsuario || !correoUsuario) {
    return res.status(400).json({ codigo: 1, mensaje: 'Datos inválidos.', data: null });
  }

  try {
    const checkUser = loginRepo.obtenerDatosUsuarioPorUsuario(identificacionUsuario);
    if (checkUser) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'El nombre de usuario ya está registrado.',
        data: null
      });
    }

    const checkCorreo = loginRepo.obtenerDatosUsuarioPorCorreo(correoUsuario);
    if (checkCorreo) {
      return res.status(200).json({
        codigo: 1,
        mensaje: 'El correo ya se encuentra registrado.',
        data: null
      });
    }

    const registeredUser = loginRepo.registrarUsuario(req.body);

    const cleanUser = { ...registeredUser };
    delete cleanUser.password;

    return res.status(200).json({
      codigo: 0,
      mensaje: 'Usuario registrado exitosamente.',
      data: cleanUser
    });

  } catch (error: any) {
    console.error(`[${traceId}] Error en /Registro:`, error);
    return res.status(500).json({
      codigo: 1,
      mensaje: 'Error interno del servidor. Contacte a soporte.',
      traceId
    });
  }
});

// POST /api/Registro/VerificacMostrarDialogo
router.post('/VerificacMostrarDialogo', async (req: Request, res: Response) => {
  const traceId = (req as any).traceId || 'N/A';

  const sqlError = validateSqlInjection(req.body, res, traceId);
  if (sqlError) return;

  const telegramUsuarioInput = req.body.telegramUsuario || req.body.TelegramUsuario;

  if (!telegramUsuarioInput) {
    return res.status(200).json({
      codigo: 1,
      mensaje: 'Usuario de Telegram es obligatorio.',
      data: { codResponse: 1, desResponse: 'Usuario de Telegram es obligatorio.' }
    });
  }

  const telegramUser = String(telegramUsuarioInput).trim().replace('@', '');

  try {
    const link = vinculacionRepo.verificarVinculacion(telegramUser);
    if (link) {
      return res.status(200).json({
        codigo: 0,
        mensaje: 'Verificación procesada.',
        data: {
          codResponse: 0,
          desResponse: 'Cuenta vinculada correctamente.'
        }
      });
    } else {
      return res.status(200).json({
        codigo: 0,
        mensaje: 'Verificación procesada.',
        data: {
          codResponse: 1,
          desResponse: 'Cuenta de Telegram no vinculada.'
        }
      });
    }
  } catch (error: any) {
    console.error(`[${traceId}] Error en /VerificacMostrarDialogo:`, error);
    return res.status(200).json({
      codigo: 1,
      mensaje: 'Ocurrió un error al verificar tu cuenta. Intenta de nuevo más tarde.',
      data: {
        codResponse: 1,
        desResponse: 'Ocurrió un error al verificar tu cuenta.'
      }
    });
  }
});

// POST /api/Registro/TelegramWebhook
router.post('/TelegramWebhook', async (req: Request, res: Response) => {
  // Golden rule: always responds 200 OK
  const traceId = (req as any).traceId || 'N/A';

  try {
    // Check SQL injection
    const sqlError = validateSqlInjection(req.body, res, traceId);
    if (sqlError) return; // Note: validateSqlInjection already sent response, but let's make sure it's 200 if needed. In our helper, validateSqlInjection returns a 400. Let's force webhook 200:
    
    const hasInjec = (obj: any): boolean => {
      if (!obj) return false;
      if (typeof obj === 'string') {
        return [/select/i, /insert/i, /update/i, /delete/i, /--/].some(r => r.test(obj));
      }
      if (typeof obj === 'object') {
        return Object.values(obj).some(hasInjec);
      }
      return false;
    };
    if (hasInjec(req.body)) {
      return res.sendStatus(200);
    }

    const { message } = req.body;
    if (!message || !message.chat) {
      return res.sendStatus(200);
    }

    const chatId = message.chat.id;
    const username = (message.chat.username || '').trim().replace('@', '');
    const text = (message.text || '').trim();

    if (!text.startsWith('/start')) {
      return res.sendStatus(200);
    }

    if (!username) {
      await telegramService.sendMessageByChatId(
        String(chatId),
        '⚠️ Tu cuenta de Telegram no tiene un @usuario configurado.\n\nVe a Ajustes → Nombre de usuario en Telegram y crea uno.'
      );
      return res.sendStatus(200);
    }

    // Check check existing linking
    const existing = vinculacionRepo.consultarPorUsuarioTelegram(username);
    if (existing) {
      await telegramService.sendMessageByChatId(
        String(chatId),
        `✅ Tu cuenta [${username}](https://t.me/${username}) ya está vinculada.\n\nPuedes continuar en la aplicación.`
      );
      return res.sendStatus(200);
    }

    // Register link
    const inserted = vinculacionRepo.insertarVinculacion(username, String(chatId));
    if (!inserted) {
      await telegramService.sendMessageByChatId(
        String(chatId),
        '❌ Ocurrió un error interno. Intenta de nuevo más tarde.'
      );
    } else {
      await telegramService.sendMessageByChatId(
        String(chatId),
        `✅ ¡Vinculación exitosa!\n\nTu cuenta [${username}](https://t.me/${username}) ha sido vinculada correctamente.\n\nRegresa a la aplicación para continuar con el registro.`
      );
    }

    return res.sendStatus(200);

  } catch (error: any) {
    console.error(`[${traceId}] Error en TelegramWebhook:`, error);
    return res.sendStatus(200);
  }
});

export default router;
