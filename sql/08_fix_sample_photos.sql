-- ============================================================================
-- JModulares - Fotos de ejemplo que no eran sillas (08_fix_sample_photos.sql)
-- La silla de oficina mostraba un portátil y la gamer, un escritorio.
-- Idempotente. Solo toca esas dos fotos: las que hayas subido no cambian.
--   psql -U postgres -d db_jmodulares -f sql/08_fix_sample_photos.sql
-- ============================================================================

DO $$
DECLARE
  cambio TEXT[];
BEGIN
  FOREACH cambio SLICE 1 IN ARRAY ARRAY[
    ['photo-1589384267710-7a170981ca78', 'photo-1688578735352-9a6f2ac3b70a'],
    ['photo-1598550476439-6847785fcea6', 'photo-1770194993269-2521ad916c23']
  ]
  LOOP
    UPDATE categorias
    SET imagen_url = REPLACE(imagen_url, cambio[1], cambio[2])
    WHERE imagen_url LIKE '%' || cambio[1] || '%';

    UPDATE productos
    SET imagen_principal = REPLACE(imagen_principal, cambio[1], cambio[2])
    WHERE imagen_principal LIKE '%' || cambio[1] || '%';

    UPDATE variantes_producto
    SET imagen_url = REPLACE(imagen_url, cambio[1], cambio[2])
    WHERE imagen_url LIKE '%' || cambio[1] || '%';

    UPDATE imagenes_producto
    SET url = REPLACE(url, cambio[1], cambio[2])
    WHERE url LIKE '%' || cambio[1] || '%';
  END LOOP;
END $$;
