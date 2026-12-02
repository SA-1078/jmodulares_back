import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('zonas_envio')
export class ShippingZone {
  @PrimaryGeneratedColumn()
  id_zona: number;

  @Column({ length: 100 })
  provincia: string;

  @Column({ length: 100 })
  ciudad: string;

  @Column('decimal', { precision: 10, scale: 2 })
  tarifa_base: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  recargo_por_kg: number;

  @Column({ length: 80, default: '24 a 48 horas' })
  dias_entrega_estimados: string;

  @Column({ default: true })
  activo: boolean;
}
