import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from 'typeorm';

export interface StoredCartItem {
  id_producto: number;
  id_variante: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

@Entity('carritos')
export class Cart {
  @PrimaryGeneratedColumn()
  id_carrito: number;

  @Column('int', { unique: true })
  usuario_id: number;

  @Column('jsonb', { default: () => "'[]'" })
  items: StoredCartItem[];

  @UpdateDateColumn()
  fecha_actualizacion: Date;
}
