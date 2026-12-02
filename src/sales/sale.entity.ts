import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../users/user.entity';
import { SaleDetail } from './sale-detail.entity';

export type OrderStatus =
  | 'PENDIENTE_PAGO'
  | 'POR_COORDINAR_WHATSAPP'
  | 'PAGADO'
  | 'EN_PREPARACION'
  | 'ENVIADO'
  | 'ENTREGADO'
  | 'CANCELADO';

@Entity('ventas')
export class Sale {
  @PrimaryGeneratedColumn()
  id_venta: number;

  @Column({ length: 40, unique: true })
  codigo_orden: string;

  @Column('int', { nullable: true })
  id_usuario: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: User | null;

  @Column({ length: 140 })
  cliente_nombre: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cliente_tipo_id: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  cliente_identificacion: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  cliente_razon_social: string | null;

  @Column({ length: 150 })
  cliente_email: string;

  @Column({ length: 30 })
  cliente_telefono: string;

  @Column({ type: 'varchar', length: 25, default: 'RETIRO_LOCAL' })
  tipo_entrega: 'RETIRO_LOCAL' | 'DOMICILIO';

  @Column({ type: 'varchar', length: 100, nullable: true })
  provincia: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ciudad: string | null;

  @Column('text', { nullable: true })
  direccion_entrega: string | null;

  @Column('text', { nullable: true })
  referencia_direccion: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  fecha_entrega_preferida: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  horario_entrega: string | null;

  @Column('text', { nullable: true })
  notas_pedido: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo_cupon: string | null;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  subtotal: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  descuento: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  costo_envio: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  impuesto_iva: number;

  @Column('decimal', { precision: 10, scale: 2 })
  total: number;

  @Column({ length: 50 })
  metodo_pago: string;

  @Column({ length: 35, default: 'PENDIENTE_PAGO' })
  estado: string;

  @Column({ default: false })
  stock_descontado: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  payphone_transaction_id: string | null;

  @Column('text', { nullable: true })
  payphone_payment_url: string | null;

  @CreateDateColumn()
  fecha_venta: Date;

  @UpdateDateColumn()
  fecha_actualizacion: Date;

  @OneToMany(() => SaleDetail, (detail) => detail.venta, { cascade: true })
  detalles: SaleDetail[];
}
