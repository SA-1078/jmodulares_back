import { BadRequestException } from '@nestjs/common';
import { ShippingService } from '../shipping.service';

describe('ShippingService', () => {
  const zones = [
    { id_zona: 1, provincia: 'Pichincha', ciudad: 'Quito', tarifa_base: 8 },
    { id_zona: 2, provincia: 'Manabí', ciudad: 'Manta', tarifa_base: 16 },
    {
      id_zona: 3,
      provincia: 'Otras Provincias',
      ciudad: 'Resto del Ecuador',
      tarifa_base: 18,
    },
  ];
  const service = new ShippingService(
    { find: () => Promise.resolve(zones) } as any,
    { getConfig: () => Promise.resolve({ envio_gratis_desde: 0 }) } as any,
  );
  const cost = async (dto: { id_zona?: number; ciudad?: string }) =>
    (
      await service.calculate({
        tipo_entrega: 'DOMICILIO',
        subtotal: 100,
        ...dto,
      })
    ).costo_envio;

  it('cobra según la ciudad, sin distinguir mayúsculas ni tildes', async () => {
    expect(await cost({ ciudad: ' QUITO ' })).toBe(8);
    expect(await cost({ id_zona: 2, ciudad: 'manta' })).toBe(16);
  });

  it('usa "Resto del Ecuador" para ciudades sin zona propia', async () => {
    expect(await cost({ ciudad: 'Galápagos' })).toBe(18);
    expect(await cost({ id_zona: 3, ciudad: 'Loja' })).toBe(18);
    expect(await cost({ ciudad: '%' })).toBe(18);
    expect(await cost({})).toBe(18);
  });

  it('acepta solo la zona cuando no se indica ciudad', async () => {
    expect(await cost({ id_zona: 2 })).toBe(16);
  });

  it('rechaza una zona que no corresponde a la ciudad', async () => {
    await expect(cost({ id_zona: 1, ciudad: 'Loja' })).rejects.toThrow(
      BadRequestException,
    );
  });
});
