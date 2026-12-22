-- ============================================================================
-- JModulares - Códigos de recuperación de contraseña (06_password_reset_codes.sql)
-- Idempotente. Ejecutar en Supabase SQL Editor o psql antes de desplegar:
--   psql -U postgres -d db_jmodulares -f sql/06_password_reset_codes.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS codigos_recuperacion (
  id_usuario INT PRIMARY KEY REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  codigo_hash TEXT NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  intentos INT NOT NULL DEFAULT 0,
  enviado_en TIMESTAMPTZ NOT NULL,
  ventana_inicio TIMESTAMPTZ NOT NULL,
  envios INT NOT NULL DEFAULT 1
);
