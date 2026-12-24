import { withPaymentDeadline } from '../sales-expiration.helper';
import { Sale } from '../sale.entity';

describe('withPaymentDeadline', () => {
  const HOUR = 60 * 60 * 1000;
  const updated = new Date('2026-01-10T12:00:00Z');
  const sale = (over: Partial<Sale> = {}) =>
    ({
      estado: 'PENDIENTE_PAGO',
      metodo_pago: 'TRANSFERENCIA',
      stock_descontado: true,
      fecha_actualizacion: updated,
      ...over,
    }) as Sale;
  const hoursLeft = (over?: Partial<Sale>) => {
    const { vence_en } = withPaymentDeadline(sale(over));
    return vence_en && (vence_en.getTime() - updated.getTime()) / HOUR;
  };

  afterEach(() => {
    delete process.env.PENDING_MANUAL_ORDER_TTL_HOURS;
  });

  it('da 72 h a transferencias y 48 h a pagos en línea', () => {
    expect(hoursLeft()).toBe(72);
    expect(hoursLeft({ metodo_pago: 'PAYPHONE' })).toBe(48);
  });

  it('no vence si está pagado, no retiene stock o el plazo es 0', () => {
    expect(hoursLeft({ estado: 'PAGADO' })).toBeNull();
    expect(hoursLeft({ stock_descontado: false })).toBeNull();
    process.env.PENDING_MANUAL_ORDER_TTL_HOURS = '0';
    expect(hoursLeft()).toBeNull();
  });
});
