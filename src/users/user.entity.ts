import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('usuarios')
export class User {
  @PrimaryGeneratedColumn()
  id_usuario: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 120, unique: true })
  email: string;

  @Column({ length: 20 })
  telefono: string;

  // Excluido de todas las consultas; se pide explícitamente solo para autenticar
  @Column('text', { select: false })
  password_hash: string;

  @Column({ length: 20 }) // 'admin', 'empleado', 'cliente'
  rol: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  tipo_identificacion?: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  identificacion?: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  razon_social?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  provincia?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ciudad?: string | null;

  @Column({ type: 'text', nullable: true })
  direccion_entrega?: string | null;

  @Column({ type: 'int', default: 0 })
  token_version: number;

  @CreateDateColumn()
  fecha_registro: Date;
}
