-- ============================================================================
-- JModulares - Creación segura de usuario Administrador (03_create_admin.sql)
-- NO contiene credenciales hardcodeadas. Pasa tus datos por parámetros psql:
--
--   psql -U postgres -d db_jmodulares \
--     -v admin_nombre='Tu Nombre' \
--     -v admin_email='tu_correo@dominio.com' \
--     -v admin_telefono='0990000000' \
--     -v admin_password='TuPasswordSeguro123!' \
--     -f sql/03_create_admin.sql
--
-- El hash bcrypt generado por pgcrypto (gen_salt('bf', 10)) es 100% compatible
-- con bcrypt.compare() en NestJS.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO usuarios (nombre, email, telefono, password_hash, rol)
VALUES (
  :'admin_nombre',
  LOWER(TRIM(:'admin_email')),
  :'admin_telefono',
  crypt(:'admin_password', gen_salt('bf', 10)),
  'admin'
)
ON CONFLICT (email) DO UPDATE
SET
  nombre = EXCLUDED.nombre,
  telefono = EXCLUDED.telefono,
  password_hash = EXCLUDED.password_hash,
  rol = 'admin';
