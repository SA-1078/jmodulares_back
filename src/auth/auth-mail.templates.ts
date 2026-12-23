import { STORE_TIME_ZONE } from '../common/utils/date.util';
import { escapeHtml } from '../common/utils/html.util';

export function buildAdminLoginAlertHtml(params: {
  nombre: string;
  email: string;
  ip: string;
  browser: string;
}): string {
  return `
    <div style="font-family: Arial, sans-serif;">
      <h2 style="color: #2C1A14;">Nuevo Ingreso Administrativo - JModulares</h2>
      <p>Se ha registrado un inicio de sesión con rol de <strong>ADMINISTRADOR</strong>.</p>
      <ul>
        <li><strong>Usuario:</strong> ${escapeHtml(params.nombre)} (${escapeHtml(params.email)})</li>
        <li><strong>Fecha:</strong> ${new Date().toLocaleString('es-EC', { timeZone: STORE_TIME_ZONE })}</li>
        <li><strong>IP:</strong> ${escapeHtml(params.ip)}</li>
        <li><strong>Navegador:</strong> ${escapeHtml(params.browser)}</li>
      </ul>
      <p style="color: #666; font-size: 12px;">Si no fuiste tú, revisa los logs del sistema inmediatamente.</p>
    </div>
  `;
}

export function buildPasswordResetHtml(nombre: string, code: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #2C1A14; padding: 28px; text-align: center; border-radius: 12px 12px 0 0;">
        <h1 style="color: #FAF5EC; margin: 0; font-size: 24px;">Recuperación de Contraseña</h1>
      </div>
      <div style="background: #FAF5EC; padding: 32px; border-radius: 0 0 12px 12px;">
        <p style="font-size: 16px; color: #231712;">Hola <strong>${escapeHtml(nombre)}</strong>,</p>
        <p style="font-size: 15px; color: #231712;">Usa el siguiente código para restablecer tu contraseña:</p>
        <div style="background: #FFFFFF; border: 2px dashed #D96B43; padding: 20px; text-align: center; border-radius: 10px; margin: 24px 0;">
          <p style="font-size: 13px; color: #6D5C54; margin: 0 0 8px 0;">Tu código de verificación:</p>
          <p style="font-size: 38px; font-weight: bold; color: #2C1A14; margin: 0; letter-spacing: 8px;">${code}</p>
        </div>
        <p style="font-size: 14px; color: #6D5C54;">Este código expirará en <strong>15 minutos</strong>.</p>
        <div style="margin-top: 28px; padding-top: 16px; border-top: 1px solid #E5D9CC; text-align: center;">
          <p style="font-size: 12px; color: #6D5C54; margin: 0;">JModulares - Tienda Online de Sillas</p>
        </div>
      </div>
    </div>
  `;
}
