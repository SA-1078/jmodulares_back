import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Product } from './product.entity';

@Entity('imagenes_producto')
export class ProductImage {
  @PrimaryGeneratedColumn()
  id_imagen: number;

  @Column()
  id_producto: number;

  @ManyToOne(() => Product, (product) => product.imagenes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'id_producto' })
  producto: Product;

  @Column('text')
  url: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  alt_text: string | null;

  @Column('int', { default: 0 })
  orden: number;

  @Column({ default: false })
  es_principal: boolean;
}
