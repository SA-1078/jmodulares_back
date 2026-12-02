import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  DeleteDateColumn,
} from 'typeorm';

@Entity('categorias')
export class Category {
  @PrimaryGeneratedColumn()
  id_categoria: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 120, unique: true })
  slug: string;

  @Column('text', { nullable: true })
  descripcion: string | null;

  @Column('text', { nullable: true })
  imagen_url: string | null;

  @Column({ length: 20, default: '#E86F42' })
  color_fondo: string;

  @Column({ length: 20, default: '#2C1A14' })
  color_texto: string;

  @Column('int', { default: 0 })
  orden: number;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date;
}
