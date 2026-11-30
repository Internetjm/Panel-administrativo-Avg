import { getDb } from '../config/db';
import { env } from '../config/env';
import { PlantillaAvgRow } from './avgService';

export interface CuentaDispositivoRow {
  id: number;
  device_uuid: string;
  plantilla_id: number;
  usuario: string;
  clave: string;
  expira_en: number;
  estado: 'pendiente' | 'activa' | 'error' | 'vencida';
  creada_en: string;
  provisionada_en?: string | null;
  error_mensaje?: string | null;
  meta_json?: string;
  ultimo_entregado_en: string;
  veces_entregada: number;
}

export interface ProvisionResult {
  ok: boolean;
  estado: 'activa' | 'pendiente' | 'error';
  mensaje: string;
  meta?: Record<string, any>;
}

/**
 * Interfaz esperada cuando el bot de Telegram de aprovisionamiento esté conectado:
 * 
 * interface BotProvisionPayload {
 *   action: 'CREATE_ACCOUNT';
 *   account_id: number;
 *   usuario: string;
 *   clave: string;
 *   device_uuid: string;
 *   expira_en: number; // epoch ms
 *   duracion_horas: 24;
 *   protocolo: string;
 *   tunnel_type: number;
 *   server_ip: string;
 *   server_port: number;
 *   callback_url: string; // ej: https://tu-dominio.com/api/bot/cuentas/confirmacion
 * }
 */

/**
 * Aprovisiona la cuenta en el servidor remoto o bot
 * Modos:
 * - 'disabled' (por defecto): No requiere bot externo, activa la cuenta de inmediato para entrega fluida.
 * - 'bot': Envía la solicitud al bot de Telegram y espera confirmación asíncrona.
 */
export async function provisionarCuenta(
  cuenta: {
    id?: number;
    device_uuid: string;
    usuario: string;
    clave: string;
    expira_en: number;
    meta_json?: string;
  },
  plantilla: PlantillaAvgRow
): Promise<ProvisionResult> {
  const mode = env.PROVISION_MODE || 'disabled';

  if (mode === 'disabled') {
    // Modo directo para pruebas o cuando las cuentas se gestionan estáticamente
    return {
      ok: true,
      estado: 'activa',
      mensaje: 'Aprovisionamiento en modo disabled (cuenta marcada activa automáticamente para entrega directa).'
    };
  }

  if (mode === 'bot') {
    // ==========================================================================
    // TODO: AQUI SE ENVIARÁ AL BOT DE TELEGRAM EL PAYLOAD DE CREACIÓN DE CUENTA
    // ==========================================================================
    // Cuando el usuario defina el flujo exacto del bot, se llamará a la API
    // del bot de Telegram enviando:
    // {
    //   usuario: cuenta.usuario,
    //   clave: cuenta.clave,
    //   expira_en: cuenta.expira_en,
    //   protocolo: plantilla.protocolo,
    //   tunnel_type: plantilla.tunnel_type,
    //   plantilla_id: plantilla.id,
    //   server_ip: plantilla.server_ip,
    //   server_port: plantilla.server_port
    // }
    // Y el bot confirmará llamando a POST /api/bot/cuentas/confirmacion con BOT_API_KEY.
    // ==========================================================================

    return {
      ok: true,
      estado: 'pendiente',
      mensaje: 'Solicitud de aprovisionamiento encolada para el Bot de Telegram (pendiente de confirmación).'
    };
  }

  return {
    ok: true,
    estado: 'activa',
    mensaje: 'Cuenta activada por defecto.'
  };
}

/**
 * Tarea periódica: marca como 'vencida' toda cuenta con expira_en pasado (sin borrar datos)
 */
export function marcarCuentasVencidas(): number {
  try {
    const db = getDb();
    const nowMs = Date.now();
    const result = db.prepare(`
      UPDATE cuentas_dispositivo
      SET estado = 'vencida'
      WHERE expira_en <= ? AND estado = 'activa'
    `).run(nowMs);

    return result.changes;
  } catch (err: any) {
    console.error('[ProvisionService] Error al marcar cuentas vencidas:', err.message);
    return 0;
  }
}

let cleanupTimer: NodeJS.Timeout | null = null;

/**
 * Inicia el cron / intervalo de limpieza de cuentas vencidas cada 5 minutos
 */
export function iniciarCronCuentasVencidas(intervalMinutes: number = 5): void {
  if (cleanupTimer) clearInterval(cleanupTimer);

  // Ejecutar una vez al inicio
  marcarCuentasVencidas();

  cleanupTimer = setInterval(() => {
    const updated = marcarCuentasVencidas();
    if (updated > 0) {
      console.log(`[ProvisionService] Se marcaron ${updated} cuenta(s) como 'vencida(s)'.`);
    }
  }, intervalMinutes * 60 * 1000);
}
