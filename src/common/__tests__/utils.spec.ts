import { isExpired, parseExpirationDate } from '../utils/date.util';
import {
  getPrimaryFrontendUrl,
  isFrontendUrlReady,
} from '../utils/frontend-url.util';
import { escapeHtml } from '../utils/html.util';
import { generateOrderCode } from '../../sales/sales-pricing.helper';
import { isImageOfType } from '../../uploads/image-storage.service';

describe('Utilidades comunes', () => {
  it('un vencimiento sin hora vale hasta el fin del día en Ecuador', () => {
    const date = parseExpirationDate('2026-12-31');
    expect(isExpired(date, new Date('2026-12-31T23:59:59-05:00'))).toBe(false);
    expect(isExpired(date, new Date('2027-01-01T00:00:00-05:00'))).toBe(true);
  });

  it('un vencimiento con hora se interpreta en hora de Ecuador', () => {
    for (const hour of ['18:30', '19:00']) {
      const date = parseExpirationDate(`2026-12-31T${hour}:00`);
      const limit = new Date(`2026-12-31T${hour}:00-05:00`);
      expect(isExpired(date, limit)).toBe(true);
      expect(isExpired(date, new Date(limit.getTime() - 1000))).toBe(false);
    }
    expect(parseExpirationDate('2026-12-31T18:00:00Z').toISOString()).toBe(
      '2026-12-31T18:00:00.000Z',
    );
  });

  it('ignora las URL locales si hay una pública', () => {
    const { FRONTEND_URL, VERCEL } = process.env;
    process.env.VERCEL = '1';
    process.env.FRONTEND_URL = 'http://localhost:5173, https://a.com';
    expect(getPrimaryFrontendUrl()).toBe('https://a.com');
    expect(isFrontendUrlReady()).toBe(true);
    process.env.FRONTEND_URL = 'http://localhost:5173';
    expect(isFrontendUrlReady()).toBe(false);
    process.env.FRONTEND_URL = FRONTEND_URL ?? '';
    process.env.VERCEL = VERCEL ?? '';
  });

  it('usa la primera URL de FRONTEND_URL', () => {
    const previous = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'https://a.com/, https://b.com';
    expect(getPrimaryFrontendUrl()).toBe('https://a.com');
    process.env.FRONTEND_URL = previous ?? '';
  });

  it('escapa HTML', () => {
    expect(escapeHtml(`<a b="c">'&`)).toBe(
      '&lt;a b=&quot;c&quot;&gt;&#39;&amp;',
    );
  });

  it('genera códigos de orden de 14 caracteres sin repetir', () => {
    const codes = Array.from({ length: 500 }, generateOrderCode);
    expect(codes[0]).toMatch(/^JM-\d{4}-[2-9A-Z]{6}$/);
    expect(new Set(codes).size).toBe(500);
  });

  it('reconoce imágenes por su contenido', () => {
    const png = Buffer.from('89504e470d0a1a0a00', 'hex');
    expect(isImageOfType(png, 'image/png')).toBe(true);
    expect(isImageOfType(png, 'image/jpeg')).toBe(false);
    expect(isImageOfType(Buffer.from('<html>'), 'image/png')).toBe(false);
  });
});
