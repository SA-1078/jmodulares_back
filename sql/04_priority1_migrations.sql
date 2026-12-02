-- ============================================================================
-- JModulares - Migración SQL Prioridad 1 (04_priority1_migrations.sql)
-- Idempotente: agrega campos de perfil de facturación/envío en usuarios
-- y políticas legales editables en configuracion_tienda sin borrar datos.
--   psql -U postgres -d db_jmodulares -f sql/04_priority1_migrations.sql
-- ============================================================================

BEGIN;

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS tipo_identificacion VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS identificacion VARCHAR(30) NULL,
  ADD COLUMN IF NOT EXISTS razon_social VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS provincia VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS ciudad VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS direccion_entrega TEXT NULL;

ALTER TABLE configuracion_tienda
  ADD COLUMN IF NOT EXISTS politicas_legales JSONB NULL;

COMMIT;
