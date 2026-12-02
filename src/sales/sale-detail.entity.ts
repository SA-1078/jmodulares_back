import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Sale } from './sale.entity';
import { Product } from '../products/entities/product.entity';
import { ProductVariant } from '../products/entities/product-variant.entity';

@Entity('detalle_venta')
export class SaleDetail {
  @PrimaryGeneratedColumn()
  id_detalle: number;

  @Column()
  id_venta: number;

  @ManyToOne(() => Sale, (sale) => sale.detalles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_venta' })
  venta: Sale;

  @Column('int', { nullable: true })
  id_producto: number | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_producto' })
  producto: Product | null;

  @Column('int', { nullable: true })
  id_variante: number | null;

  @ManyToOne(() => ProductVariant, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_variante' })
  variante: ProductVariant | null;

  @Column({ length: 180 })
  nombre_producto: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  sku_variante: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  color_seleccionado: string | null;

  @Column('int')
  cantidad: number;

  @Column('decimal', { precision: 10, scale: 2 })
  precio_unitario: number;

  @Column('decimal', { precision: 10, scale: 2 })
  subtotal: number;
}
