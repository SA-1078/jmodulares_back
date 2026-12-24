import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Product } from './product.entity';

@Entity('variantes_producto')
export class ProductVariant {
  @PrimaryGeneratedColumn()
  id_variante: number;

  @Column()
  id_producto: number;

  @ManyToOne(() => Product, (product) => product.variantes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'id_producto' })
  producto: Product;

  @Column({ length: 80, unique: true })
  sku: string;

  @Column({ length: 60 })
  color_nombre: string;

  @Column({ length: 20, default: '#1F2937' })
  color_hex: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  acabado: string | null;

  @Column('decimal', { precision: 10, scale: 2, nullable: true })
  precio_variante: number | null;

  @Column('int', { default: 0 })
  stock_actual: number;

  @Column('int', { default: 3 })
  stock_minimo_alerta: number;

  /** Dato interno: solo lo pide el inventario, la API pública no lo expone. */
  @Column({ length: 100, default: 'Bodega Principal', select: false })
  ubicacion_bodega: string;

  @Column('text', { nullable: true })
  imagen_url: string | null;

  @Column({ default: true })
  activo: boolean;

  @UpdateDateColumn()
  ultima_actualizacion: Date;
}
