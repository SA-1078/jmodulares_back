import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('cupones')
export class Coupon {
  @PrimaryGeneratedColumn()
  id_cupon: number;

  @Column({ length: 50, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 20 })
  tipo: 'PORCENTAJE' | 'MONTO_FIJO';

  @Column('decimal', { precision: 10, scale: 2 })
  valor: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  compra_minima: number;

  @Column('int', { nullable: true })
  usos_maximos: number | null;

  @Column('int', { default: 0 })
  usos_actuales: number;

  @Column('timestamp', { nullable: true })
  fecha_expiracion: Date | null;

  @Column({ default: true })
  activo: boolean;
}
