import { env } from '../config/env';
import { getDb } from '../config/db';

export interface TelegramUploadResult {
  success: boolean;
  fileId?: string;
  fileUniqueId?: string;
  chatId?: string;
  messageId?: number;
  error?: string;
}

export interface TelegramTopicResult {
  success: boolean;
  messageThreadId?: number;
  error?: string;
}

export interface TelegramConfig {
  token: string;
  chatId: string;
  storageMode: 'document' | 'photo';
}

export function getTelegramConfig(customChatId?: string): TelegramConfig {
  let token = '';
  let chatId = '';
  let storageMode: 'document' | 'photo' = 'document';

  try {
    const db = getDb();
    const rows = db.prepare('SELECT clave, valor FROM configuracion WHERE clave IN (?, ?, ?)').all(
      'telegram_bot_token',
      'telegram_chat_id',
      'telegram_storage_mode'
    ) as Array<{ clave: string; valor: string }>;

    for (const r of rows) {
      if (r.clave === 'telegram_bot_token' && r.valor) token = r.valor.trim();
      if (r.clave === 'telegram_chat_id' && r.valor) chatId = r.valor.trim();
      if (r.clave === 'telegram_storage_mode' && r.valor) storageMode = (r.valor.trim() === 'photo' ? 'photo' : 'document');
    }
  } catch (e) {}

  if (!token) token = (env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!chatId) chatId = (customChatId || env.TELEGRAM_CHAT_ID || '').trim();
  if (customChatId) chatId = customChatId.trim();

  return { token, chatId, storageMode };
}

export function isTelegramConfigured(): boolean {
  const { token, chatId } = getTelegramConfig();
  return Boolean(
    token &&
    token.trim() !== '' &&
    token !== '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN'
  );
}

export function escapeHtml(str: any): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Upload wallpaper image to Telegram supergroup or channel.
 * Uses sendDocument by default to preserve 100% lossless resolution, or sendPhoto.
 */
export async function uploadWallpaperToTelegram(
  imageBuffer: Buffer,
  filename: string,
  mimeType: string,
  caption: string,
  customChatId?: string,
  messageThreadId?: number
): Promise<TelegramUploadResult> {
  const tgConfig = getTelegramConfig(customChatId);

  if (!tgConfig.token || tgConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return {
      success: false,
      error: 'Telegram Bot Token no está configurado. Por favor ingresa el token en la pestaña Telegram del panel de administración.'
    };
  }

  const token = tgConfig.token;
  const targetChatId = customChatId || tgConfig.chatId;

  if (!targetChatId) {
    return {
      success: false,
      error: 'Telegram Chat ID no especificado ni en base de datos ni en la petición.'
    };
  }

  const useDocument = tgConfig.storageMode === 'document';
  const methodName = useDocument ? 'sendDocument' : 'sendPhoto';
  const url = `https://api.telegram.org/bot${token}/${methodName}`;

  try {
    const doUpload = async (threadId?: number, withHtml: boolean = true) => {
      const formData = new FormData();
      formData.append('chat_id', targetChatId);
      formData.append('caption', withHtml ? caption : caption.replace(/<[^>]+>/g, ''));
      if (withHtml) {
        formData.append('parse_mode', 'HTML');
      }

      if (threadId !== undefined && threadId !== null && Number(threadId) > 0) {
        formData.append('message_thread_id', String(threadId));
      }

      const blob = new Blob([imageBuffer], { type: mimeType });
      const fieldName = useDocument ? 'document' : 'photo';
      formData.append(fieldName, blob, filename);

      const resp = await fetch(url, {
        method: 'POST',
        body: formData
      });
      return await resp.json() as any;
    };

    let data = await doUpload(messageThreadId, true);

    // If failed, retry without message_thread_id in case topic is invalid
    if (!data.ok && messageThreadId) {
      console.warn('[TelegramService] Reintentando upload a chat raíz sin topic:', data.description);
      data = await doUpload(undefined, true);
    }

    // If failed due to HTML parse mode, retry plain text
    if (!data.ok) {
      console.warn('[TelegramService] Reintentando upload con texto plano:', data.description);
      data = await doUpload(undefined, false);
    }

    if (!data.ok) {
      const errMsg = data.description || 'Error desconocido al subir imagen a Telegram.';
      console.error('[TelegramService] Error en upload:', errMsg);
      return { success: false, error: errMsg };
    }

    const message = data.result;
    const messageId = message.message_id;
    const chatId = String(message.chat?.id || targetChatId);

    let fileId = '';
    let fileUniqueId = '';

    if (useDocument && message.document) {
      fileId = message.document.file_id;
      fileUniqueId = message.document.file_unique_id;
    } else if (message.photo && message.photo.length > 0) {
      const topPhoto = message.photo[message.photo.length - 1];
      fileId = topPhoto.file_id;
      fileUniqueId = topPhoto.file_unique_id;
    }

    return {
      success: true,
      fileId,
      fileUniqueId,
      chatId,
      messageId
    };
  } catch (err: any) {
    console.error('[TelegramService] Excepción en uploadWallpaperToTelegram:', err);
    return {
      success: false,
      error: err.message
    };
  }
}

/**
 * Safely download image stream from Telegram CDN without exposing bot token to clients.
 */
export async function fetchTelegramFileStream(
  fileId: string
): Promise<{ success: boolean; buffer?: Buffer; contentType?: string; error?: string }> {
  const tgConfig = getTelegramConfig();
  if (!tgConfig.token || tgConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram no configurado' };
  }

  const token = tgConfig.token;

  try {
    // 1. Get file path
    const getFileUrl = `https://api.telegram.org/bot${token}/getFile?file_id=${fileId}`;
    const infoRes = await fetch(getFileUrl);
    const infoData: any = await infoRes.json();

    if (!infoRes.ok || !infoData.ok || !infoData.result?.file_path) {
      return {
        success: false,
        error: infoData.description || 'No se pudo obtener la ruta del archivo en Telegram.'
      };
    }

    const filePath = infoData.result.file_path;
    const downloadUrl = `https://api.telegram.org/file/bot${token}/${filePath}`;

    // 2. Fetch the binary from Telegram CDN
    const fileRes = await fetch(downloadUrl);
    if (!fileRes.ok) {
      return { success: false, error: 'Fallo al descargar archivo desde Telegram CDN.' };
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const contentType = fileRes.headers.get('content-type') || 'image/jpeg';

    return {
      success: true,
      buffer,
      contentType
    };
  } catch (err: any) {
    console.error('[TelegramService] Error en fetchTelegramFileStream:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Create a new Forum Topic in a Telegram Group
 */
export async function createForumTopic(
  name: string,
  customChatId?: string,
  customToken?: string
): Promise<TelegramTopicResult> {
  const manualConfig = getTelegramManualConfig();
  const tgConfig = getTelegramConfig(customChatId);
  const token = customToken || manualConfig.token || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return {
      success: false,
      error: 'Telegram Bot Token no está configurado. Por favor ingresa el token en la sección Telegram del panel.'
    };
  }

  const targetChatId = customChatId || manualConfig.chatId || tgConfig.chatId;

  if (!targetChatId) {
    return {
      success: false,
      error: 'Chat ID de supergrupo no configurado.'
    };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/createForumTopic`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        name: name
      })
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      return {
        success: false,
        error: data.description || 'Error al crear tema en Telegram.'
      };
    }

    return {
      success: true,
      messageThreadId: data.result?.message_thread_id
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Edit an existing Forum Topic name in a Telegram Group
 */
export async function editForumTopic(
  name: string,
  customChatId?: string,
  messageThreadId?: number,
  customToken?: string
): Promise<{ success: boolean; error?: string }> {
  if (!messageThreadId || Number(messageThreadId) <= 0) {
    return { success: false, error: 'ID de tema en Telegram no válido o ausente.' };
  }

  const tgConfig = getTelegramConfig(customChatId);
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;

  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/editForumTopic`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        message_thread_id: Number(messageThreadId),
        name: name
      })
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      console.warn('[TelegramService] Error en editForumTopic:', data.description);
      return {
        success: false,
        error: data.description || 'Error al editar el tema en Telegram.'
      };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[TelegramService] Excepción en editForumTopic:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Delete / Remove a Forum Topic from a Telegram Group
 */
export async function deleteForumTopic(
  customChatId?: string,
  messageThreadId?: number,
  customToken?: string
): Promise<{ success: boolean; error?: string }> {
  if (!messageThreadId || Number(messageThreadId) <= 0) {
    return { success: false, error: 'ID de tema en Telegram no válido o ausente.' };
  }

  const tgConfig = getTelegramConfig(customChatId);
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;

  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/deleteForumTopic`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        message_thread_id: Number(messageThreadId)
      })
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      console.warn('[TelegramService] Error en deleteForumTopic:', data.description);
      return {
        success: false,
        error: data.description || 'Error al eliminar el tema en Telegram.'
      };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[TelegramService] Excepción en deleteForumTopic:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Ping / Verify bot credentials and chat status
 */
export async function testTelegramBot(): Promise<{
  ok: boolean;
  botInfo?: any;
  error?: string;
}> {
  const tgConfig = getTelegramConfig();
  if (!tgConfig.token || tgConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return {
      ok: false,
      error: 'TELEGRAM_BOT_TOKEN no configurado en la base de datos ni en variables de entorno.'
    };
  }

  const token = tgConfig.token;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data: any = await res.json();
    if (res.ok && data.ok) {
      return { ok: true, botInfo: data.result };
    }
    return { ok: false, error: data.description || 'Error al validar bot' };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// ==============================================================================
// TELEGRAM INTEGRATION FOR ACCOUNTS & REWARDS (CUENTAS & REGALOS)
// ==============================================================================

export interface TelegramAccountsConfig {
  token: string;
  chatId: string;
  active: boolean;
}

export function getTelegramAccountsConfig(customChatId?: string): TelegramAccountsConfig {
  let token = '';
  let chatId = '';
  let active = true;

  try {
    const db = getDb();
    const rows = db.prepare('SELECT clave, valor FROM configuracion WHERE clave IN (?, ?, ?, ?, ?)').all(
      'telegram_accounts_bot_token',
      'telegram_accounts_chat_id',
      'telegram_accounts_sync_active',
      'telegram_bot_token',
      'telegram_chat_id'
    ) as Array<{ clave: string; valor: string }>;

    let fallbackToken = '';
    let fallbackChatId = '';

    for (const r of rows) {
      if (r.clave === 'telegram_accounts_bot_token' && r.valor) token = r.valor.trim();
      if (r.clave === 'telegram_accounts_chat_id' && r.valor) chatId = r.valor.trim();
      if (r.clave === 'telegram_accounts_sync_active') active = r.valor.trim() === 'true';
      if (r.clave === 'telegram_bot_token' && r.valor) fallbackToken = r.valor.trim();
      if (r.clave === 'telegram_chat_id' && r.valor) fallbackChatId = r.valor.trim();
    }

    if (!token) token = fallbackToken || (env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!chatId) chatId = fallbackChatId || (env.TELEGRAM_CHAT_ID || '').trim();
  } catch (e) {
    token = (env.TELEGRAM_BOT_TOKEN || '').trim();
    chatId = (env.TELEGRAM_CHAT_ID || '').trim();
  }

  if (customChatId) chatId = customChatId.trim();

  return { token, chatId, active };
}

/**
 * Publish a new account credentials card directly into its Telegram Forum Topic
 */
export async function publishAccountToTelegramTopic(params: {
  accountId: number;
  categoriaNombre: string;
  correo: string;
  password: string;
  pin?: string;
  notas?: string;
  limiteEntregas?: number;
  wallpaperNombre?: string;
  creadoPor?: string;
  customChatId?: string;
  messageThreadId?: number;
}): Promise<{ success: boolean; messageId?: number; chatId?: string; error?: string }> {
  const tgConfig = getTelegramAccountsConfig(params.customChatId);

  if (!tgConfig.token || tgConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no configurado para cuentas.' };
  }

  const targetChatId = params.customChatId || tgConfig.chatId;
  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo para cuentas no configurado.' };
  }

  const categoryClean = (params.categoriaNombre || 'PREMIOS').replace(/[^a-zA-Z0-9]/g, '');

  let text = `🎁 <b>NUEVA CUENTA REGISTRADA • AVG PREMIOS</b>\n\n`;
  text += `📁 <b>Categoría:</b> #${escapeHtml(categoryClean)}\n`;
  text += `📧 <b>Correo / Usuario:</b> <code>${escapeHtml(params.correo)}</code>\n`;
  text += `🔑 <b>Contraseña:</b> <code>${escapeHtml(params.password)}</code>\n`;
  if (params.pin && params.pin.trim() !== '') {
    text += `🔢 <b>PIN de Acceso:</b> <code>${escapeHtml(params.pin.trim())}</code>\n`;
  }
  if (params.wallpaperNombre && params.wallpaperNombre.trim() !== '') {
    text += `🖼️ <b>Wallpaper Asociado:</b> ${escapeHtml(params.wallpaperNombre.trim())}\n`;
  }
  if (params.notas && params.notas.trim() !== '') {
    text += `📝 <b>Notas / Instrucciones:</b> <i>${escapeHtml(params.notas.trim())}</i>\n`;
  }
  const lim = params.limiteEntregas !== undefined && params.limiteEntregas !== null ? params.limiteEntregas : 1;
  if (lim > 1) {
    text += `👥 <b>Límite de asignaciones:</b> <b>${lim} usuarios (cupos)</b>\n`;
  } else {
    text += `👥 <b>Límite de asignaciones:</b> 1 usuario (cuenta exclusiva)\n`;
  }
  text += `👤 <b>Registrado por:</b> @${escapeHtml(params.creadoPor || 'admin')}\n`;
  text += `⚡ <b>Estado:</b> 🟢 DISPONIBLE\n`;
  if (params.accountId && params.accountId > 0) {
    text += `🆔 <b>ID Sistema:</b> #${params.accountId}\n`;
  }
  text += `\n<i>Almacenado seguro en el Supergrupo de Cuentas AVG</i>`;

  try {
    const url = `https://api.telegram.org/bot${tgConfig.token}/sendMessage`;

    const sendMessageToTelegram = async (threadId?: number, withHtml: boolean = true) => {
      const payload: any = {
        chat_id: targetChatId,
        text: withHtml ? text : text.replace(/<[^>]+>/g, '')
      };
      if (withHtml) {
        payload.parse_mode = 'HTML';
      }
      if (threadId !== undefined && threadId !== null && Number(threadId) > 0) {
        payload.message_thread_id = Number(threadId);
      }
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return await response.json() as any;
    };

    let data = await sendMessageToTelegram(params.messageThreadId, true);

    // If failed, retry without message_thread_id
    if (!data.ok && params.messageThreadId) {
      console.warn('[TelegramAccounts] Reintentando envío a chat raíz sin topic:', data.description);
      data = await sendMessageToTelegram(undefined, true);
    }

    // If still failed, retry plain text
    if (!data.ok) {
      console.warn('[TelegramAccounts] Reintentando envío con texto plano:', data.description);
      data = await sendMessageToTelegram(undefined, false);
    }

    if (!data.ok) {
      console.warn('[TelegramAccounts] Fallo al enviar cuenta a Telegram:', data.description);
      return { success: false, error: data.description || 'Error al enviar a Telegram' };
    }

    return {
      success: true,
      messageId: data.result?.message_id,
      chatId: targetChatId
    };
  } catch (err: any) {
    console.error('[TelegramAccounts] Excepción al enviar cuenta a Telegram:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Send notification to Telegram Topic when an account is claimed / delivered
 */
export async function notifyDeliveredAccountToTelegram(params: {
  categoriaNombre: string;
  correoCuenta: string;
  emailDestinatario: string;
  wallpaperNombre?: string;
  entregasActuales?: number;
  limiteEntregas?: number;
  customChatId?: string;
  messageThreadId?: number;
}): Promise<{ success: boolean; error?: string }> {
  const tgConfig = getTelegramAccountsConfig(params.customChatId);
  if (!tgConfig.token || !tgConfig.chatId) return { success: false, error: 'Telegram no configurado' };

  const targetChatId = params.customChatId || tgConfig.chatId;

  let text = `🎉 <b>¡CUENTA ENTREGADA / RECLAMADA TRAS ANUNCIO!</b>\n\n`;
  text += `📁 <b>Servicio:</b> ${escapeHtml(params.categoriaNombre)}\n`;
  text += `📧 <b>Cuenta Entregada:</b> <code>${escapeHtml(params.correoCuenta)}</code>\n`;
  text += `👤 <b>Entregada a Usuario:</b> <code>${escapeHtml(params.emailDestinatario)}</code>\n`;
  if (params.wallpaperNombre) {
    text += `🖼️ <b>Wallpaper Ganado:</b> ${escapeHtml(params.wallpaperNombre)}\n`;
  }
  if (params.entregasActuales !== undefined && params.limiteEntregas !== undefined) {
    text += `📊 <b>Progreso de Asignación:</b> ${params.entregasActuales} / ${params.limiteEntregas} entregas\n`;
  }
  text += `🕒 <b>Fecha de Entrega:</b> ${new Date().toLocaleString('es-ES')}\n`;
  text += `⚡ <b>Estado:</b> 🔵 ENTREGADA\n\n`;
  text += `<i>Notificación automática desde Flutter Client API</i>`;

  try {
    const url = `https://api.telegram.org/bot${tgConfig.token}/sendMessage`;

    const sendNotify = async (threadId?: number, withHtml: boolean = true) => {
      const payload: any = {
        chat_id: targetChatId,
        text: withHtml ? text : text.replace(/<[^>]+>/g, '')
      };
      if (withHtml) {
        payload.parse_mode = 'HTML';
      }
      if (threadId !== undefined && threadId !== null && Number(threadId) > 0) {
        payload.message_thread_id = Number(threadId);
      }
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return await response.json() as any;
    };

    let data = await sendNotify(params.messageThreadId, true);
    if (!data.ok && params.messageThreadId) {
      data = await sendNotify(undefined, true);
    }
    if (!data.ok) {
      data = await sendNotify(undefined, false);
    }

    return { success: Boolean(data.ok) };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Send notification to Telegram Topic when an existing account is linked to a wallpaper
 */
export async function notifyAccountLinkedToWallpaper(params: {
  accountId: number;
  categoriaNombre: string;
  correo: string;
  wallpaperNombre: string;
  notas?: string;
  limiteEntregas?: number;
  totalEntregas?: number;
  creadoPor?: string;
  customChatId?: string;
  messageThreadId?: number;
}): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const tgConfig = getTelegramAccountsConfig(params.customChatId);
  if (!tgConfig.token || !tgConfig.chatId) return { success: false, error: 'Telegram no configurado' };

  const targetChatId = params.customChatId || tgConfig.chatId;

  let text = `🔗 <b>CUENTA VINCULADA A WALLPAPER • AVG PREMIOS</b>\n\n`;
  text += `📁 <b>Categoría:</b> ${escapeHtml(params.categoriaNombre)}\n`;
  text += `📧 <b>Cuenta:</b> <code>${escapeHtml(params.correo)}</code>\n`;
  text += `🖼️ <b>Wallpaper Asociado:</b> ${escapeHtml(params.wallpaperNombre)}\n`;
  if (params.notas && params.notas.trim() !== '') {
    text += `📝 <b>Notas:</b> <i>${escapeHtml(params.notas.trim())}</i>\n`;
  }
  const lim = params.limiteEntregas || 1;
  const tot = params.totalEntregas || 0;
  text += `👥 <b>Cupos:</b> ${tot}/${lim} asignados (${Math.max(0, lim - tot)} libres)\n`;
  text += `👤 <b>Vinculado por:</b> @${escapeHtml(params.creadoPor || 'admin')}\n\n`;
  text += `<i>Actualización sincronizada con AVG Wallpapers API</i>`;

  try {
    const url = `https://api.telegram.org/bot${tgConfig.token}/sendMessage`;

    const sendMsg = async (threadId?: number, withHtml: boolean = true) => {
      const payload: any = {
        chat_id: targetChatId,
        text: withHtml ? text : text.replace(/<[^>]+>/g, '')
      };
      if (withHtml) {
        payload.parse_mode = 'HTML';
      }
      if (threadId !== undefined && threadId !== null && Number(threadId) > 0) {
        payload.message_thread_id = Number(threadId);
      }
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return await response.json() as any;
    };

    let data = await sendMsg(params.messageThreadId, true);
    if (!data.ok && params.messageThreadId) {
      data = await sendMsg(undefined, true);
    }
    if (!data.ok) {
      data = await sendMsg(undefined, false);
    }

    return {
      success: Boolean(data.ok),
      messageId: data.result?.message_id
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Create a new Forum Topic in the Telegram Accounts Supergroup
 */
export async function createAccountsForumTopic(
  name: string,
  customChatId?: string
): Promise<TelegramTopicResult> {
  const tgAccountsConfig = getTelegramAccountsConfig(customChatId);
  return createForumTopic(name, tgAccountsConfig.chatId, tgAccountsConfig.token);
}

/**
 * Edit an existing Forum Topic name in the Telegram Accounts Supergroup
 */
export async function editAccountsForumTopic(
  name: string,
  customChatId?: string,
  messageThreadId?: number
): Promise<{ success: boolean; error?: string }> {
  const tgAccountsConfig = getTelegramAccountsConfig(customChatId);
  return editForumTopic(name, tgAccountsConfig.chatId, messageThreadId, tgAccountsConfig.token);
}

/**
 * Delete a Forum Topic in the Telegram Accounts Supergroup
 */
export async function deleteAccountsForumTopic(
  customChatId?: string,
  messageThreadId?: number
): Promise<{ success: boolean; error?: string }> {
  const tgAccountsConfig = getTelegramAccountsConfig(customChatId);
  return deleteForumTopic(tgAccountsConfig.chatId, messageThreadId, tgAccountsConfig.token);
}

/**
 * Ping / Verify bot credentials and chat status specifically for Accounts & Rewards
 */
export async function testTelegramAccountsBot(): Promise<{
  ok: boolean;
  botInfo?: any;
  chatInfo?: any;
  isForum?: boolean;
  isBotAdmin?: boolean;
  canManageTopics?: boolean;
  error?: string;
}> {
  const tgAccountsConfig = getTelegramAccountsConfig();
  if (!tgAccountsConfig.token || tgAccountsConfig.token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return {
      ok: false,
      error: 'TELEGRAM_BOT_TOKEN para cuentas no configurado.'
    };
  }

  const token = tgAccountsConfig.token;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const data: any = await res.json();
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.description || 'Error al validar bot de cuentas' };
    }

    let chatInfo: any = null;
    let isForum = false;
    let isBotAdmin = false;
    let canManageTopics = false;

    if (tgAccountsConfig.chatId) {
      try {
        const chatRes = await fetch(`https://api.telegram.org/bot${token}/getChat?chat_id=${tgAccountsConfig.chatId}`);
        const chatData: any = await chatRes.json();
        if (chatRes.ok && chatData.ok) {
          chatInfo = chatData.result;
          isForum = Boolean(chatInfo.is_forum);
        }
      } catch (e) {}

      try {
        const botId = data.result?.id;
        if (botId) {
          const memberRes = await fetch(`https://api.telegram.org/bot${token}/getChatMember?chat_id=${tgAccountsConfig.chatId}&user_id=${botId}`);
          const memberData: any = await memberRes.json();
          if (memberRes.ok && memberData.ok) {
            isBotAdmin = memberData.result.status === 'administrator' || memberData.result.status === 'creator';
            canManageTopics = Boolean(memberData.result.can_manage_topics);
          }
        }
      } catch (e) {}
    }

    return {
      ok: true,
      botInfo: data.result,
      chatInfo,
      isForum,
      isBotAdmin,
      canManageTopics
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

/**
 * Automatically fetch recent Forum Topics created in Telegram and sync them to SQLite categories
 */
export async function syncTopicsFromTelegram(): Promise<{ syncedWallpapers: number; syncedAccounts: number; totalFound: number }> {
  const tgConfig = getTelegramConfig();
  const db = getDb();
  if (!tgConfig.token || tgConfig.token.includes('SAMPLE_TOKEN')) {
    return { syncedWallpapers: 0, syncedAccounts: 0, totalFound: 0 };
  }

  let countW = 0;
  let countA = 0;
  let totalFound = 0;

  try {
    const res = await fetch(`https://api.telegram.org/bot${tgConfig.token}/getUpdates?limit=50`);
    const data: any = await res.json();

    if (data.ok && Array.isArray(data.result)) {
      const wallChatId = String(tgConfig.chatId || '').trim();
      const accChatRow = db.prepare("SELECT valor FROM configuracion WHERE clave = 'telegram_accounts_chat_id'").get() as any;
      const accChatId = String(accChatRow?.valor || '').trim();

      const insertCat = db.prepare(`
        INSERT OR IGNORE INTO categorias (nombre, message_thread_id, chat_id, activo, creada_por)
        VALUES (?, ?, ?, 1, 'telegram_sync')
      `);
      const updateCat = db.prepare(`
        UPDATE categorias SET message_thread_id = ?, chat_id = ?
        WHERE nombre = ? AND (message_thread_id = 0 OR message_thread_id IS NULL)
      `);

      const insertAccCat = db.prepare(`
        INSERT OR IGNORE INTO categorias_cuentas (nombre, message_thread_id, chat_id, activo)
        VALUES (?, ?, ?, 1)
      `);
      const updateAccCat = db.prepare(`
        UPDATE categorias_cuentas SET message_thread_id = ?, chat_id = ?
        WHERE nombre = ? AND (message_thread_id = 0 OR message_thread_id IS NULL)
      `);

      for (const u of data.result) {
        const m = u.message;
        if (m?.forum_topic_created) {
          totalFound++;
          const topicName = m.forum_topic_created.name;
          const threadId = m.message_id;
          const chatId = String(m.chat.id);

          const isWallChat = chatId === wallChatId || chatId.endsWith(wallChatId.replace('-', '')) || wallChatId.endsWith(chatId.replace('-', ''));
          const isAccChat = accChatId && (chatId === accChatId || chatId.endsWith(accChatId.replace('-', '')) || accChatId.endsWith(chatId.replace('-', '')));

          if (isWallChat) {
            const insRes = insertCat.run(topicName, threadId, wallChatId);
            if (insRes.changes > 0) {
              countW++;
            } else {
              updateCat.run(threadId, wallChatId, topicName);
            }
          }

          if (isAccChat) {
            const insRes = insertAccCat.run(topicName, threadId, accChatId);
            if (insRes.changes > 0) {
              countA++;
            } else {
              updateAccCat.run(threadId, accChatId, topicName);
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Error in syncTopicsFromTelegram:', err);
  }

  return { syncedWallpapers: countW, syncedAccounts: countA, totalFound };
}

// ==============================================================================
// TELEGRAM INTEGRATION FOR MANUAL REQUESTS (.DARK) AND TOPIC CHATS
// ==============================================================================

export interface TelegramManualConfig {
  token: string;
  chatId: string;
  enabled: boolean;
}

export function getTelegramManualConfig(): TelegramManualConfig {
  let token = '8694556189:AAEjzMCjVGj1JJe5Fg7Wv460ULNzNBATV4w';
  let chatId = '-1004303816573';
  let enabled = true;

  try {
    const db = getDb();
    const rows = db.prepare('SELECT clave, valor FROM configuracion WHERE clave IN (?, ?, ?)').all(
      'telegram_manual_bot_token',
      'telegram_manual_chat_id',
      'telegram_manual_enabled'
    ) as Array<{ clave: string; valor: string }>;

    for (const r of rows) {
      if (r.clave === 'telegram_manual_bot_token' && r.valor && r.valor.trim() !== '') token = r.valor.trim();
      if (r.clave === 'telegram_manual_chat_id' && r.valor && r.valor.trim() !== '') chatId = r.valor.trim();
      if (r.clave === 'telegram_manual_enabled') enabled = r.valor.trim() === 'true';
    }
  } catch (_) {}

  // Ensure default credentials if still blank
  if (!token) token = '8694556189:AAEjzMCjVGj1JJe5Fg7Wv460ULNzNBATV4w';
  if (!chatId) chatId = '-1004303816573';

  return { token, chatId, enabled };
}

/**
 * Close an existing Forum Topic in Telegram (when the request is fulfilled or finished)
 */
export async function closeForumTopic(
  messageThreadId: number,
  customChatId?: string,
  customToken?: string
): Promise<{ success: boolean; error?: string }> {
  if (!messageThreadId || Number(messageThreadId) <= 0) {
    return { success: false, error: 'ID de tema en Telegram no válido o ausente.' };
  }

  const tgConfig = getTelegramManualConfig();
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;
  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/closeForumTopic`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        message_thread_id: Number(messageThreadId)
      })
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      console.warn('[TelegramService] Error en closeForumTopic:', data.description);
      return { success: false, error: data.description || 'Error al cerrar tema en Telegram.' };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[TelegramService] Excepción en closeForumTopic:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Send a message to a specific Forum Topic thread
 */
export async function sendMessageToTopic(
  text: string,
  messageThreadId: number,
  customChatId?: string,
  customToken?: string
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const tgConfig = getTelegramManualConfig();
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;
  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetChatId,
        message_thread_id: messageThreadId ? Number(messageThreadId) : undefined,
        text,
        parse_mode: 'HTML'
      })
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      return { success: false, error: data.description || 'Error al enviar mensaje al tema.' };
    }

    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Send a document / file (e.g. .dark file) to a specific Forum Topic thread
 */
export async function sendDocumentToTopic(
  fileContent: string | Buffer,
  filename: string,
  caption: string,
  messageThreadId?: number,
  customChatId?: string,
  customToken?: string
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const tgConfig = getTelegramManualConfig();
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;
  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendDocument`;
    const formData = new FormData();
    formData.append('chat_id', targetChatId);
    if (messageThreadId) {
      formData.append('message_thread_id', String(messageThreadId));
    }

    const buffer = typeof fileContent === 'string' ? Buffer.from(fileContent, 'utf-8') : fileContent;
    const blob = new Blob([buffer], { type: 'application/octet-stream' });
    formData.append('document', blob, filename || 'configuracion.dark');

    if (caption) {
      formData.append('caption', caption);
      formData.append('parse_mode', 'HTML');
    }

    const response = await fetch(url, {
      method: 'POST',
      body: formData
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      return { success: false, error: data.description || 'Error al enviar documento al tema.' };
    }

    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Send a photo / screenshot to a specific Forum Topic thread
 */
export async function sendPhotoToTopic(
  imageBuffer: Buffer,
  filename: string,
  mimeType: string,
  caption: string,
  messageThreadId?: number,
  customChatId?: string,
  customToken?: string
): Promise<{ success: boolean; messageId?: number; error?: string }> {
  const tgConfig = getTelegramManualConfig();
  const token = customToken || tgConfig.token;
  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return { success: false, error: 'Telegram Bot Token no está configurado.' };
  }

  const targetChatId = customChatId || tgConfig.chatId;
  if (!targetChatId) {
    return { success: false, error: 'Chat ID de supergrupo no configurado.' };
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendPhoto`;
    const formData = new FormData();
    formData.append('chat_id', targetChatId);
    if (messageThreadId) {
      formData.append('message_thread_id', String(messageThreadId));
    }

    const blob = new Blob([imageBuffer], { type: mimeType || 'image/jpeg' });
    formData.append('photo', blob, filename || 'screenshot.jpg');

    if (caption) {
      formData.append('caption', caption);
      formData.append('parse_mode', 'HTML');
    }

    const response = await fetch(url, {
      method: 'POST',
      body: formData
    });

    const data: any = await response.json();
    if (!response.ok || !data.ok) {
      return { success: false, error: data.description || 'Error al enviar foto al tema de Telegram.' };
    }

    return { success: true, messageId: data.result?.message_id };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Diagnostic test for Telegram Bot and Forum Supergroup
 */
export async function testTelegramForumGroup(
  customToken?: string,
  customChatId?: string
): Promise<{
  ok: boolean;
  bot?: { id: number; username: string; first_name: string };
  chat?: { id: number; title: string; type: string; is_forum?: boolean };
  canManageTopics?: boolean;
  error?: string;
  recommendation?: string;
}> {
  const tgConfig = getTelegramManualConfig();
  const token = (customToken || tgConfig.token).trim();
  const chatId = (customChatId || tgConfig.chatId).trim();

  if (!token || token === '123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN') {
    return {
      ok: false,
      error: 'Bot Token no especificado.',
      recommendation: 'Crea un bot con @BotFather en Telegram y copia el token HTTP API.'
    };
  }

  if (!chatId) {
    return {
      ok: false,
      error: 'Chat ID de supergrupo no especificado.',
      recommendation: 'Crea un Supergrupo en Telegram, activa "Temas" (Topics) en sus ajustes y copia el ID (normalmente empieza con -100).'
    };
  }

  try {
    // 1. Check getMe
    const meRes = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const meData: any = await meRes.json();
    if (!meRes.ok || !meData.ok) {
      return {
        ok: false,
        error: meData.description || 'Token de bot inválido.',
        recommendation: 'Verifica que el token sea el correcto emitido por @BotFather.'
      };
    }

    const botInfo = meData.result;

    // 2. Check getChat
    const chatRes = await fetch(`https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(chatId)}`);
    const chatData: any = await chatRes.json();
    if (!chatRes.ok || !chatData.ok) {
      return {
        ok: false,
        bot: botInfo,
        error: chatData.description || 'No se pudo acceder al grupo.',
        recommendation: `Asegúrate de agregar al bot @${botInfo.username} como Administrador dentro del grupo ${chatId}.`
      };
    }

    const chatInfo = chatData.result;

    // 3. Check member permissions (can_manage_topics)
    let canManageTopics = false;
    try {
      const memberRes = await fetch(
        `https://api.telegram.org/bot${token}/getChatMember?chat_id=${encodeURIComponent(chatId)}&user_id=${botInfo.id}`
      );
      const memberData: any = await memberRes.json();
      if (memberRes.ok && memberData.ok) {
        const m = memberData.result;
        canManageTopics = m.status === 'creator' || (m.status === 'administrator' && (m.can_manage_topics === true || m.can_manage_topics === undefined));
      }
    } catch (_) {}

    const isForum = chatInfo.is_forum === true;

    return {
      ok: true,
      bot: botInfo,
      chat: {
        id: chatInfo.id,
        title: chatInfo.title,
        type: chatInfo.type,
        is_forum: isForum
      },
      canManageTopics,
      recommendation: !isForum
        ? 'IMPORTANTE: El grupo no tiene los Temas (Topics/Foros) activados. Abre los ajustes del grupo en Telegram y activa la opción "Temas" para que el bot pueda crear un hilo por cada usuario.'
        : undefined
    };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}


