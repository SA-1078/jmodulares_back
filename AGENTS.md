# Reglas para agentes: backend de JModulares

## Límite de tamaño de archivos: 300 líneas

**Estado:** el límite se bajó a 300 líneas en ambos proyectos (backend y frontend), está documentado en los README y los archivos que lo superaban ya se dividieron.

Ningún archivo de código o configuración escrito a mano puede superar las **300 líneas**, en cualquier carpeta del proyecto (`src/`, `sql/`, `scripts/`, tests, etc.). ESLint lo valida en el código con `max-lines`.

Si un archivo se acerca al límite o lo superaría al editarlo, **modularízalo antes de añadir código**: extrae a archivos nuevos con una responsabilidad clara.

- Consultas y armado de datos: a un `*.helper.ts` dentro del mismo módulo.
- Tests: en `__tests__/`, un archivo por servicio, controlador o helper.

Exentos (generados o de terceros): `package-lock.json`, `dist/`, `node_modules/`, `logs/` y la colección exportada de Postman.

## Antes de terminar una tarea

1. Comprueba el límite. La salida debe estar vacía:

   ```bash
   git ls-files -co --exclude-standard | grep -vE 'package-lock\.json|^dist/|postman_collection\.json' | tr '\n' '\0' | xargs -0 wc -l | awk '$1>300 && $2!="total"'
   ```

2. Ejecuta `npm run lint`, `npm run build` y `npm test`.
