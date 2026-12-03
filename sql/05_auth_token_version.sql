-- ============================================================================
-- JModulares - Migración de revocación real de JWT (05_auth_token_version.sql)
-- Ejecutar en Supabase SQL Editor o psql antes de desplegar:
--   psql -U postgres -d db_jmodulares -f sql/05_auth_token_version.sql
-- ============================================================================

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;
