import { getDb } from '../config/db';
import { UsuarioDto } from '../types/dto';

export function mapToUsuarioDto(row: any): UsuarioDto {
  return {
    codigoUsuario: row.cod_usuario,
    identificacionUsuario: row.ide_usuario,
    nombreUsuario: row.nom_usuario || '',
    correoUsuario: row.cor_usuario || '',
    codigoEmpresa: row.cod_empresa || 1,
    nombreEmpresa: row.nom_empresa || '',
    imagenUsuario: row.ima_usuario || '',
    idDevice: row.ide_devices || '',
    estadoUsuario: row.est_usuario || '',
    rolUsuario: row.cod_rolusua || 2,
    password: row.pas_usuario || '',
    codRespuesta: 0,
    desRespuesta: ''
  };
}

export function validarUsuario(usuario: string): UsuarioDto | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE ide_usuario = ?').get(usuario) as any;
  if (!row) return null;
  return mapToUsuarioDto(row);
}

export function obtenerDatosUsuarioPorUsuario(usuario: string): UsuarioDto | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE ide_usuario = ?').get(usuario) as any;
  if (!row) return null;
  return mapToUsuarioDto(row);
}

export function obtenerDatosUsuarioPorCorreo(correo: string): UsuarioDto | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM usuarios WHERE cor_usuario = ?').get(correo) as any;
  if (!row) return null;
  return mapToUsuarioDto(row);
}

export function registrarUsuario(dao: Partial<UsuarioDto>): UsuarioDto {
  const db = getDb();
  const ide_usuario = dao.identificacionUsuario;
  const pas_usuario = dao.password || '';
  const nom_usuario = dao.nombreUsuario || '';
  const cor_usuario = dao.correoUsuario || '';
  const cod_empresa = dao.codigoEmpresa || 1;
  const nom_empresa = dao.nombreEmpresa || '';
  const ima_usuario = dao.imagenUsuario || '';
  const ide_devices = dao.idDevice || '';
  const est_usuario = dao.estadoUsuario || 'P';
  const cod_rolusua = 2; // Forzado a 2 igual que en el original

  const stmt = db.prepare(`
    INSERT INTO usuarios (
      ide_usuario, pas_usuario, nom_usuario, cor_usuario, cod_empresa, nom_empresa, ima_usuario, ide_devices, est_usuario, cod_rolusua
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    ide_usuario,
    pas_usuario,
    nom_usuario,
    cor_usuario,
    cod_empresa,
    nom_empresa,
    ima_usuario,
    ide_devices,
    est_usuario,
    cod_rolusua
  );

  const newRow = db.prepare('SELECT * FROM usuarios WHERE cod_usuario = ?').get(result.lastInsertRowid) as any;
  return mapToUsuarioDto(newRow);
}

export function actualizarDispositivoUsuario(codUsuario: number, codEmpresa: number, nuevoIdDevice: string): boolean {
  const db = getDb();
  const stmt = db.prepare('UPDATE usuarios SET ide_devices = ? WHERE cod_usuario = ? AND cod_empresa = ?');
  const result = stmt.run(nuevoIdDevice, codUsuario, codEmpresa);
  return result.changes > 0;
}
