# Despliegue en Vercel

Guía para publicar el backend de JModulares en Vercel con PostgreSQL en Supabase. Sigue las secciones en orden: la base de datos debe estar migrada **antes** de publicar el código nuevo.

## Lo que no puede faltar

- [ ] Hay una copia de seguridad reciente de la base de datos.
- [ ] Las migraciones `04` a `09` están aplicadas (sección 2). Vercel no las ejecuta.
- [ ] `JWT_SECRET` y `ADMIN_SECRET_CODE` tienen valores propios, no los de `.env.example`.
- [ ] `DB_SYNC=false`, `PAYPHONE_DEMO_ENABLED=false` y `ALLOW_VERCEL_PREVIEWS=false` en producción.
- [ ] `PAYPAL_BASE_URL` apunta a producción. Si falta, se usa el entorno de pruebas y no se cobra.
- [ ] Supabase Storage está configurado (sección 4). Sin él se pierden las imágenes que se suban.
- [ ] El frontend se publica después del backend (sección 6).
- [ ] Está decidido qué hacer con el workflow del VPS (sección 1).

## 1. Antes de hacer push a `main`

Un push a `main` puede desencadenar dos despliegues independientes:

| Destino | Qué ocurre |
| --- | --- |
| Vercel (si el proyecto está conectado al repositorio) | Compila y publica. No espera a los tests de GitHub ni ejecuta migraciones. |
| VPS (`.github/workflows/deploy.yml`) | Ejecuta ESLint, compilación y tests; si pasan, entra al VPS, **ejecuta las migraciones** y reinicia PM2. |

Si solo vas a usar Vercel, desactiva el workflow en GitHub: **Actions → Deploy Backend → ··· → Disable workflow**.

Para no publicar sin revisar, trabaja en una rama y prueba primero su despliegue *Preview*.

**Claves expuestas:** la colección de Postman del repositorio contiene una contraseña y un código de administrador. Si se usaron en algún entorno, cámbialos antes de publicar. Borrar el archivo no los elimina del historial de git.

## 2. Base de datos

### Conexiones de Supabase

Cópialas desde **Connect** en el panel de Supabase:

| Uso | Conexión | Puerto |
| --- | --- | --- |
| API en Vercel (`DATABASE_URL`) | Transaction pooler | `6543` |
| Migraciones desde tu equipo | Session pooler, o conexión directa si tu red tiene IPv6 | `5432` |

Si la contraseña tiene caracteres como `@`, `#` o `/`, codifícalos en la URL (`@` se escribe `%40`).

### Base existente

1. Haz una copia de seguridad.
2. En la carpeta del proyecto, con las dependencias instaladas, indica la conexión de producción solo para esa terminal de PowerShell:

   ```powershell
   $env:DATABASE_URL = 'postgresql://USUARIO:CLAVE@HOST:5432/postgres'
   ```

   ```powershell
   $env:DB_SSL = 'true'
   ```

   ```powershell
   npm run migrate
   ```

3. Debe terminar con `Base de datos al día`. Cierra esa terminal para no reutilizar la conexión por error.

También puedes pegar los archivos en el SQL Editor de Supabase, en orden:

| Archivo | Para qué sirve | Si falta |
| --- | --- | --- |
| `04_priority1_migrations.sql` | Perfil de facturación y políticas legales | Fallan los usuarios y la configuración |
| `05_auth_token_version.sql` | Cierre real de sesiones | Falla el login |
| `06_password_reset_codes.sql` | Códigos de recuperación de contraseña | Falla la recuperación |
| `07_normalize_user_emails.sql` | Correos en minúsculas | No entran las cuentas guardadas con mayúsculas |
| `08_fix_sample_photos.sql` | Fotos de ejemplo de las sillas de oficina y gamer | Siguen apareciendo un portátil y un escritorio |
| `09_clean_deleted_users_data.sql` | Limpia carritos, historial y accesos de usuarios ya eliminados | Quedan datos personales de cuentas borradas |

La migración 07 no modifica cuentas cuyo correo solo se distingue por las mayúsculas. Para encontrarlas:

```sql
SELECT LOWER(TRIM(email)) AS correo, COUNT(*)
FROM usuarios
GROUP BY 1
HAVING COUNT(*) > 1;
```

### Base nueva

Ejecuta `sql/01_schema.sql`, opcionalmente `sql/02_initial_data.sql` (catálogo de ejemplo, zonas de envío y el cupón `BIENVENIDO10`) y después `npm run migrate`. Para crear el administrador usa `sql/03_create_admin.sql` con `psql`, como indica el [README](README.md); ese archivo no funciona en el SQL Editor porque recibe parámetros.

### Pedidos antiguos sin pagar

Los pedidos en `PENDIENTE_PAGO` se cancelan y devuelven su stock con la siguiente visita al catálogo: Payphone y PayPal a las 48 horas; **transferencia y efectivo a las 72**. Un pedido cancelado no se puede reactivar, así que antes de desplegar marca como `PAGADO` las transferencias que ya recibiste. Para ver los que vencerían:

```sql
SELECT id_venta, codigo_orden, metodo_pago, total, fecha_actualizacion
FROM ventas
WHERE estado = 'PENDIENTE_PAGO' AND stock_descontado
  AND fecha_actualizacion < LOCALTIMESTAMP - CASE
    WHEN metodo_pago IN ('PAYPHONE', 'PAYPAL') THEN INTERVAL '48 hours'
    ELSE INTERVAL '72 hours' END;
```

Para que no venzan, define `PENDING_ORDER_TTL_HOURS=0` y `PENDING_MANUAL_ORDER_TTL_HOURS=0`.

## 3. Proyecto y variables en Vercel

### Ajustes del proyecto

- **Framework Preset:** NestJS. **Root Directory:** `./`. No definas comando de build ni carpeta de salida.
- **Node.js Version:** elige 22.x o superior. Conviene fijar la misma versión que uses en local.
- **Región de las funciones:** la más cercana a la base de datos. Cada pedido hace varias consultas seguidas y la distancia se nota.
- **System Environment Variables:** deben estar expuestas. El código depende de `VERCEL=1` para arrancar como función; no la definas a mano.

### Variables obligatorias

| Variable | Valor en producción |
| --- | --- |
| `NODE_ENV` | `production`. También oculta Swagger |
| `DATABASE_URL` | Transaction pooler, puerto `6543` |
| `DB_SSL` | `true` |
| `DB_SYNC` | `false`. Con `true` se modifican las tablas al arrancar y se pueden perder datos |
| `DB_POOL_MAX` | `1` o `2` |
| `JWT_SECRET` | Aleatorio y largo. La API no arranca si falta o es el de ejemplo |
| `ADMIN_SECRET_CODE` | Aleatorio, o vacío para impedirlo. Solo sirve para crear al primer administrador: si ya existe uno, el personal se crea desde el panel. El de ejemplo es público y **la API no lo rechaza** |
| `FRONTEND_URL` | URL del frontend, sin barra final. Si hay varias, sepáralas con comas y pon primero la pública: es la que usan los pagos, los correos y el sitemap. Si solo hay direcciones `localhost`, Payphone responde 503 para no cobrar sin poder confirmar |
| `BACKEND_URL` | URL pública de esta API |
| `ALLOW_VERCEL_PREVIEWS` | `false`. Con `true` se aceptan peticiones desde cualquier sitio `*.vercel.app`, también de terceros |

Genera cada secreto por separado con:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Cambiar `JWT_SECRET` cierra todas las sesiones abiertas.

### Pagos, correo e imágenes

| Variable | Valor en producción |
| --- | --- |
| `PAYPHONE_TOKEN`, `PAYPHONE_STORE_ID` | Credenciales reales. Con `sandbox_demo` los pagos responden 503 |
| `PAYPHONE_DEMO_ENABLED` | `false`. El modo demo aprueba pedidos sin cobrar |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | Credenciales *Live*, si se ofrece PayPal |
| `PAYPAL_BASE_URL` | `https://api-m.paypal.com` |
| `MAIL_HOST`, `MAIL_PORT` | `smtp.gmail.com` y `465` |
| `MAIL_USER`, `MAIL_PASS` | Cuenta de envío. En Gmail se necesita una contraseña de aplicación |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Ver sección 4 |
| `WHATSAPP_NUMBER` | Solo dígitos, con código de país: `593...` |

### Opcionales

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `JWT_EXPIRES_IN` | `24h` | Duración de la sesión |
| `PENDING_ORDER_TTL_HOURS` | `48` | Plazo de pago de Payphone y PayPal. Mantener por encima de 24, la vigencia del enlace de Payphone |
| `PENDING_MANUAL_ORDER_TTL_HOURS` | `72` | Plazo de transferencia y efectivo; `0` para que no venzan |
| `SWAGGER_ENABLED` | vacío | `true` publica `/api/docs` aunque sea producción |

No definas `MAIL_ALLOW_INVALID_CERT` en Vercel: es solo para equipos locales.

### Entorno Preview

Usa **otra base de datos** y credenciales de prueba para *Preview*. Con las variables de producción, una prueba crearía pedidos reales y descontaría stock. Si cambias una variable, vuelve a desplegar: no se aplica a despliegues ya hechos.

## 4. Imágenes de productos

El disco de Vercel es temporal, así que las imágenes van a Supabase Storage:

1. Crea en Supabase Storage un bucket **público** llamado `product-images`. Conviene limitarlo a `image/jpeg`, `image/png` e `image/webp`, con 5 MB como máximo.
2. Define `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en Vercel. Esa clave da acceso total a los datos: nunca debe llegar al frontend.
3. Sube una imagen desde el panel. La URL devuelta debe empezar por la de Supabase. Si empieza por `/uploads/`, la configuración no se aplicó y la imagen se perderá.

**Tipo de clave:** usa una clave secreta nueva (`sb_secret_...`), que se crea en **Settings → API Keys** de Supabase, y ponla en `SUPABASE_SERVICE_ROLE_KEY`. La clave heredada `service_role` también funciona, pero Supabase anuncia que la retirará a principios de 2027. Las claves `sb_publishable_...` no sirven para subir imágenes.

**Tamaño:** Vercel rechaza por defecto las peticiones de más de 4,5 MB con un error 413, aunque la API acepte 5 MB. Limita el tamaño en el frontend.

**Imágenes anteriores:** las guardadas como `/uploads/...` no existirán en Vercel. Para localizarlas:

```sql
SELECT 'producto' AS origen, id_producto AS id, imagen_principal AS url
FROM productos WHERE imagen_principal LIKE '%/uploads/%'
UNION ALL
SELECT 'imagen', id_imagen, url FROM imagenes_producto WHERE url LIKE '%/uploads/%'
UNION ALL
SELECT 'variante', id_variante, imagen_url FROM variantes_producto WHERE imagen_url LIKE '%/uploads/%'
UNION ALL
SELECT 'categoria', id_categoria, imagen_url FROM categorias WHERE imagen_url LIKE '%/uploads/%';
```

## 5. Diferencias respecto a un servidor propio

| Tema | En Vercel |
| --- | --- |
| Pedidos vencidos | Solo se revisan al crear otro pedido. Un producto agotado por pedidos sin pagar puede seguir así hasta entonces |
| Límite de login | 10 intentos por minuto, contados por instancia. Para algo más estricto, añade una regla en el Firewall de Vercel sobre `/auth/login`, `/auth/forgot-password` y `/auth/reset-password` |
| Tamaño de respuesta | Máximo 4,5 MB. Exporta los reportes CSV grandes por rangos de fechas |
| Correos y registros | Terminan después de responder, mediante `waitUntil` |
| Comprobantes PDF | Se generan en memoria; no necesitan disco |

## 6. Frontend

El frontend (`jmodulares_frontend`) ya está adaptado a esta versión de la API. Al publicar:

- [ ] **Primero el backend, después el frontend.** La versión anterior de la API rechaza con un 400 los campos nuevos, como `stock_anterior`.
- [ ] Vuelve a guardar los cupones que ya existían y tienen fecha: hasta entonces vencen a las 18:59 de Ecuador.
- [ ] Prueba en Payphone real un pago rechazado y su reintento desde Mis pedidos.

## 7. Comprobación después de publicar

Sustituye la URL por la de tu API:

```powershell
curl.exe -i https://TU-API.vercel.app/store-config
```

```powershell
curl.exe -i https://TU-API.vercel.app/api/docs
```

- [ ] `/store-config` responde 200: la API arranca y llega a la base de datos.
- [ ] `/api/docs` responde 404.
- [ ] `/seo/sitemap.xml` muestra enlaces con la URL pública del frontend, y `/sitemap.xml` en el dominio de la tienda devuelve lo mismo (`vercel.json` del frontend tiene la dirección de esta API: cámbiala si cambia el dominio).
- [ ] Funcionan el login y la recuperación de contraseña, y llega el correo.
- [ ] Una imagen subida se ve y su URL es de Supabase.
- [ ] Una compra pequeña y real con **cada** método de pago queda en `PAGADO`, por el monto correcto. Después, reembólsala desde el proveedor.
- [ ] En Payphone y PayPal, el cliente vuelve a la página correcta del frontend.
- [ ] Al cancelar un pedido de prueba sin pagar, vuelven el stock y el uso del cupón.

## 8. Problemas frecuentes

| Síntoma | Causa probable |
| --- | --- |
| Error 500 en todo y `JWT_SECRET no está configurado` en los logs | Falta la variable o tiene el valor de ejemplo |
| `column ... token_version does not exist` | Falta la migración 05 |
| `relation "codigos_recuperacion" does not exist` | Falta la migración 06 |
| `MaxClientsInSessionMode` | `DATABASE_URL` usa el puerto `5432`; cambia al Transaction pooler |
| Error de CORS en el navegador | La URL del frontend no está en `FRONTEND_URL` |
| Payphone responde 503 | Falta `PAYPHONE_TOKEN` o sigue en `sandbox_demo` |
| PayPal acepta el pago pero no llega dinero | `PAYPAL_BASE_URL` sigue en el entorno de pruebas |
| No llegan correos | Revisa `MAIL_USER`, `MAIL_PASS` y los logs |
| Las imágenes desaparecen | Faltan las variables de Supabase Storage |

## 9. Volver atrás

En Vercel, promueve el despliegue anterior desde **Deployments**. Esto revierte el código, pero no la base de datos. Las migraciones 04 a 08 no borran tablas ni columnas, así que no hace falta deshacerlas. Ten en cuenta que el código anterior a esta versión tiene fallos críticos de seguridad: úsalo solo como medida de emergencia.

## Qué falta por comprobar

El código se probó con tests automáticos, un PostgreSQL 17 local y un arranque que simula Vercel. **No** se ha probado con un despliegue real en Vercel, el pooler de Supabase, Supabase Storage ni cobros de PayPal o Payphone. Las secciones 4 y 7 cubren esas pruebas.

## Referencias

- [NestJS en Vercel](https://vercel.com/docs/frameworks/backend/nestjs)
- [Límites de las funciones de Vercel](https://vercel.com/docs/functions/limitations)
- [Conexiones de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Claves de API de Supabase](https://supabase.com/docs/guides/api/api-keys)
