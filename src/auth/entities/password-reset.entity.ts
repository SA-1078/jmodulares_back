import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { User } from '../../users/user.entity';

@Entity('codigos_recuperacion')
export class PasswordReset {
  @PrimaryColumn('int')
  id_usuario: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_usuario' })
  usuario: User;

  @Column('text')
  codigo_hash: string;

  @Column('timestamptz')
  expira_en: Date;

  @Column('int', { default: 0 })
  intentos: number;

  @Column('timestamptz')
  enviado_en: Date;

  // Ventana de una hora usada para limitar cuántos códigos se envían
  @Column('timestamptz')
  ventana_inicio: Date;

  @Column('int', { default: 1 })
  envios: number;
}
