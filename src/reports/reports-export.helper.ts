import { toEcuadorIso } from '../common/utils/date.util';
import { Sale } from '../sales/sale.entity';

function escapeCsvCell(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Excel ejecuta como fórmula lo que empieza así; se exceptúan números y teléfonos
  if (/^[=+\-@\t\r]/.test(str) && !/^[+-]?[\d .]+$/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSalesCsv(sales: Sale[]): string {
  const headers = [
    'Codigo Orden',
    'Fecha',
    'Estado',
    'Cliente',
    'Email',
    'Telefono',
    'Tipo ID',
    'Identificacion',
    'Razon Social',
    'Tipo Entrega',
    'Provincia',
    'Ciudad',
    'Metodo Pago',
    'Cupon',
    'Subtotal',
    'Descuento',
    'Envio',
    'IVA',
    'Total',
    'Productos',
  ];

  const rows = sales.map((s) => {
    const fecha = s.fecha_venta
      ? toEcuadorIso(s.fecha_venta).slice(0, 19).replace('T', ' ')
      : '';
    const productos = (s.detalles || [])
      .map(
        (d) =>
          `${d.cantidad}x ${d.nombre_producto}${d.color_seleccionado ? ` (${d.color_seleccionado})` : ''}`,
      )
      .join(' | ');

    return [
      s.codigo_orden,
      fecha,
      s.estado,
      s.cliente_nombre,
      s.cliente_email,
      s.cliente_telefono,
      s.cliente_tipo_id || '',
      s.cliente_identificacion || '',
      s.cliente_razon_social || '',
      s.tipo_entrega,
      s.provincia || '',
      s.ciudad || '',
      s.metodo_pago,
      s.codigo_cupon || '',
      Number(s.subtotal || 0).toFixed(2),
      Number(s.descuento || 0).toFixed(2),
      Number(s.costo_envio || 0).toFixed(2),
      Number(s.impuesto_iva || 0).toFixed(2),
      Number(s.total || 0).toFixed(2),
      productos,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // BOM UTF-8 (\uFEFF) para correcta lectura de tildes en Excel y LibreOffice
  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
}
