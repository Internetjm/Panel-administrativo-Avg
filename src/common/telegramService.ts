import { env } from '../config/env';
import { uploadWallpaperToTelegram, createForumTopic, fetchTelegramFileStream, getTelegramConfig } from '../services/telegramService';

export async function enviarMensajeAsync(texto: string, customChatId?: string, messageThreadId?: number): Promise<boolean> {
  const { token, chatId } = getTelegramConfig(customChatId);
  if (!token || !chatId) return false;

  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const payload: any = {
      chat_id: chatId,
      text: texto,
      parse_mode: 'Markdown'
    };
    if (messageThreadId !== undefined && messageThreadId !== null) {
      payload.message_thread_id = messageThreadId;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    return response.ok;
  } catch (error) {
    console.error('Error al enviar mensaje a Telegram:', error);
    return false;
  }
}

export async function enviarFotoAsync(imageBytes: Buffer, caption: string, customChatId?: string, messageThreadId?: number): Promise<boolean> {
  const res = await uploadWallpaperToTelegram(imageBytes, 'image.jpg', 'image/jpeg', caption, customChatId, messageThreadId);
  return res.success;
}

export async function subirImagenATelegramCloudAsync(
  imageBytes: Buffer, 
  caption: string, 
  customChatId?: string, 
  messageThreadId?: number
): Promise<{ success: boolean; fileUrl?: string; fileId?: string }> {
  const res = await uploadWallpaperToTelegram(imageBytes, 'wallpaper.jpg', 'image/jpeg', caption, customChatId, messageThreadId);
  if (res.success && res.fileId) {
    return {
      success: true,
      fileId: res.fileId,
      fileUrl: `/api/wallpapers/proxy-tg`
    };
  }
  return { success: false };
}

export async function sendMessageByChatId(chatId: string, message: string): Promise<boolean> {
  return enviarMensajeAsync(message, chatId);
}

export async function createForumTopicAsync(
  name: string,
  customChatId?: string
): Promise<{ success: boolean; messageThreadId?: number; error?: string }> {
  return createForumTopic(name, customChatId);
}
