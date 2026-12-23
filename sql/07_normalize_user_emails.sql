-- ============================================================================
-- JModulares - Correos de usuarios en minúsculas (07_normalize_user_emails.sql)
-- El login busca en minúsculas: las cuentas con mayúsculas no podían entrar.
-- Idempotente. Si dos cuentas solo difieren en mayúsculas, no modifica ninguna.
--   psql -U postgres -d db_jmodulares -f sql/07_normalize_user_emails.sql
-- ============================================================================

UPDATE usuarios u
SET email = LOWER(TRIM(u.email))
WHERE u.email <> LOWER(TRIM(u.email))
  AND NOT EXISTS (
    SELECT 1
    FROM usuarios otro
    WHERE otro.id_usuario <> u.id_usuario
      AND LOWER(TRIM(otro.email)) = LOWER(TRIM(u.email))
  );
