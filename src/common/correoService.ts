import { CorreoDto } from '../types/dto';

/**
 * Servicio de notificación directa del sistema.
 * Registra y procesa los correos de verificación o notificación de manera directa.
 */
export async function enviarCorreo(datos: CorreoDto, traceId: string): Promise<boolean> {
  const emisor = datos.correoEmisor?.trim() || 'soporte@avgwallpapers.com';
  const emisorNombre = datos.nombreEmisor || 'Soporte AVG';
  const asunto = datos.asuntoCorreo || 'Notificación';
  const receptor = datos.correoReceptor?.trim() || '';

  console.log(`[${traceId}] [Notificación Directa] De: "${emisorNombre}" <${emisor}> Para: ${receptor} | Asunto: ${asunto}`);
  return true;
}
