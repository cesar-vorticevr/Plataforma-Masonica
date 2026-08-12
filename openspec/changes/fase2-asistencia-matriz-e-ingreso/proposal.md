## Why

El área de asistencia no es clara: solo muestra barras de % calculado sobre **todas** las tenidas, sin
considerar desde cuándo ingresó cada hermano, y no permite descargar reportes. Además, la **fecha de
ingreso** del hermano (base del % real de asistencia y del cobro de cápitas) la fija hoy el tesorero en
Tesorería, cuando corresponde al **secretario**. Este cambio agrega una **matriz de asistencia**
(hermanos × tenidas), **reportes descargables** (por hermano y general) y mueve la **fecha de ingreso**
a la gestión del secretario, usándola para el **% real** de asistencia.

Fase del roadmap: **Fase 2 (Administración).** Toca datos administrativos y permisos (secretario).

## What Changes

- **Matriz de asistencia** en `/tenidas`: tabla con hermanos en las filas y tenidas (por fecha) en las
  columnas; cada celda ✓ si asistió, vacía si faltó, y "–" si la tenida es **anterior a su ingreso**.
  Columna de **% real** por hermano.
- **% de asistencia real:** el denominador de cada hermano son solo las tenidas **desde su fecha de
  ingreso**, no todas las de la logia.
- **Reportes en PDF:** **por hermano** (detalle de tenidas desde su ingreso con Presente/Ausente y %) y
  **general** (por hermano: tenidas, asistencias, ausencias y %, con promedio de la logia).
- **Fecha de ingreso gestionada por el secretario:** control "Fecha de ingreso a la logia" en la
  gestión del hermano en `/admin` (RPC `set_inicio_capita`, ya acotada a secretario/tesorero/master de
  la logia). Es la **misma** `perfiles.fecha_inicio` que usan las cápitas: unifica el origen del % de
  asistencia y del adeudo de cápitas.

## Capabilities

### Modified Capabilities
- `tenidas`: se agrega la matriz de asistencia, el % real basado en la fecha de ingreso y los reportes
  PDF por hermano y general.

## Impact

- **Código:** `lib/data/tenidas.ts` (miembros con `fecha_inicio`/`fecha_registro`),
  `app/(app)/tenidas/page.tsx` (carga logia), `TenidasClient.tsx` (matriz, % real, reportes),
  `lib/data/identidad.ts` (`adminSetFechaIngreso` + mapear `fecha_inicio`), `admin/AdminClient.tsx`
  (control de fecha de ingreso).
- **Base de datos:** sin cambios de esquema (reutiliza `perfiles.fecha_inicio` y la RPC existente).
- **Seguridad:** la fecha de ingreso se fija con RPC `security definer` acotada a admin/tesorero de la
  logia; la lectura de perfiles y asistencias sigue con la RLS por logia existente.

## Non-goals

- Quitar la edición de la fecha desde Tesorería (sigue siendo el mismo campo; el secretario es el dueño natural).
- Generación de PDF en el servidor (se usa vista imprimible del navegador).
- Cambiar el modelo de asistencia (sigue siendo presente/ausente por tenida).
