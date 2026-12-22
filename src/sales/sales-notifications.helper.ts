import { runInBackground } from '../common/utils/background.util';
import { escapeHtml } from '../common/utils/html.util';
import { MailService } from '../mail/mail.service';
import { SystemLogsService } from '../system-logs/system-logs.service';
import { Sale } from './sale.entity';

/** Registro y aviso de un pedido nuevo; un fallo aquí no afecta al pedido. */
export function notifyOrderCreated(
  deps: {
    systemLogsService: SystemLogsService;
    mailService: MailService;
    adminEmail: string;
  },
  sale: Sale,
): void {
  runInBackground(
    'Registro de pedido creado',
    deps.systemLogsService.create({
      usuario_id: sale.id_usuario,
      accion: 'ORDER_CREATED',
      detalles: {
        codigo_orden: sale.codigo_orden,
        total: sale.total,
        metodo_pago: sale.metodo_pago,
      },
    }),
  );

  runInBackground(
    'Correo de nuevo pedido',
    deps.mailService.sendMail({
      to: process.env.MAIL_USER || deps.adminEmail,
      subject: `Nuevo Pedido ${sale.codigo_orden} - JModulares`,
      message: `<h2>Nuevo Pedido ${sale.codigo_orden}</h2><p>Cliente: ${escapeHtml(sale.cliente_nombre)} (${escapeHtml(sale.cliente_telefono)})</p><p>Método: ${escapeHtml(sale.metodo_pago)} | Total: $${sale.total.toFixed(2)}</p>`,
    }),
  );
}
