import PDFDocument from 'pdfkit';
import { STORE_TIME_ZONE } from '../common/utils/date.util';
import { Sale } from '../sales/sale.entity';
import { StoreConfig } from '../store-config/entities/store-config.entity';

function drawTableHeader(doc: PDFKit.PDFDocument, top: number): number {
  doc.rect(50, top, 500, 24).fillAndStroke('#2C1A14', '#2C1A14');
  doc.fillColor('#FAF5EC').fontSize(9);
  doc.text('Silla / Variante', 60, top + 7, { width: 230 });
  doc.text('Cant.', 295, top + 7, { width: 45, align: 'center' });
  doc.text('P. Unit.', 345, top + 7, { width: 95, align: 'right' });
  doc.text('Subtotal', 445, top + 7, { width: 95, align: 'right' });
  return top + 32;
}

export function buildOrderReceiptPdf(
  sale: Sale,
  config: StoreConfig,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    // Espacio reservado al pie de cada página
    const bottom = doc.page.height - 100;

    doc
      .fontSize(26)
      .fillColor('#2C1A14')
      .text(config.nombre_tienda || 'JModulares', { align: 'center' });
    doc
      .fontSize(10)
      .fillColor('#6D5C54')
      .text(
        config.slogan || 'Tienda online especializada en sillas ergonómicas',
        { align: 'center' },
      );
    doc.moveDown();

    doc
      .fontSize(18)
      .fillColor('#000000')
      .text('COMPROBANTE DE PEDIDO', { align: 'center' });
    doc.moveDown(0.5);

    doc.fontSize(10).fillColor('#374151');
    doc.text(`N° de Orden: ${sale.codigo_orden}`, { align: 'right' });
    doc.text(
      `Fecha: ${new Date(sale.fecha_venta).toLocaleDateString('es-EC', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: STORE_TIME_ZONE,
      })}`,
      { align: 'right' },
    );
    doc.text(`Estado: ${sale.estado}`, { align: 'right' });
    doc.moveDown();

    doc.fontSize(11).fillColor('#2C1A14').text(config.nombre_tienda);
    doc.fontSize(9).fillColor('#6D5C54');
    doc.text(`Email: ${config.email_contacto}`);
    if (config.whatsapp_numero) {
      doc.text(`WhatsApp: +${config.whatsapp_numero.replace(/\D/g, '')}`);
    }
    doc.text(`Dirección: ${config.direccion_local}`);
    doc.moveDown();

    doc.fontSize(11).fillColor('#2C1A14').text('Datos del Cliente y Entrega:');
    doc.fontSize(9).fillColor('#374151');
    doc.text(`Nombre: ${sale.cliente_nombre}`);
    if (sale.cliente_razon_social) {
      doc.text(`Razón Social: ${sale.cliente_razon_social}`);
    }
    if (sale.cliente_identificacion) {
      doc.text(
        `${sale.cliente_tipo_id || 'ID'}: ${sale.cliente_identificacion}`,
      );
    }
    doc.text(`Email: ${sale.cliente_email} | Tel: ${sale.cliente_telefono}`);
    doc.text(
      `Entrega: ${
        sale.tipo_entrega === 'RETIRO_LOCAL'
          ? 'Retiro en tienda'
          : `Domicilio (${sale.ciudad || ''}, ${sale.provincia || ''}) - ${sale.direccion_entrega || ''}`
      }`,
    );
    doc.text(`Método de Pago: ${sale.metodo_pago}`);
    doc.moveDown();

    if (doc.y + 60 > bottom) doc.addPage();
    let y = drawTableHeader(doc, doc.y);
    (sale.detalles || []).forEach((detalle, idx) => {
      const label = detalle.color_seleccionado
        ? `${detalle.nombre_producto} (${detalle.color_seleccionado})`
        : detalle.nombre_producto;
      doc.fontSize(9);
      const rowHeight = Math.max(
        24,
        doc.heightOfString(label, { width: 230 }) + 10,
      );
      if (y + rowHeight > bottom) {
        doc.addPage();
        y = drawTableHeader(doc, 50);
      }
      if (idx % 2 === 0) {
        doc
          .rect(50, y - 4, 500, rowHeight - 2)
          .fillAndStroke('#FAF5EC', '#FAF5EC');
      }

      doc.fillColor('#231712').fontSize(9);
      doc.text(label, 60, y, { width: 230 });
      doc.text(String(detalle.cantidad), 295, y, {
        width: 45,
        align: 'center',
      });
      doc.text(`$${Number(detalle.precio_unitario).toFixed(2)}`, 345, y, {
        width: 95,
        align: 'right',
      });
      doc.text(`$${Number(detalle.subtotal).toFixed(2)}`, 445, y, {
        width: 95,
        align: 'right',
      });
      y += rowHeight;
    });

    y += 10;
    const totalsHeight = 110;
    if (y + totalsHeight > bottom) {
      doc.addPage();
      y = 50;
    }
    const ivaPct = Number(config.iva_porcentaje ?? 15);
    doc.fontSize(10).fillColor('#231712');
    doc.text('Subtotal:', 350, y, { width: 100, align: 'right' });
    doc.text(`$${Number(sale.subtotal).toFixed(2)}`, 450, y, {
      width: 90,
      align: 'right',
    });

    if (Number(sale.descuento) > 0) {
      y += 18;
      doc.text('Descuento:', 350, y, { width: 100, align: 'right' });
      doc.text(`-$${Number(sale.descuento).toFixed(2)}`, 450, y, {
        width: 90,
        align: 'right',
      });
    }

    y += 18;
    doc.text(`IVA (${ivaPct}%):`, 350, y, { width: 100, align: 'right' });
    doc.text(`$${Number(sale.impuesto_iva).toFixed(2)}`, 450, y, {
      width: 90,
      align: 'right',
    });

    y += 18;
    doc.text('Envío:', 350, y, { width: 100, align: 'right' });
    doc.text(`$${Number(sale.costo_envio).toFixed(2)}`, 450, y, {
      width: 90,
      align: 'right',
    });

    y += 22;
    doc.fontSize(12).fillColor('#D96B43');
    doc.text('TOTAL:', 350, y, { width: 100, align: 'right' });
    doc.text(`$${Number(sale.total).toFixed(2)}`, 450, y, {
      width: 90,
      align: 'right',
    });

    doc
      .fontSize(8)
      .fillColor('#6D5C54')
      .text(
        'Comprobante de pedido generado por JModulares. Para factura electrónica SRI autorizada, el negocio utilizará los datos de Cédula/RUC registrados en esta orden.',
        50,
        doc.page.height - 90,
        { align: 'center', width: 500 },
      );

    doc.end();
  });
}
