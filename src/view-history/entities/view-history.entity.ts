import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from 'typeorm';

export interface ViewedProductEntry {
  id_producto: number;
  fecha: string;
}

export interface SearchTermEntry {
  termino: string;
  fecha: string;
}

@Entity('historial_vistas')
export class ViewHistory {
  @PrimaryGeneratedColumn()
  id_historial: number;

  @Column('int', { unique: true })
  usuario_id: number;

  @Column('jsonb', { default: () => "'[]'" })
  visto: ViewedProductEntry[];

  @Column('jsonb', { default: () => "'[]'" })
  busquedas: SearchTermEntry[];

  @UpdateDateColumn()
  fecha_actualizacion: Date;
}
