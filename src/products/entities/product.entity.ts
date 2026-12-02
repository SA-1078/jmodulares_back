import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  DeleteDateColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Category } from '../../categories/category.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductImage } from './product-image.entity';

export interface ProductDimensions {
  alto_cm?: number;
  ancho_cm?: number;
  profundo_cm?: number;
  altura_asiento_min_cm?: number;
  altura_asiento_max_cm?: number;
}

export interface ProductSpecs {
  soporte_lumbar?: boolean;
  reposabrazos?: string;
  reclinacion?: string;
  piston?: string;
  base?: string;
  ruedas?: string;
}

export interface VolumePriceTier {
  min_cantidad: number;
  precio_unitario: number;
}

@Entity('productos')
export class Product {
  @PrimaryGeneratedColumn()
  id_producto: number;

  @Column({ length: 160 })
  nombre: string;

  @Column({ length: 180, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  sku_base: string | null;

  @Column('text')
  descripcion: string;

  @Column('decimal', { precision: 10, scale: 2 })
  precio_base: number;

  @Column('decimal', { precision: 10, scale: 2, nullable: true })
  precio_oferta: number | null;

  @Column({ length: 100, default: 'Malla ergonómica' })
  material: string;

  @Column('int', { nullable: true })
  peso_soportado_kg: number | null;

  @Column('decimal', { precision: 6, scale: 2, nullable: true })
  peso_envio_kg: number | null;

  @Column('jsonb', { nullable: true })
  dimensiones: ProductDimensions | null;

  @Column('jsonb', { nullable: true })
  especificaciones: ProductSpecs | null;

  @Column('jsonb', { nullable: true })
  precios_volumen: VolumePriceTier[] | null;

  @Column({ default: true })
  requiere_armado: boolean;

  @Column('int', { default: 12 })
  garantia_meses: number;

  @Column({ default: false })
  es_destacado: boolean;

  @Column({ type: 'varchar', length: 40, nullable: true })
  etiqueta_promocion: string | null;

  @Column('text', { nullable: true })
  imagen_principal: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  meta_title: string | null;

  @Column({ type: 'varchar', length: 320, nullable: true })
  meta_description: string | null;

  @Column()
  id_categoria: number;

  @ManyToOne(() => Category)
  @JoinColumn({ name: 'id_categoria' })
  categoria: Category;

  @OneToMany(() => ProductVariant, (variant) => variant.producto, {
    cascade: true,
  })
  variantes: ProductVariant[];

  @OneToMany(() => ProductImage, (img) => img.producto, {
    cascade: true,
  })
  imagenes: ProductImage[];

  @CreateDateColumn()
  fecha_creacion: Date;

  @UpdateDateColumn()
  fecha_actualizacion: Date;

  @DeleteDateColumn()
  deletedAt: Date;
}
