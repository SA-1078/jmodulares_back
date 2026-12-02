import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
} from 'typeorm';

@Entity('configuracion_tienda')
export class StoreConfig {
  @PrimaryGeneratedColumn()
  id_config: number;

  @Column({ length: 120, default: '' })
  nombre_tienda: string;

  @Column({ length: 250, default: '' })
  slogan: string;

  @Column({ length: 250, default: '' })
  cintillo_superior: string;

  @Column({ length: 25, default: '' })
  whatsapp_numero: string;

  @Column({ length: 150, default: '' })
  email_contacto: string;

  @Column({ length: 250, default: '' })
  direccion_local: string;

  @Column({ length: 150, default: '' })
  horario_atencion: string;

  @Column('decimal', { precision: 5, scale: 2, default: 15 })
  iva_porcentaje: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  envio_gratis_desde: number;

  @Column('jsonb', { nullable: true })
  datos_bancarios: {
    banco?: string;
    tipo_cuenta?: string;
    numero_cuenta?: string;
    titular?: string;
    ruc_cedula?: string;
  } | null;

  @Column('jsonb', { nullable: true })
  redes_sociales: {
    instagram?: string;
    facebook?: string;
    tiktok?: string;
  } | null;

  @Column('jsonb', { nullable: true })
  banners_home: {
    hero_badge?: string;
    hero_titulo?: string;
    hero_subtitulo?: string;
    hero_imagen_url?: string;
    hero_cta_texto?: string;
    hero_cta_url?: string;
  } | null;

  @Column('jsonb', { nullable: true })
  politicas_legales: {
    terminos_condiciones?: string;
    politica_privacidad?: string;
    garantia_devoluciones?: string;
  } | null;

  @UpdateDateColumn()
  ultima_actualizacion: Date;
}
