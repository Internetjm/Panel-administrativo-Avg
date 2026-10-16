import { getDb } from '../config/db';
import { CorreoDto, MensajesDto } from '../types/dto';

export function mapToCorreoDto(row: any): CorreoDto {
  return {
    idePlantilla: row.cod_corplan,
    nombrePlantilla: row.nom_corplan,
    cuerpoCorreo: row.bod_corplan || '',
    correoReceptor: row.rec_corplan || '',
    copiaOculta: row.cop_corplan || '',
    correoEmisor: row.emi_corplan || '',
    nombreEmisor: row.nom_emiplan || '',
    asuntoCorreo: row.asu_corplan || '',
    claveCorreo: row.pas_emiplan || '',
    servidorCorreo: row.smt_corplan || '',
    puertoCorreo: row.pue_corplan || 587,
    enableSSL: row.ssl_corplan || '',
    archivoAdjunto: row.adj_corplan || '',
    estado: row.est_corplan || '',
    nombreEstado: row.nom_estplan || '',
    codRespuesta: 0,
    desRespuesta: '',
    idDevice: ''
  };
}

export function consultarPlantillaPorNombre(nombre: string): CorreoDto | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM plantillas_correo WHERE nom_corplan = ?').get(nombre) as any;
  if (!row) return null;
  return mapToCorreoDto(row);
}

export function insertarCodigoCorreo(
  tipoProceso: string,
  codigo: string,
  correoUsuario: string,
  telegramUsuario: string,
  codUsuario: number
): boolean {
  const db = getDb();
  const now = new Date().toISOString();
  const expire = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

  const stmt = db.prepare(`
    INSERT INTO codigos_verificacion (
      tip_proceso, cod_correos, fec_enviado, fec_expirar, num_intento, est_plancor, usu_correos, usu_telegra, cod_usuario
    ) VALUES (?, ?, ?, ?, 0, 'P', ?, ?, ?)
  `);

  const result = stmt.run(tipoProceso, codigo, now, expire, correoUsuario, telegramUsuario, codUsuario);
  return result.changes > 0;
}

export function verificarCodigo(
  tipoProceso: string,
  codigoIngresado: string,
  identificador: string,
  campoIdentificador: 'usu_correos' | 'usu_telegra'
): MensajesDto {
  const db = getDb();
  const row = db.prepare(`
    SELECT * FROM codigos_verificacion
    WHERE tip_proceso = ? AND ${campoIdentificador} = ? AND est_plancor = 'P'
    ORDER BY cod_plancod DESC LIMIT 1
  `).get(tipoProceso, identificador) as any;

  if (!row) {
    return { codRespuesta: 1, desRespuesta: 'Código inválido o no encontrado.' };
  }

  const ahora = new Date();
  const expira = new Date(row.fec_expirar);
  if (ahora > expira) {
    db.prepare("UPDATE codigos_verificacion SET est_plancor = 'X' WHERE cod_plancod = ?").run(row.cod_plancod);
    return { codRespuesta: 1, desRespuesta: 'El código ha expirado.' };
  }

  if (row.cod_correos !== codigoIngresado) {
    const intentos = row.num_intento + 1;
    db.prepare('UPDATE codigos_verificacion SET num_intento = ? WHERE cod_plancod = ?').run(intentos, row.cod_plancod);
    
    // 5 attempts max
    if (intentos >= 5) {
      db.prepare("UPDATE codigos_verificacion SET est_plancor = 'X' WHERE cod_plancod = ?").run(row.cod_plancod);
      return { codRespuesta: 2, desRespuesta: 'Demasiados intentos fallidos con este código.' };
    }
    return { codRespuesta: 1, desRespuesta: 'Código incorrecto.' };
  }

  db.prepare("UPDATE codigos_verificacion SET est_plancor = 'V' WHERE cod_plancod = ?").run(row.cod_plancod);
  return { codRespuesta: 0, desRespuesta: 'Código verificado correctamente.' };
}
