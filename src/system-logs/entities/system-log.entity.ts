import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('logs_sistema')
export class SystemLog {
  @PrimaryGeneratedColumn()
  id_log: number;

  @Column('int', { nullable: true })
  usuario_id: number | null;

  @Column({ length: 100 })
  accion: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  ip: string | null;

  @Column('jsonb', { nullable: true })
  detalles: Record<string, any> | null;

  @CreateDateColumn()
  fecha: Date;
}
