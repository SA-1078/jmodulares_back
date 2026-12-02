-- ============================================================================
-- JModulares - Migración SQL de datos iniciales de catálogo (02_initial_data.sql)
-- Idempotente: puede ejecutarse sobre PostgreSQL sin duplicar registros.
--   psql -U postgres -d db_jmodulares -f sql/02_initial_data.sql
-- ============================================================================

BEGIN;

-- 1. Configuración inicial de tienda (solo inserta si la tabla está vacía)
INSERT INTO configuracion_tienda (
  nombre_tienda, slogan, cintillo_superior, whatsapp_numero, email_contacto,
  direccion_local, horario_atencion, iva_porcentaje, envio_gratis_desde,
  datos_bancarios, redes_sociales, banners_home
)
SELECT
  'JModulares',
  'Sillas ergonómicas, ejecutivas y de diseño para tu espacio',
  'Envío gratis en pedidos desde $150 · Descuentos especiales para empresas',
  '593999999999',
  'ventas@jmodulares.com',
  'Quito, Ecuador',
  'Lunes a Sábado de 09:00 a 18:30',
  15.00,
  150.00,
  '{"banco":"Banco Pichincha","tipo_cuenta":"Cuenta Corriente","numero_cuenta":"POR_CONFIGURAR","titular":"JModulares","ruc_cedula":"POR_CONFIGURAR"}'::jsonb,
  '{"instagram":"https://instagram.com/jmodulares","facebook":"https://facebook.com/jmodulares"}'::jsonb,
  '{"hero_badge":"¡Ergonomía y diseño para Ecuador!","hero_titulo":"Sillas pensadas para trabajar y vivir mejor","hero_subtitulo":"Paga en línea con Payphone o coordina directo por WhatsApp. Retiro en tienda o envío a todo el país.","hero_imagen_url":"https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=1000&q=80","hero_cta_texto":"Explorar sillas","hero_cta_url":"/tienda"}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM configuracion_tienda);

-- 2. Categorías de sillas
INSERT INTO categorias (nombre, slug, descripcion, color_fondo, color_texto, imagen_url, orden)
VALUES
  ('Ergonómicas', 'ergonomicas', 'Soporte lumbar activo para jornadas largas de trabajo.', '#E86F42', '#2C1A14', 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=600&q=80', 1),
  ('Ejecutivas', 'ejecutivas', 'Presencia gerencial, acabados en cuero y máxima comodidad.', '#233D7B', '#FAF5EC', 'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=600&q=80', 2),
  ('Oficina', 'oficina', 'Funcionales, ligeras y listas para equipar tu equipo.', '#5E83BA', '#231712', 'https://images.unsplash.com/photo-1589384267710-7a170981ca78?auto=format&fit=crop&w=600&q=80', 3),
  ('Comedor', 'comedor', 'Diseño moderno en madera y tela para el hogar.', '#6B8E4E', '#231712', 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=600&q=80', 4),
  ('Gamer', 'gamer', 'Reclinación 180°, cojines cervicales y postura pro.', '#EBB63B', '#231712', 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=600&q=80', 5),
  ('Visita y Salas', 'visita-y-salas', 'Elegancia y confort para recepciones y salas de juntas.', '#C6BFE0', '#231712', 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=600&q=80', 6)
ON CONFLICT (slug) DO NOTHING;

-- 3. Productos (sillas)
INSERT INTO productos (
  nombre, slug, sku_base, descripcion, precio_base, precio_oferta, material,
  peso_soportado_kg, peso_envio_kg, dimensiones, especificaciones,
  es_destacado, etiqueta_promocion, imagen_principal, meta_title, meta_description, id_categoria
)
VALUES
  (
    'Silla Ergonómica Aura Mesh Pro', 'silla-ergonomica-aura-mesh-pro', 'JM-AURA',
    'Silla ergonómica con respaldo en malla transpirable coreana, soporte lumbar dinámico 3D y pistón neumático clase 4.',
    245.00, 199.00, 'Malla transpirable', 150, 14.00,
    '{"alto_cm":122,"ancho_cm":66,"profundo_cm":64,"altura_asiento_min_cm":44,"altura_asiento_max_cm":54}'::jsonb,
    '{"soporte_lumbar":true,"reposabrazos":"Ajustables 3D","reclinacion":"Sincronizada 135° con bloqueo","piston":"Gas Clase 4 certificado BIFMA","base":"Aluminio pulido 5 puntas"}'::jsonb,
    TRUE, 'FAVORITO',
    'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=900&q=80',
    'Silla Ergonómica Aura Mesh Pro | JModulares Ecuador',
    'Silla ergonómica con respaldo en malla transpirable y soporte lumbar dinámico 3D.',
    (SELECT id_categoria FROM categorias WHERE slug = 'ergonomicas')
  ),
  (
    'Silla Ejecutiva Presidente Cuero', 'silla-ejecutiva-presidente-cuero', 'JM-PRES',
    'Diseño gerencial tapizado en cuero sintético de alta resistencia con espuma de alta densidad y base cromada.',
    320.00, 279.00, 'Cuero sintético PU', 160, 17.00,
    '{"alto_cm":126,"ancho_cm":68,"profundo_cm":68,"altura_asiento_min_cm":46,"altura_asiento_max_cm":55}'::jsonb,
    '{"soporte_lumbar":true,"reposabrazos":"Acolchados con detalle cromado","reclinacion":"Basculante con tensión regulable","piston":"Gas Clase 4","base":"Acero cromado reforzado"}'::jsonb,
    TRUE, 'FAVORITO',
    'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=900&q=80',
    'Silla Ejecutiva Presidente Cuero | JModulares Ecuador',
    'Silla ejecutiva gerencial tapizada en cuero sintético PU con base cromada.',
    (SELECT id_categoria FROM categorias WHERE slug = 'ejecutivas')
  ),
  (
    'Silla Operativa Nórdica Studio', 'silla-operativa-nordica-studio', 'JM-NORD',
    'Compacta, liviana y fresca para home office y estaciones de trabajo modernas.',
    135.00, 112.00, 'Malla y tela', 120, 10.00,
    '{"alto_cm":98,"ancho_cm":60,"profundo_cm":58,"altura_asiento_min_cm":43,"altura_asiento_max_cm":52}'::jsonb,
    '{"soporte_lumbar":true,"reposabrazos":"Abatibles 90°","reclinacion":"115° basculante","piston":"Gas Clase 3","base":"Nylon reforzado alta resistencia"}'::jsonb,
    TRUE, '-17%',
    'https://images.unsplash.com/photo-1589384267710-7a170981ca78?auto=format&fit=crop&w=900&q=80',
    'Silla Operativa Nórdica Studio | JModulares Ecuador',
    'Silla operativa compacta y fresca ideal para home office y oficinas modernas.',
    (SELECT id_categoria FROM categorias WHERE slug = 'oficina')
  ),
  (
    'Silla Gamer Apex Racing 180°', 'silla-gamer-apex-racing', 'JM-APEX',
    'Silla gamer ergonómica con cojines lumbar y cervical viscoelásticos, reclinación hasta 180° y apoyabrazos 2D.',
    260.00, 219.00, 'Cuero ecológico perforado', 150, 18.00,
    '{"alto_cm":132,"ancho_cm":68,"profundo_cm":65,"altura_asiento_min_cm":45,"altura_asiento_max_cm":55}'::jsonb,
    '{"soporte_lumbar":true,"reposabrazos":"Ajustables 2D","reclinacion":"Hasta 180°","piston":"Gas Clase 4","base":"Metálica reforzada con ruedas PU"}'::jsonb,
    TRUE, 'FAVORITO',
    'https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=900&q=80',
    'Silla Gamer Apex Racing 180° | JModulares Ecuador',
    'Silla gamer ergonómica reclinable 180° con cojines viscoelásticos.',
    (SELECT id_categoria FROM categorias WHERE slug = 'gamer')
  ),
  (
    'Silla de Comedor Roble & Bouclé', 'silla-comedor-roble-boucle', 'JM-ROBL',
    'Silla escandinava de comedor con patas de madera de haya maciza y asiento envolvente en tela bouclé suave.',
    95.00, 79.00, 'Madera y tela bouclé', 130, 7.00,
    '{"alto_cm":82,"ancho_cm":54,"profundo_cm":52,"altura_asiento_min_cm":46,"altura_asiento_max_cm":46}'::jsonb,
    '{"soporte_lumbar":false,"reposabrazos":"Sin reposabrazos","reclinacion":"Fija ergonómica","piston":"No aplica","base":"Madera de haya natural"}'::jsonb,
    FALSE, 'NUEVO',
    'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=80',
    'Silla de Comedor Roble & Bouclé | JModulares Ecuador',
    'Silla escandinava de comedor con patas de haya y tapizado bouclé.',
    (SELECT id_categoria FROM categorias WHERE slug = 'comedor')
  ),
  (
    'Silla de Visita Trineo Cromada', 'silla-visita-trineo-cromada', 'JM-TRIN',
    'Ideal para salas de espera, consultorios y salas de reuniones. Estructura metálica cromada tipo trineo.',
    88.00, NULL, 'Malla y acero cromado', 130, 8.00,
    '{"alto_cm":86,"ancho_cm":56,"profundo_cm":58,"altura_asiento_min_cm":45,"altura_asiento_max_cm":45}'::jsonb,
    '{"soporte_lumbar":true,"reposabrazos":"Fijos integrados","reclinacion":"Balanceo suave tipo trineo","piston":"No aplica","base":"Acero tubular cromado"}'::jsonb,
    FALSE, NULL,
    'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=80',
    'Silla de Visita Trineo Cromada | JModulares Ecuador',
    'Silla de visita con estructura cromada tipo trineo para oficinas y salas.',
    (SELECT id_categoria FROM categorias WHERE slug = 'visita-y-salas')
  )
ON CONFLICT (slug) DO NOTHING;

-- 4. Variantes (SKU / Color / Stock)
INSERT INTO variantes_producto (id_producto, sku, color_nombre, color_hex, acabado, precio_variante, stock_actual, imagen_url)
VALUES
  ((SELECT id_producto FROM productos WHERE slug = 'silla-ergonomica-aura-mesh-pro'), 'JM-AURA-NEG', 'Negro Obsidiana', '#1F2937', 'Malla negra + base aluminio', NULL, 18, 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-ergonomica-aura-mesh-pro'), 'JM-AURA-GRI', 'Gris Grafito', '#6B7280', 'Malla gris + estructura blanca', 209.00, 9, 'https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-ejecutiva-presidente-cuero'), 'JM-PRES-NEG', 'Negro Clásico', '#111827', 'Cuero PU Negro', NULL, 12, 'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-ejecutiva-presidente-cuero'), 'JM-PRES-CAM', 'Camel Café', '#92400E', 'Cuero PU Cognac', 289.00, 6, 'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-operativa-nordica-studio'), 'JM-NORD-BLA', 'Blanco Ártico', '#E5E7EB', 'Estructura blanca + tela gris', NULL, 25, 'https://images.unsplash.com/photo-1589384267710-7a170981ca78?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-operativa-nordica-studio'), 'JM-NORD-AZU', 'Azul Marino', '#1E3A8A', 'Estructura negra + asiento azul', NULL, 14, 'https://images.unsplash.com/photo-1589384267710-7a170981ca78?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-gamer-apex-racing'), 'JM-APEX-NEG-ROJ', 'Negro / Terracota', '#D96B43', 'Cuero PU bicolor', NULL, 10, 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-gamer-apex-racing'), 'JM-APEX-NEG', 'Negro Stealth', '#18181B', 'Cuero PU mate', NULL, 8, 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-comedor-roble-boucle'), 'JM-ROBL-CRE', 'Crema Arena', '#E7DEC8', 'Bouclé crema + roble natural', NULL, 30, 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-comedor-roble-boucle'), 'JM-ROBL-OLI', 'Verde Oliva', '#6B8E4E', 'Tela lino oliva + roble', NULL, 16, 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=900&q=80'),
  ((SELECT id_producto FROM productos WHERE slug = 'silla-visita-trineo-cromada'), 'JM-TRIN-NEG', 'Negro', '#1F2937', 'Malla negra + trineo cromado', NULL, 40, 'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=80')
ON CONFLICT (sku) DO NOTHING;

-- 4.5. Imágenes principales de producto (evita duplicados por producto + url)
INSERT INTO imagenes_producto (id_producto, url, alt_text, orden, es_principal)
SELECT p.id_producto, p.imagen_principal, p.nombre, 0, TRUE
FROM productos p
WHERE p.imagen_principal IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM imagenes_producto i
    WHERE i.id_producto = p.id_producto AND i.url = p.imagen_principal
  );

-- 5. Zonas de envío Ecuador (evita duplicados por provincia + ciudad)
INSERT INTO zonas_envio (provincia, ciudad, tarifa_base, recargo_por_kg, dias_entrega_estimados, activo)
SELECT v.provincia, v.ciudad, v.tarifa_base, v.recargo_por_kg, v.dias_entrega_estimados, TRUE
FROM (
  VALUES
    ('Pichincha', 'Quito', 8.00, 0.00, '24 horas hábiles'),
    ('Guayas', 'Guayaquil', 14.00, 0.25, '24 a 48 horas'),
    ('Azuay', 'Cuenca', 15.00, 0.25, '48 horas hábiles'),
    ('Tungurahua', 'Ambato', 10.00, 0.15, '24 a 48 horas'),
    ('Manabí', 'Manta', 16.00, 0.30, '48 a 72 horas'),
    ('Otras Provincias', 'Resto del Ecuador', 18.00, 0.35, '48 a 72 horas')
) AS v(provincia, ciudad, tarifa_base, recargo_por_kg, dias_entrega_estimados)
WHERE NOT EXISTS (
  SELECT 1 FROM zonas_envio z WHERE z.provincia = v.provincia AND z.ciudad = v.ciudad
);

-- 6. Cupón de bienvenida
INSERT INTO cupones (codigo, tipo, valor, compra_minima, activo)
VALUES ('BIENVENIDO10', 'PORCENTAJE', 10.00, 80.00, TRUE)
ON CONFLICT (codigo) DO NOTHING;

COMMIT;
