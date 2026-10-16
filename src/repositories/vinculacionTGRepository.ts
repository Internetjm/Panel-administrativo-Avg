import { getDb } from '../config/db';
import { VinculacionTGDto } from '../types/dto';

export function mapToVinculacionTGDto(row: any): VinculacionTGDto {
  return {
    idRegistro: row.ide_registr,
    usuarioTelegram: row.usu_telegra,
    chatIdUsuario: row.ide_chatbot,
    codRespuesta: 0,
    desRespuesta: '',
    idDevice: ''
  };
}

export function consultarPorUsuarioTelegram(usuarioTelegram: string): VinculacionTGDto | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM vinculacion_telegram WHERE usu_telegra = ?').get(usuarioTelegram) as any;
  if (!row) return null;
  return mapToVinculacionTGDto(row);
}

export function insertarVinculacion(usuarioTelegram: string, chatId: string): boolean {
  const db = getDb();
  const stmt = db.prepare('INSERT INTO vinculacion_telegram (usu_telegra, ide_chatbot) VALUES (?, ?)');
  const result = stmt.run(usuarioTelegram, chatId);
  return result.changes > 0;
}

export function verificarVinculacion(usuarioTelegram: string): VinculacionTGDto | null {
  // SQLite implementation is identical to consultation
  return consultarPorUsuarioTelegram(usuarioTelegram);
}
