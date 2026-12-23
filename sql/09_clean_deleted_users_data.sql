-- ============================================================================
-- JModulares - Restos de usuarios ya eliminados (09_clean_deleted_users_data.sql)
-- Antes, eliminar un usuario dejaba su carrito, su historial y sus registros de
-- acceso. Borra esos restos; los registros quedan sin datos personales.
-- Idempotente. No toca pedidos, usuarios actuales ni accesos del personal.
--   psql -U postgres -d db_jmodulares -f sql/09_clean_deleted_users_data.sql
-- ============================================================================

BEGIN;

DELETE FROM carritos c
WHERE NOT EXISTS (
  SELECT 1 FROM usuarios u WHERE u.id_usuario = c.usuario_id
);

DELETE FROM historial_vistas h
WHERE NOT EXISTS (
  SELECT 1 FROM usuarios u WHERE u.id_usuario = h.usuario_id
);

UPDATE logs_sistema l
SET usuario_id = NULL,
    ip = NULL,
    detalles = l.detalles - 'email' - 'browser' - 'user_agent'
WHERE l.usuario_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM usuarios u WHERE u.id_usuario = l.usuario_id
  )
  AND NOT EXISTS (
    SELECT 1
    FROM logs_sistema acceso
    WHERE acceso.usuario_id = l.usuario_id
      AND acceso.detalles ->> 'role' IN ('admin', 'empleado')
  );

COMMIT;
