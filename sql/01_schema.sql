-- ============================================================================
-- JModulares - Esquema completo PostgreSQL (01_schema.sql)
-- Ejecutar en una base de datos PostgreSQL limpia:
--   psql -U postgres -d db_jmodulares -f sql/01_schema.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  telefono VARCHAR(20) NOT NULL,
  password_hash TEXT NOT NULL,
  rol VARCHAR(20) NOT NULL DEFAULT 'cliente',
  tipo_identificacion VARCHAR(20) NULL,
  identificacion VARCHAR(30) NULL,
  razon_social VARCHAR(160) NULL,
  provincia VARCHAR(100) NULL,
  ciudad VARCHAR(100) NULL,
  direccion_entrega TEXT NULL,
  token_version INT NOT NULL DEFAULT 0,
  fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categorias (
  id_categoria SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  descripcion TEXT NULL,
  imagen_url TEXT NULL,
  color_fondo VARCHAR(20) NOT NULL DEFAULT '#E86F42',
  color_texto VARCHAR(20) NOT NULL DEFAULT '#2C1A14',
  orden INT NOT NULL DEFAULT 0,
  deleted_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS productos (
  id_producto SERIAL PRIMARY KEY,
  nombre VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  sku_base VARCHAR(60) NULL,
  descripcion TEXT NOT NULL,
  precio_base NUMERIC(10, 2) NOT NULL,
  precio_oferta NUMERIC(10, 2) NULL,
  material VARCHAR(100) NOT NULL DEFAULT 'Malla ergonómica',
  peso_soportado_kg INT NULL,
  peso_envio_kg NUMERIC(6, 2) NULL,
  dimensiones JSONB NULL,
  especificaciones JSONB NULL,
  precios_volumen JSONB NULL,
  requiere_armado BOOLEAN NOT NULL DEFAULT TRUE,
  garantia_meses INT NOT NULL DEFAULT 12,
  es_destacado BOOLEAN NOT NULL DEFAULT FALSE,
  etiqueta_promocion VARCHAR(40) NULL,
  imagen_principal TEXT NULL,
  meta_title VARCHAR(160) NULL,
  meta_description VARCHAR(320) NULL,
  id_categoria INT NOT NULL REFERENCES categorias(id_categoria),
  fecha_creacion TIMESTAMP NOT NULL DEFAULT NOW(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW(),
  "deletedAt" TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS variantes_producto (
  id_variante SERIAL PRIMARY KEY,
  id_producto INT NOT NULL REFERENCES productos(id_producto) ON DELETE CASCADE,
  sku VARCHAR(80) NOT NULL UNIQUE,
  color_nombre VARCHAR(60) NOT NULL,
  color_hex VARCHAR(20) NOT NULL DEFAULT '#1F2937',
  acabado VARCHAR(100) NULL,
  precio_variante NUMERIC(10, 2) NULL,
  stock_actual INT NOT NULL DEFAULT 0,
  stock_minimo_alerta INT NOT NULL DEFAULT 3,
  ubicacion_bodega VARCHAR(100) NOT NULL DEFAULT 'Bodega Principal',
  imagen_url TEXT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  ultima_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS imagenes_producto (
  id_imagen SERIAL PRIMARY KEY,
  id_producto INT NOT NULL REFERENCES productos(id_producto) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text VARCHAR(180) NULL,
  orden INT NOT NULL DEFAULT 0,
  es_principal BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS configuracion_tienda (
  id_config SERIAL PRIMARY KEY,
  nombre_tienda VARCHAR(120) NOT NULL DEFAULT '',
  slogan VARCHAR(250) NOT NULL DEFAULT '',
  cintillo_superior VARCHAR(250) NOT NULL DEFAULT '',
  whatsapp_numero VARCHAR(25) NOT NULL DEFAULT '',
  email_contacto VARCHAR(150) NOT NULL DEFAULT '',
  direccion_local VARCHAR(250) NOT NULL DEFAULT '',
  horario_atencion VARCHAR(150) NOT NULL DEFAULT '',
  iva_porcentaje NUMERIC(5, 2) NOT NULL DEFAULT 15,
  envio_gratis_desde NUMERIC(10, 2) NOT NULL DEFAULT 0,
  datos_bancarios JSONB NULL,
  redes_sociales JSONB NULL,
  banners_home JSONB NULL,
  politicas_legales JSONB NULL,
  ultima_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zonas_envio (
  id_zona SERIAL PRIMARY KEY,
  provincia VARCHAR(100) NOT NULL,
  ciudad VARCHAR(100) NOT NULL,
  tarifa_base NUMERIC(10, 2) NOT NULL,
  recargo_por_kg NUMERIC(10, 2) NOT NULL DEFAULT 0,
  dias_entrega_estimados VARCHAR(80) NOT NULL DEFAULT '24 a 48 horas',
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS cupones (
  id_cupon SERIAL PRIMARY KEY,
  codigo VARCHAR(50) NOT NULL UNIQUE,
  tipo VARCHAR(20) NOT NULL,
  valor NUMERIC(10, 2) NOT NULL,
  compra_minima NUMERIC(10, 2) NOT NULL DEFAULT 0,
  usos_maximos INT NULL,
  usos_actuales INT NOT NULL DEFAULT 0,
  fecha_expiracion TIMESTAMP NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ventas (
  id_venta SERIAL PRIMARY KEY,
  codigo_orden VARCHAR(40) NOT NULL UNIQUE,
  id_usuario INT NULL REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
  cliente_nombre VARCHAR(140) NOT NULL,
  cliente_tipo_id VARCHAR(20) NULL,
  cliente_identificacion VARCHAR(30) NULL,
  cliente_razon_social VARCHAR(160) NULL,
  cliente_email VARCHAR(150) NOT NULL,
  cliente_telefono VARCHAR(30) NOT NULL,
  tipo_entrega VARCHAR(25) NOT NULL DEFAULT 'RETIRO_LOCAL',
  provincia VARCHAR(100) NULL,
  ciudad VARCHAR(100) NULL,
  direccion_entrega TEXT NULL,
  referencia_direccion TEXT NULL,
  fecha_entrega_preferida VARCHAR(40) NULL,
  horario_entrega VARCHAR(60) NULL,
  notas_pedido TEXT NULL,
  codigo_cupon VARCHAR(50) NULL,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  descuento NUMERIC(10, 2) NOT NULL DEFAULT 0,
  costo_envio NUMERIC(10, 2) NOT NULL DEFAULT 0,
  impuesto_iva NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total NUMERIC(10, 2) NOT NULL,
  metodo_pago VARCHAR(50) NOT NULL,
  estado VARCHAR(35) NOT NULL DEFAULT 'PENDIENTE_PAGO',
  stock_descontado BOOLEAN NOT NULL DEFAULT FALSE,
  payphone_transaction_id VARCHAR(120) NULL,
  payphone_payment_url TEXT NULL,
  fecha_venta TIMESTAMP NOT NULL DEFAULT NOW(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS detalle_venta (
  id_detalle SERIAL PRIMARY KEY,
  id_venta INT NOT NULL REFERENCES ventas(id_venta) ON DELETE CASCADE,
  id_producto INT NULL REFERENCES productos(id_producto) ON DELETE SET NULL,
  id_variante INT NULL REFERENCES variantes_producto(id_variante) ON DELETE SET NULL,
  nombre_producto VARCHAR(180) NOT NULL,
  sku_variante VARCHAR(80) NULL,
  color_seleccionado VARCHAR(60) NULL,
  cantidad INT NOT NULL,
  precio_unitario NUMERIC(10, 2) NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS resenas_producto (
  id_resena SERIAL PRIMARY KEY,
  usuario_id INT NULL REFERENCES usuarios(id_usuario) ON DELETE SET NULL,
  autor_nombre VARCHAR(100) NULL,
  id_producto INT NOT NULL REFERENCES productos(id_producto) ON DELETE CASCADE,
  calificacion INT NOT NULL,
  comentario TEXT NOT NULL,
  moderado BOOLEAN NOT NULL DEFAULT TRUE,
  fecha TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS carritos (
  id_carrito SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historial_vistas (
  id_historial SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE,
  visto JSONB NOT NULL DEFAULT '[]'::jsonb,
  busquedas JSONB NOT NULL DEFAULT '[]'::jsonb,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logs_sistema (
  id_log SERIAL PRIMARY KEY,
  usuario_id INT NULL,
  accion VARCHAR(100) NOT NULL,
  ip VARCHAR(60) NULL,
  detalles JSONB NULL,
  fecha TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads_crm (
  id_lead SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  mensaje TEXT NOT NULL,
  estado VARCHAR(30) NOT NULL DEFAULT 'NUEVO',
  fecha TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS preguntas_frecuentes (
  id_faq SERIAL PRIMARY KEY,
  pregunta VARCHAR(500) NOT NULL,
  respuesta TEXT NOT NULL,
  categoria VARCHAR(100) NULL,
  orden INT NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT NOW(),
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS codigos_recuperacion (
  id_usuario INT PRIMARY KEY REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  codigo_hash TEXT NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  intentos INT NOT NULL DEFAULT 0,
  enviado_en TIMESTAMPTZ NOT NULL,
  ventana_inicio TIMESTAMPTZ NOT NULL,
  envios INT NOT NULL DEFAULT 1
);
