export interface GeneralDto {
  codRespuesta: number;
  desRespuesta: string;
  idDevice: string;
}

export interface UsuarioDto extends GeneralDto {
  codigoUsuario: number;
  identificacionUsuario: string;
  nombreUsuario: string;
  correoUsuario: string;
  codigoEmpresa: number;
  nombreEmpresa: string;
  imagenUsuario: string;
  password?: string;
  codigoCorreo?: string;
  telegramUsuario?: string;
  estadoUsuario: string;
  rolUsuario: number;
}

export interface GenericoDto {
  filtro: string;
  idDevice: string;
}

export interface MensajesDto {
  codRespuesta: number;
  desRespuesta: string;
}

export interface CorreoDto extends GeneralDto {
  idePlantilla: number;
  nombrePlantilla: string;
  cuerpoCorreo: string;
  correoReceptor: string;
  copiaOculta?: string;
  correoEmisor: string;
  nombreEmisor: string;
  asuntoCorreo: string;
  claveCorreo: string;
  servidorCorreo?: string;
  puertoCorreo: number;
  enableSSL: string;
  archivoAdjunto?: string;
  estado: string;
  nombreEstado: string;
}

export interface CodigoPlantillaDto {
  codigoPlantillaCodigo: number;
  tipoProceso: string;         // 'AUTORIZACION' | 'VERIFICACION_CORREO_REGISTRO' | 'VERIFICACION_TELEGRAM_REGISTRO'
  codigoCorreos: string;
  fechaEnviado: Date;
  fechaExpirar: Date;
  numeroIntento: number;
  estadoPlantillaCorreo: string;
  correoUsuario: string;
  telegramUsuario: string;
}

export interface VinculacionTGDto extends GeneralDto {
  idRegistro: number;
  usuarioTelegram: string;
  chatIdUsuario: string;
}

// Requests (body de entrada)
export interface LoginRequest {
  usuario: string;
  clave: string;
  idDevice: string;
  valAutorize: boolean;
}

export interface VerificarCodigoRequest {
  usuario: string;
  codigo: string;
  proceso: string;
  idDevice: string;
}

export interface RenovarRequest {
  refreshToken: string;
}

export interface EnviarCodigoDto {
  correo: string;
  identificacion: string;
  idDevice: string;
}

export interface EnviarCodigoTelegramDto {
  telegramUsername: string;
  identificacion: string;
  idDevice: string;
}

export interface VerificarCodigoDto {
  correo: string;
  codigo: string;
  identificacion: string;
  idDevice: string;
}

export interface VerificarCodigoTelegramDto {
  telegramUsuario: string;
  codigo: string;
  identificacion: string;
  idDevice: string;
}

export interface ReporteErrorDto {
  traceId: string;
  mensaje: string;
  idDevice: string;
  screenshot?: string; // base64 string
  usuarioTelegram?: string;
}

// Responses
export interface LoginResponse {
  codResponse: number;
  desResponse: string;
  dataUsuario?: UsuarioDto;
  token?: string;
  correoUsuario?: string;
  codigoCorreo?: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface ServiceResponse<T = any> {
  codigo: number;       // 0 = éxito, 1 = error
  mensaje: string;
  data?: T;
  traceId?: string;
}

// ==============================================================================
// ARCHIVOS / DARK TUNNEL (.DARK) TYPES
// ==============================================================================

export interface OperadorMovil {
  id: number;
  nombre: string;
  color?: string;
  icono?: string;
  pais?: string;
  pais_codigo?: string;
  bandera?: string;
  activo: number | boolean;
  orden: number;
  creado_en?: string;
  total_configs?: number;
}

export interface CampoEditable {
  clave: string;
  etiqueta: string;
  ruta: string;
  tipo?: 'text' | 'number' | 'date' | 'password' | 'textarea' | string;
}

export interface TipoConfiguracion {
  id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;
  campos_editables: CampoEditable[] | string;
  activo: number | boolean;
  creado_en?: string;
  total_configs?: number;
}

export interface ConfiguracionWallpaperAsoc {
  wallpaper_id: number;
  horas_duracion: number;
  nombre?: string;
  url_imagen?: string;
  categoria?: string;
  es_premium?: number;
}

export interface ConfiguracionDark {
  id: number;
  nombre: string;
  tipo_id: number;
  tipo_codigo?: string;
  tipo_nombre?: string;
  operador_id?: number | null;
  operador_nombre?: string | null;
  operador_color?: string | null;
  config_json: string;
  notas?: string;
  activo: number | boolean;
  limite_entregas: number;
  total_entregas: number;
  creado_por?: string;
  creado_en?: string;
  actualizado_en?: string;
  wallpapers?: ConfiguracionWallpaperAsoc[];
  campos?: Record<string, any>;
}

export interface HistorialEntregaDark {
  id: number;
  configuracion_id: number;
  configuracion_nombre: string;
  wallpaper_id: number;
  wallpaper_nombre: string;
  operador_nombre?: string;
  horas_duracion: number;
  expira_en: number;
  device_id: string;
  ip_hash: string;
  estado: 'ENTREGADO' | 'ERROR';
  detalles?: string;
  creado_en: string;
}

export interface DarkDeliveryData {
  nombre_archivo: string;
  contenido: string;
  horas_duracion: number;
  expira_en: number;
  expira_en_iso: string;
  operador: string;
  tipo: string;
}

