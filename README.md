# JModulares Backend API

API REST para el e-commerce especializado en sillas **JModulares** (Ecuador), construida con **NestJS 11**, **TypeScript**, **TypeORM** y **PostgreSQL** (compatible con PostgreSQL local, VPS y Supabase/Neon en Vercel Serverless).

## Arquitectura y Funcionalidades

- **Base de datos única en PostgreSQL**: 16 entidades relacionales y columnas `jsonb` (`productos`, `variantes_producto`, `imagenes_producto`, `categorias`, `ventas`, `detalle_venta`, `usuarios`, `configuracion_tienda`, `zonas_envio`, `cupones`, `resenas_producto`, `carritos`, `historial_vistas`, `logs_sistema`, `leads_crm`, `preguntas_frecuentes`).
- **Autenticación y Control de Acceso (JWT + RBAC)**:
  - Roles: `admin`, `empleado`, `cliente`.
  - Registro, login, verificación, perfil (`GET/PUT /auth/profile`), cambio de contraseña (`PUT /auth/change-password`) y recuperación por código de 6 dígitos (`POST /auth/forgot-password`, `POST /auth/reset-password`).
  - Validación estricta de propiedad en pedidos, rastreo (`GET /sales/track`), enlaces de pago y descarga de comprobantes PDF.
- **Catálogo de Sillas, Variantes e Inventario**:
  - Gestión de sillas con especificaciones ergonómicas, dimensiones, precios por volumen, metadatos SEO, galería de imágenes y variantes por color/SKU.
  - Descuento y restauración transaccional de stock con bloqueo pesimista (`pessimistic_write`).
- **Checkout, Pagos y Comprobantes**:
  - Integración **Payphone Ecuador** (botón de pago, link de pago, confirmación server-to-server y modo `sandbox_demo`).
  - Flujo de pedidos por **WhatsApp** (`POST /whatsapp/order`) y **Transferencia bancaria**.
  - Cálculo dinámico de envíos por provincia/ciudad, cupones de descuento e IVA configurable.
  - Generación de comprobantes PDF (`FacturasModule`) con PDFKit.
- **Analíticas, Exportación y SEO**:
  - Reportes de ventas por rango de fechas (`GET /reports/dashboard`, `GET /reports/analytics`) y exportación CSV UTF-8 con BOM para Excel (`GET /reports/sales-export`).
  - Endpoints SEO (`GET /seo/sitemap.xml`, `GET /seo/robots.txt`, `GET /seo/og/producto/:slug`) y documentación Swagger en `/api/docs`.

## Requisitos Previos

- Node.js `>= 20`
- PostgreSQL `>= 15` (local o Supabase / Neon)

## Configuración Local

1. Instalar dependencias:
   ```bash
   npm install
   ```

2. Crear `.env` a partir de `.env.example` y completar las credenciales de PostgreSQL y `JWT_SECRET`:
   ```bash
   cp .env.example .env
   ```

3. Inicializar el esquema y los datos en PostgreSQL (sin credenciales hardcodeadas en código):
   ```bash
   # 1. Crear tablas
   psql -h localhost -U postgres -d db_jmodulares -f sql/01_schema.sql

   # 2. (Opcional) Cargar catálogo inicial de sillas, zonas y configuración base
   psql -h localhost -U postgres -d db_jmodulares -f sql/02_initial_data.sql

   # 3. Crear usuario administrador (hash bcrypt generado con pgcrypto)
   psql -h localhost -U postgres -d db_jmodulares \
     -v admin_nombre='Tu Nombre' \
     -v admin_email='admin@dominio.com' \
     -v admin_telefono='0990000000' \
     -v admin_password='TuPasswordSeguro123!' \
     -f sql/03_create_admin.sql
   ```
   *(Para bases ya existentes antes de Prioridad 1, ejecutar `sql/04_priority1_migrations.sql`.)*

4. Iniciar en desarrollo:
   ```bash
   npm run start:dev
   ```
   - API: `http://localhost:3000`
   - Swagger: `http://localhost:3000/api/docs`

## Scripts Disponibles

| Comando | Descripción |
| --- | --- |
| `npm run start:dev` | Servidor en modo desarrollo con recarga automática |
| `npm run build` | Compila TypeScript en `dist/` |
| `npm run start:prod` | Ejecuta el build compilado (`node dist/main`) |
| `npm run lint` | Ejecuta ESLint (incluye límite estricto `max-lines: 350`) |
| `npm test` | Ejecuta la suite de pruebas unitarias con Jest |

## Despliegue en Vercel (Dev / Staging)

El punto de entrada `src/main.ts` soporta arranque tradicional (`app.listen`) y exportación serverless (`export default handler`) automáticamente cuando `VERCEL=1`:

- **Framework Preset**: `NestJS` (Directorio Raíz: `./`)
- **Base de datos recomendada**: Supabase **Transaction Pooler** (IPv4, puerto **`6543`** — evita `MaxClientsInSessionMode` en serverless) o Neon mediante `DATABASE_URL` con `DB_SSL=true`, `DB_SYNC=false` y `DB_POOL_MAX=2`.
- **Variables mínimas en Vercel**: `NODE_ENV=production`, `DATABASE_URL`, `DB_SSL=true`, `DB_SYNC=false`, `JWT_SECRET`, `ADMIN_SECRET_CODE`, `FRONTEND_URL`, `BACKEND_URL`, `ALLOW_VERCEL_PREVIEWS=true`, `PAYPHONE_TOKEN`, `PAYPHONE_STORE_ID`, `WHATSAPP_NUMBER`.
- **Nota sobre archivos**: en Vercel los PDFs y archivos temporales se escriben en `/tmp/jmodulares-public` (efímero); para producción permanente con almacenamiento local persistente se recomienda un VPS.

## Regla de Calidad del Proyecto

Ningún archivo fuente o de prueba en `src/` o `test/` puede superar las **350 líneas totales**, validado automáticamente por ESLint (`max-lines`).
