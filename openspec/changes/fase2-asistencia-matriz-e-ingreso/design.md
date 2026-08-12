## Context

`/tenidas` ya carga tenidas, miembros y asistencias por logia (RLS). El % actual = presentes/total sobre
todas las tenidas. `perfiles.fecha_inicio` existe y la RPC `set_inicio_capita` (security definer) permite
a secretario/tesorero/master de la logia fijarla; hoy solo se edita desde Tesorería.

## Goals / Non-Goals

**Goals:** matriz hermanos × tenidas; % real desde el ingreso; reportes PDF por hermano y general;
edición de la fecha de ingreso por el secretario en `/admin`.
**Non-Goals:** PDF server-side; cambiar el modelo presente/ausente; quitar el campo de Tesorería.

## Decisions

- **Origen único del ingreso:** `perfiles.fecha_inicio` (o `fecha_registro` si es null). Se expone en
  `MiembroTenida` (`fecha_inicio`, `fecha_registro`) y en `Usuario` (mapear `fecha_inicio` en identidad).
- **Elegibilidad de una tenida para un hermano:** `claveTenida(t.fecha) >= claveInicio(h)`, comparando
  claves `AAAAMMDD`. La fecha de la tenida se lee en base **local** (mismo criterio que el calendario,
  la tenida se guarda a mediodía local); la fecha de ingreso se parsea del texto `YYYY-MM-DD` (sin
  desfase horario).
- **% real:** por hermano, `presentes / tenidas elegibles`. El promedio de la logia es el promedio de
  esos %.
- **Matriz:** columnas = tenidas ascendentes (encabezado día/mes, título en `title`); celdas ✓/vacía/
  "–" (antes del ingreso). Columna final con el % y botón de reporte por hermano. `overflow-x-auto`.
- **Fecha de ingreso en `/admin`:** control en `GestionUsuario` que llama `adminSetFechaIngreso` →
  `set_inicio_capita`. La autorización vive en la RPC (no se amplía ninguna RLS).
- **Reportes:** vista imprimible (`window.print`) con encabezado logia/oriente y % de la logia,
  reutilizando el patrón de Tesorería/Beneficencia. Requiere cargar nombre/oriente de la logia en la página.

## Risks / Trade-offs

- **Matriz ancha** con muchas tenidas → scroll horizontal; hermano fijo (`sticky left-0`).
- **Zona horaria** en fechas → claves `AAAAMMDD` desde base local (tenida) y texto (ingreso) evitan el
  corrimiento de día.
- **Doble lugar para la fecha de ingreso** (admin y tesorería) → es el mismo campo; se documenta que el
  secretario es el responsable.

## Migration Plan

1. `lib/data/identidad.ts`: mapear `fecha_inicio`; `adminSetFechaIngreso`. `admin/AdminClient.tsx`: control.
2. `lib/data/tenidas.ts`: `MiembroTenida` + select con fechas. `tenidas/page.tsx`: cargar logia.
3. `TenidasClient.tsx`: elegibilidad, `statsDe`, matriz y reportes.
4. Validar (ver tasks): % real; "–" antes del ingreso; reportes por hermano y general; el secretario
   fija la fecha; typecheck/lint/encoding/build.
5. Rollback: revertir rama (sin cambios de esquema).

## Open Questions

- ¿Limitar la matriz al año en foco cuando haya muchas tenidas? (Propuesta: mostrar todas con scroll; revisar a escala.)
- ¿Quitar del todo la edición de la fecha desde Tesorería? (Propuesta: conservarla; es el mismo campo.)
