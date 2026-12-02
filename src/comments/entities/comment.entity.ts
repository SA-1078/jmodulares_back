import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { User } from '../../users/user.entity';
import { Product } from '../../products/entities/product.entity';

@Entity('resenas_producto')
export class Comment {
  @PrimaryGeneratedColumn()
  id_resena: number;

  @Column('int', { nullable: true })
  usuario_id: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'usuario_id' })
  usuario: User | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  autor_nombre: string | null;

  @Column()
  id_producto: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_producto' })
  producto: Product;

  @Column('int')
  calificacion: number;

  @Column('text')
  comentario: string;

  @Column({ default: true })
  moderado: boolean;

  @CreateDateColumn()
  fecha: Date;
}
