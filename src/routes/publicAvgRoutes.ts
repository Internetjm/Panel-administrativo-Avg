import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { getDb } from '../config/db';
import { env } from '../config/env';
import { publicApiRateLimiter } from '../middlewares/rateLimit';
import {
  PlantillaAvgRow,
  generateAvgXmlForDevice
} from '../services/avgService';
import { provisionarCuenta } from '../services/provisionService';

export const publicAvgRouter = Router();

// Device UUID regex validation: string 8..64 characters [A-Za-z0-9_-]
const DEVICE_UUID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Helper para validar el device_uuid
 */
function isValidDeviceUuid(uuid: any): boolean {
  if (!uuid || typeof uuid !== 'string') return false;
  return DEVICE_UUID_REGEX.test(uuid.trim());
}

/**
 * POST /api/archivos-avg/generar
 * Endpoint público principal para la app Flutter tras ver anuncios recompensados.
 * Genera el archivo .avg con validez de exactamente 24 horas y aprovisionamiento.
 */
// Definición de rutas aceptadas para generación y creación de archivos .avg
publicAvgRouter.post(
  ['/crear', '/crear-archivo', '/generar', '/generate', '/obtener', '/obtener-archivo', '/claim'],
  publicApiRateLimiter,
  async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const body = req.body || {};

      // 1. Extraer y validar device_uuid
      const deviceUuidRaw = (
        body.device_uuid ||
        body.deviceUuid ||
        body.device_id ||
        body.deviceId ||
        req.headers['x-device-id'] ||
        req.headers['device-id'] ||
        ''
      ).toString().trim();

      if (!isValidDeviceUuid(deviceUuidRaw)) {
        return res.status(400).json({
          codigo: 400,
          mensaje: 'device_uuid no válido (debe tener entre 8 y 64 caracteres alfanuméricos, guiones o guión bajo).'
        });
      }

      const deviceUuid = deviceUuidRaw;
      const nowMs = Date.now();
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString();
      const ipHash = crypto.createHash('sha256').update(ip).digest('hex').substring(0, 16);

      // Umbral de 1 hora para permitir solicitar un segundo archivo cruzado (23h transcurridas de las 24h)
      const UMBRAL_VENTANA_RENOVACION_MS = 60 * 60 * 1000; // 3,600,000 ms (1 hora)
      const DURACION_24H_MS = 24 * 60 * 60 * 1000;

      // 2. Consultar todas las cuentas activas (no vencidas) de este device_uuid
      const cuentasActivas = db.prepare(`
        SELECT cd.*, p.nombre as p_nombre, p.protocolo as p_protocolo, p.operador_nombre as p_operador_nombre
        FROM cuentas_dispositivo cd
        LEFT JOIN plantillas_avg p ON p.id = cd.plantilla_id
        WHERE cd.device_uuid = ? AND cd.estado = 'activa' AND cd.expira_en > ?
        ORDER BY cd.expira_en DESC
      `).all(deviceUuid, nowMs) as any[];

      let usuarioFinal = '';
      let claveFinal = '';
      let expiraEnFinal = 0;
      let esReentrega = false;
      let puedeCrearNuevo = false;
      let tiempoEsperaNuevoMs = 0;
      let mensajeRespuesta = 'OK';
      let plantillaFinal: PlantillaAvgRow | null = null;

      // REGLA DE NEGOCIO:
      // "un uuid id device no puede tener mas de 2 archivos cruzados en fechas que quiere decir que si tengo un archivo
      // y el archivo como demora 24 horas tengo que esperar 23 horas para poder solicitar el otro, osea que debe
      // crear otro archivo si ya el tiempo del archivo anterior está menos de una hora por vencerse."

      if (cuentasActivas.length >= 2) {
        // CASO 1: Ya tiene 2 archivos cruzados vigentes. NO puede crear un 3ro.
        const masReciente = cuentasActivas[0];
        const masAntigua = cuentasActivas[cuentasActivas.length - 1];
        const tiempoRestanteAntigua = masAntigua.expira_en - nowMs;
        const minutosRestantesAntigua = Math.max(1, Math.ceil(tiempoRestanteAntigua / 60000));

        usuarioFinal = masReciente.usuario;
        claveFinal = masReciente.clave;
        expiraEnFinal = masReciente.expira_en;
        esReentrega = true;
        puedeCrearNuevo = false;
        tiempoEsperaNuevoMs = tiempoRestanteAntigua;

        // Actualizar estadísticas de reentrega
        db.prepare(`
          UPDATE cuentas_dispositivo 
          SET veces_entregada = veces_entregada + 1,
              ultimo_entregado_en = datetime('now', 'localtime')
          WHERE id = ?
        `).run(masReciente.id);

        plantillaFinal = db.prepare('SELECT * FROM plantillas_avg WHERE id = ?').get(masReciente.plantilla_id) as PlantillaAvgRow;

        mensajeRespuesta = `Límite alcanzado: este dispositivo ya cuenta con el máximo permitido de 2 archivos cruzados en fechas. Tu archivo previo vencerá en ${minutosRestantesAntigua} minuto(s). Se te reentrega tu archivo activo más reciente.`;

      } else if (cuentasActivas.length === 1) {
        // CASO 2: Tiene 1 archivo activo.
        const cuentaActual = cuentasActivas[0];
        const tiempoRestanteMs = cuentaActual.expira_en - nowMs;

        if (tiempoRestanteMs > UMBRAL_VENTANA_RENOVACION_MS) {
          // SUB-CASO 2A: Falta MÁS de 1 hora para vencer (no han pasado 23 horas aún).
          // Debe esperar hasta que falte menos de 1 hora.
          const esperaMs = tiempoRestanteMs - UMBRAL_VENTANA_RENOVACION_MS;
          const horasEspera = Math.floor(esperaMs / 3600000);
          const minutosEspera = Math.ceil((esperaMs % 3600000) / 60000);
          const horasRestantes = Math.floor(tiempoRestanteMs / 3600000);
          const minutosRestantes = Math.ceil((tiempoRestanteMs % 3600000) / 60000);

          usuarioFinal = cuentaActual.usuario;
          claveFinal = cuentaActual.clave;
          expiraEnFinal = cuentaActual.expira_en;
          esReentrega = true;
          puedeCrearNuevo = false;
          tiempoEsperaNuevoMs = esperaMs;

          db.prepare(`
            UPDATE cuentas_dispositivo 
            SET veces_entregada = veces_entregada + 1,
                ultimo_entregado_en = datetime('now', 'localtime')
            WHERE id = ?
          `).run(cuentaActual.id);

          plantillaFinal = db.prepare('SELECT * FROM plantillas_avg WHERE id = ?').get(cuentaActual.plantilla_id) as PlantillaAvgRow;

          mensajeRespuesta = `Dispositivo con archivo activo vigente (restan ${horasRestantes}h ${minutosRestantes}m). Debes esperar ${horasEspera > 0 ? `${horasEspera}h ` : ''}${minutosEspera}m para generar un nuevo archivo (cuando reste menos de 1h de vigencia). Se reentrega tu archivo activo actual.`;

        } else {
          // SUB-CASO 2B: Falta MENOS o IGUAL a 1 hora para que venza el archivo anterior.
          // Se autoriza la creación del 2do archivo cruzado con 24 horas de vigencia nueva.
          esReentrega = false;
          puedeCrearNuevo = false; // Ya tendrá 2 archivos tras crearlo
          tiempoEsperaNuevoMs = DURACION_24H_MS - UMBRAL_VENTANA_RENOVACION_MS; // 23 horas para el próximo

          const minutosRestantesAnterior = Math.max(1, Math.ceil(tiempoRestanteMs / 60000));
          mensajeRespuesta = `Nuevo archivo .avg creado con éxito (vigencia 24 horas). Tu archivo anterior vence en menos de 1 hora (${minutosRestantesAnterior} min).`;
        }
      } else {
        // CASO 3: 0 archivos activos. Creación libre del primer archivo con 24 horas.
        esReentrega = false;
        puedeCrearNuevo = false;
        tiempoEsperaNuevoMs = DURACION_24H_MS - UMBRAL_VENTANA_RENOVACION_MS; // 23 horas para el próximo
        mensajeRespuesta = 'Archivo .avg creado con éxito (vigencia 24 horas). Podrás solicitar un segundo archivo dentro de 23 horas (cuando reste menos de 1 hora de validez).';
      }

      // Si se debe CREAR un archivo nuevo (Caso 3 o Sub-Caso 2B)
      if (!esReentrega) {
        // Seleccionar plantilla para la nueva cuenta
        let plantillaNueva: PlantillaAvgRow | null = null;

        // Por ID explícito
        if (body.plantilla_id) {
          const pid = parseInt(body.plantilla_id, 10);
          if (pid) {
            plantillaNueva = db.prepare('SELECT * FROM plantillas_avg WHERE id = ? AND activo = 1').get(pid) as PlantillaAvgRow;
          }
        }

        // Por Wallpaper Premium asociado
        if (!plantillaNueva && body.wallpaper_id) {
          const wid = parseInt(body.wallpaper_id, 10);
          if (wid) {
            plantillaNueva = db.prepare(`
              SELECT p.* 
              FROM plantillas_avg p
              INNER JOIN plantillas_wallpapers pw ON pw.plantilla_id = p.id
              WHERE pw.wallpaper_id = ? AND p.activo = 1
              LIMIT 1
            `).get(wid) as PlantillaAvgRow;
          }
        }

        // Por operador
        if (!plantillaNueva && body.operador) {
          const opTerm = `%${String(body.operador).trim()}%`;
          plantillaNueva = db.prepare(`
            SELECT p.* 
            FROM plantillas_avg p
            LEFT JOIN operadores_moviles om ON om.id = p.operador_id
            WHERE (p.operador_nombre LIKE ? OR om.nombre LIKE ?) AND p.activo = 1
            ORDER BY p.id DESC
            LIMIT 1
          `).get(opTerm, opTerm) as PlantillaAvgRow;
        }

        // Por protocolo
        if (!plantillaNueva && body.protocolo) {
          const protoTerm = `%${String(body.protocolo).trim()}%`;
          plantillaNueva = db.prepare(`
            SELECT * 
            FROM plantillas_avg 
            WHERE (protocolo LIKE ? OR tunnel_type = ?) AND activo = 1
            ORDER BY id DESC
            LIMIT 1
          `).get(protoTerm, parseInt(body.protocolo, 10) || -1) as PlantillaAvgRow;
        }

        // Fallback: plantilla activa con menor carga de entregas
        if (!plantillaNueva) {
          plantillaNueva = db.prepare(`
            SELECT * 
            FROM plantillas_avg 
            WHERE activo = 1 
            ORDER BY total_entregas ASC, id DESC 
            LIMIT 1
          `).get() as PlantillaAvgRow;
        }

        if (!plantillaNueva) {
          return res.status(404).json({
            codigo: 404,
            mensaje: 'No hay plantillas .avg activas disponibles para los criterios especificados.'
          });
        }

        plantillaFinal = plantillaNueva;

        // Crear credenciales para la nueva cuenta
        // Si ya tenía una cuenta previa, agregamos un sufijo secuencial/random para que los 2 archivos cruzados no colisionen
        const sufijo = cuentasActivas.length > 0 ? `_${Date.now().toString().slice(-4)}` : '';
        usuarioFinal = `${deviceUuid}${sufijo}`;
        claveFinal = crypto.randomBytes(8).toString('hex');
        expiraEnFinal = nowMs + DURACION_24H_MS;

        // Aprovisionamiento
        const provResult = await provisionarCuenta(
          {
            device_uuid: deviceUuid,
            usuario: usuarioFinal,
            clave: claveFinal,
            expira_en: expiraEnFinal
          },
          plantillaFinal
        );

        db.prepare(`
          INSERT INTO cuentas_dispositivo (
            device_uuid, plantilla_id, usuario, clave, expira_en, estado,
            provisionada_en, meta_json
          ) VALUES (?, ?, ?, ?, ?, ?, datetime('now', 'localtime'), ?)
        `).run(
          deviceUuid,
          plantillaFinal.id,
          usuarioFinal,
          claveFinal,
          expiraEnFinal,
          provResult.estado,
          JSON.stringify(provResult.meta || {})
        );

        // Incrementar contador de entregas de la plantilla
        db.prepare('UPDATE plantillas_avg SET total_entregas = total_entregas + 1 WHERE id = ?').run(plantillaFinal.id);
      }

      // Si por alguna razón de inconsistencia plantillaFinal fuera nula, fallback
      if (!plantillaFinal) {
        plantillaFinal = db.prepare('SELECT * FROM plantillas_avg WHERE activo = 1 ORDER BY id DESC LIMIT 1').get() as PlantillaAvgRow;
      }

      if (!plantillaFinal) {
        return res.status(500).json({
          codigo: 500,
          mensaje: 'Error de configuración: no hay plantillas activas en el servidor.'
        });
      }

      // Registrar entrega en el historial
      db.prepare(`
        INSERT INTO historial_entregas_avg (
          plantilla_id, plantilla_nombre, protocolo, operador_nombre,
          device_uuid, usuario, expira_en, es_reentrega, ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        plantillaFinal.id,
        plantillaFinal.nombre,
        plantillaFinal.protocolo,
        plantillaFinal.operador_nombre || '',
        deviceUuid,
        usuarioFinal,
        expiraEnFinal,
        esReentrega ? 1 : 0,
        ipHash
      );

      // Generar XML personalizado del archivo .avg
      const generated = generateAvgXmlForDevice(
        plantillaFinal,
        usuarioFinal,
        claveFinal,
        expiraEnFinal,
        deviceUuid
      );

      const tiempoRestanteMs = Math.max(0, expiraEnFinal - nowMs);
      const horasRestantes = Number((tiempoRestanteMs / 3600000).toFixed(2));
      const totalActivosDespues = esReentrega ? cuentasActivas.length : (cuentasActivas.length + 1);

      return res.status(200).json({
        codigo: 200,
        mensaje: mensajeRespuesta,
        data: {
          nombre_archivo: generated.nombreArchivo,
          contenido: generated.contenido,
          contenido_base64: generated.contenidoBase64,
          protocolo: generated.protocolo,
          operador: generated.operador,
          expira_en: generated.expiraEn,
          expira_en_iso: generated.expiraEnIso,
          usuario: usuarioFinal,
          es_reentrega: esReentrega,
          puede_crear_nuevo: puedeCrearNuevo,
          archivos_activos_count: totalActivosDespues,
          tiempo_espera_nuevo_ms: tiempoEsperaNuevoMs,
          tiempo_espera_nuevo_horas: Number((tiempoEsperaNuevoMs / 3600000).toFixed(2)),
          tiempo_restante_ms: tiempoRestanteMs,
          tiempo_restante_horas: horasRestantes
        }
      });
    } catch (err: any) {
      console.error('[PublicAvgRoutes] Error al generar/crear archivo .avg:', err.message);
      return res.status(500).json({
        codigo: 500,
        mensaje: 'Error en el servidor al generar el archivo .avg: ' + err.message
      });
    }
  }
);

/**
 * GET /api/archivos-avg/estado/:device_uuid
 * GET /api/archivos-avg/estado?device_uuid=...
 * Consulta el estado de archivos activos de un dispositivo y si puede solicitar uno nuevo.
 */
publicAvgRouter.get(
  ['/estado/:device_uuid', '/estado', '/status/:device_uuid', '/status'],
  async (req: Request, res: Response) => {
    try {
      const db = getDb();
      const deviceUuidRaw = (
        req.params.device_uuid ||
        req.query.device_uuid ||
        req.query.deviceUuid ||
        req.query.device_id ||
        req.headers['x-device-id'] ||
        req.headers['device-id'] ||
        ''
      ).toString().trim();

      if (!isValidDeviceUuid(deviceUuidRaw)) {
        return res.status(400).json({
          codigo: 400,
          mensaje: 'device_uuid no válido (8 a 64 caracteres alfanuméricos).'
        });
      }

      const deviceUuid = deviceUuidRaw;
      const nowMs = Date.now();
      const UMBRAL_VENTANA_RENOVACION_MS = 60 * 60 * 1000; // 1 hora

      const cuentasActivas = db.prepare(`
        SELECT cd.*, p.nombre as plantilla_nombre, p.protocolo, p.operador_nombre, p.operador_bandera
        FROM cuentas_dispositivo cd
        LEFT JOIN plantillas_avg p ON p.id = cd.plantilla_id
        WHERE cd.device_uuid = ? AND cd.estado = 'activa' AND cd.expira_en > ?
        ORDER BY cd.expira_en DESC
      `).all(deviceUuid, nowMs) as any[];

      let puedeCrearNuevo = false;
      let tiempoEsperaMs = 0;
      let explicacion = '';

      if (cuentasActivas.length === 0) {
        puedeCrearNuevo = true;
        tiempoEsperaMs = 0;
        explicacion = 'El dispositivo no tiene archivos activos. Puede crear uno nuevo de 24 horas de inmediato.';
      } else if (cuentasActivas.length === 1) {
        const tiempoRestante = cuentasActivas[0].expira_en - nowMs;
        if (tiempoRestante <= UMBRAL_VENTANA_RENOVACION_MS) {
          puedeCrearNuevo = true;
          tiempoEsperaMs = 0;
          explicacion = `El archivo actual vencerá en menos de 1 hora (${Math.ceil(tiempoRestante / 60000)} min). Se puede crear el segundo archivo ahora.`;
        } else {
          puedeCrearNuevo = false;
          tiempoEsperaMs = tiempoRestante - UMBRAL_VENTANA_RENOVACION_MS;
          const h = Math.floor(tiempoEsperaMs / 3600000);
          const m = Math.ceil((tiempoEsperaMs % 3600000) / 60000);
          explicacion = `El archivo actual aún tiene más de 1 hora de vigencia. Debes esperar ${h > 0 ? `${h}h ` : ''}${m}m (haber cumplido 23 horas de uso) para crear uno nuevo.`;
        }
      } else {
        // >= 2
        puedeCrearNuevo = false;
        const masAntiguo = cuentasActivas[cuentasActivas.length - 1];
        tiempoEsperaMs = masAntiguo.expira_en - nowMs;
        const min = Math.ceil(tiempoEsperaMs / 60000);
        explicacion = `Límite máximo alcanzado (2 archivos cruzados activos). Podrás solicitar uno nuevo cuando el más antiguo expire en ${min} minuto(s).`;
      }

      return res.json({
        codigo: 200,
        mensaje: 'OK',
        data: {
          device_uuid: deviceUuid,
          archivos_activos_count: cuentasActivas.length,
          puede_crear_nuevo: puedeCrearNuevo,
          tiempo_espera_ms: tiempoEsperaMs,
          tiempo_espera_horas: Number((tiempoEsperaMs / 3600000).toFixed(2)),
          explicacion,
          archivos: cuentasActivas.map(c => ({
            id: c.id,
            plantilla_nombre: c.plantilla_nombre,
            protocolo: c.protocolo,
            operador_nombre: c.operador_nombre,
            operador_bandera: c.operador_bandera,
            expira_en: c.expira_en,
            expira_en_iso: new Date(c.expira_en).toISOString(),
            tiempo_restante_ms: c.expira_en - nowMs,
            tiempo_restante_minutos: Math.ceil((c.expira_en - nowMs) / 60000),
            veces_entregada: c.veces_entregada
          }))
        }
      });
    } catch (err: any) {
      return res.status(500).json({ codigo: 500, mensaje: 'Error al consultar estado: ' + err.message });
    }
  }
);

/**
 * POST /api/bot/cuentas/confirmacion
 * Ruta reservada para el bot de Telegram (Sección 6)
 * Protegida con header BOT_API_KEY.
 * Responde 501 Not Implemented explicando el propósito futuro.
 */
publicAvgRouter.post('/bot/cuentas/confirmacion', (req: Request, res: Response) => {
  const apiKeyHeader = req.headers['x-bot-key'] || req.headers['x-bot-api-key'] || req.headers['authorization'];
  const expectedKey = env.BOT_API_KEY;

  const providedKey = typeof apiKeyHeader === 'string'
    ? apiKeyHeader.replace(/^Bearer\s+/i, '').trim()
    : '';

  if (!providedKey || providedKey !== expectedKey) {
    return res.status(401).json({
      codigo: 401,
      mensaje: 'Acceso no autorizado: BOT_API_KEY inválida o ausente.'
    });
  }

  // Comentario explicativo de propósito futuro (Sección 6)
  return res.status(501).json({
    codigo: 501,
    mensaje: 'Endpoint reservado para confirmación asíncrona del bot de Telegram. ' +
      'Permitirá al bot remoto confirmar el aprovisionamiento real de la cuenta (marcar "activa" o reportar "error") ' +
      'cuando la infraestructura de servidores VPN esté completamente enlazada.'
  });
});

export default publicAvgRouter;
