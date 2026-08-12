## 1. Fecha de ingreso por el secretario

- [x] 1.1 `lib/data/identidad.ts`: mapear `fecha_inicio` en el perfil y agregar `adminSetFechaIngreso` (RPC `set_inicio_capita`).
- [x] 1.2 `admin/AdminClient.tsx`: control "Fecha de ingreso a la logia" en la gestión del hermano.

## 2. Datos y carga

- [x] 2.1 `lib/data/tenidas.ts`: `MiembroTenida` con `fecha_inicio`/`fecha_registro`; `listMiembros` los selecciona.
- [x] 2.2 `tenidas/page.tsx`: cargar nombre/oriente de la logia y pasarlos al cliente.

## 3. Matriz, % real y reportes — skill impeccable (+ ui-ux-pro-max)

- [x] 3.1 `TenidasClient`: elegibilidad por ingreso; `statsDe` (elegibles/presentes/ausencias/%); % de logia = promedio.
- [x] 3.2 Matriz hermanos × tenidas (✓ / vacía / "–" antes del ingreso) con % por hermano y leyenda.
- [x] 3.3 Reporte **por hermano** (PDF): tenidas desde su ingreso con Presente/Ausente y %.
- [x] 3.4 Reporte **general** (PDF): por hermano tenidas/asistencias/ausencias/% y promedio de la logia.

## 4. Diseño (DESIGN.md)

- [x] 4.1 Primitivos/tokens existentes; estado con color+símbolo; responsive (scroll horizontal, hermano fijo).

## 5. Verificación

- [x] 5.1 El % real solo cuenta tenidas desde el ingreso; las anteriores muestran "–".
- [x] 5.2 El **secretario** fija la fecha de ingreso desde `/admin` (RPC 204, persiste).
- [x] 5.3 Reportes por hermano y general se descargan con encabezado y totales.
- [x] 5.4 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
