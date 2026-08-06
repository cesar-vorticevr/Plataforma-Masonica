## 1. Modelo de datos (Supabase + tipos)

- [x] 1.1 Crear migración `plataforma-masonica/supabase/migrations/20260721120000_tenidas_tipo_clase_camara.sql`: `alter table tenidas add column clase text` y `add column camara text`; backfill `clase='ordinaria'`, `camara='aprendiz'` en filas existentes; luego `set not null` y `add constraint` `CHECK (clase in ('ordinaria','extraordinaria'))` y `CHECK (camara in ('aprendiz','companero','maestro'))`. **La cámara se almacena como el GRADO del dominio (aprendiz/companero/maestro = 1ª/2ª/3ª), reutilizando el vocabulario existente en vez de un smallint 1/2/3.** NO tocar políticas RLS.
- [x] 1.2 Aplicar la migración en Supabase local (`db reset`) y verificar con `\d tenidas` que las columnas, `NOT NULL` y los `CHECK` existen; verificar que las tenidas previas quedaron en `ordinaria`/`aprendiz`.
- [x] 1.3 Extender `plataforma-masonica/lib/types.ts`: añadir `ClaseTenida`, campos `clase`/`camara` en `Tenida` (reutilizando el tipo `Camara` ya existente = grado), `CLASE_LABEL` y un nuevo `CAMARA_ORDINAL_LABEL` (aprendiz→"Primera Cámara", etc., distinto de `CAMARA_LABEL`/`GRADO_LABEL`). Confirmar sincronía TS↔SQL.

## 2. Capa de datos (lib/data/tenidas.ts)

- [x] 2.1 Ampliar la firma de `addTenida` para recibir `clase: ClaseTenida`, `camara: Camara` y `titulo: string` (título ya resuelto por el cliente); insertar `{ logia_id, clase, camara, fecha, titulo }` y seguir devolviendo `{ error }`.
- [x] 2.2 Confirmar que `listTenidas` (`select("*")`) devuelve `clase` y `camara`; ajustar el cast a `Tenida[]` si hiciera falta. `setAsistencia` no cambia.

## 3. Catálogo en el formulario de alta (TenidasClient.tsx)

- [x] 3.1 Añadir al estado `nueva` los campos `clase` (default `"ordinaria"`) y `camara` (default `"aprendiz"`); hacer el `titulo` opcional.
- [x] 3.2 Renderizar dos `<Select>` (clase con `CLASE_LABEL`; cámara con `CAMARA_ORDINAL_LABEL`, valores aprendiz/companero/maestro mostrados como Primera/Segunda/Tercera Cámara) y dejar el `Input` de título como opcional (placeholder "Título (opcional)").
- [x] 3.3 En `crear()`: calcular `tituloEfectivo = titulo.trim() || "${CLASE_LABEL[clase]} de ${CAMARA_ORDINAL_LABEL[camara]}"`; validar `logiaId` y `fecha` (título ya no es obligatorio); llamar a `addTenida(sb, logiaId, clase, camara, fechaISO, tituloEfectivo)`; conservar el manejo de error/estado de envío existente.

## 4. Cuadrícula mensual (TenidasClient.tsx)

- [x] 4.1 Añadir estado `mesSel`/`anioSel` (init = mes/año actuales) y utilidades de fecha para: filtrar tenidas del mes/año en foco, mapear `día → tenida`, y construir la matriz de semanas (semana inicia lunes; relleno del primer día). Derivar el "día" de cada tenida con las mismas utilidades de `lib/format` para evitar desfases de zona horaria.
- [x] 4.2 Reemplazar la lista de botones del panel "Calendario" por la cuadrícula 7×N: encabezado de días (Lun…Dom), celdas de día con marca visual cuando hay tenida y realce de la celda seleccionada / de hoy usando tokens existentes.
- [x] 4.3 Añadir el selector: dos `<Select>` (mes con `MESES`, año con rango actual-3…actual+1) + botones ‹ › que cambian de mes con carry de año.
- [x] 4.4 Interacción por celda: día con tenida → `setSel(tenida.id)`; día vacío → precargar `nueva.fecha` con la fecha ISO de ese día (dejar el formulario listo para escribir clase/cámara/título).
- [x] 4.5 Conservar intactas la gráfica "Tendencia de asistencia por mes" y el bloque "Asistencia por hermano".

## 5. Corrección al pasar lista (TenidasClient.tsx)

- [x] 5.1 En `marcar()`, tras un `setAsistencia` exitoso, hacer **solo** `router.refresh()` (sin `setSel(null)`), conservando la tenida seleccionada. Mantener el manejo de error existente.
- [x] 5.2 Confirmar que `crear()` sigue limpiando la selección tras el éxito (comportamiento actual) y que `refrescar()` (limpiar + refrescar) solo se usa en el flujo de alta.

## 6. Verificación

- [x] 6.1 Cumplimiento de `DESIGN.md`: solo primitivos existentes (`Card`, `PageTitle`, `Stat`, `Select`, `Button`, `Input`, `Empty`) y tokens existentes (`navy`/`royal`/`slate-*`); sin colores/fuentes/radios nuevos. Apoyarse en las skills **impeccable** + **ui-ux-pro-max**. Si algún estado de celda exigiera un token nuevo, actualizar `DESIGN.md` + `tailwind.config.ts`/`globals.css` en este mismo cambio.
- [x] 6.2 Prueba funcional (navegador, logueado): navegar meses con selector y flechas; ver tenidas marcadas en su día; clic en día con tenida abre "pasar lista"; clic en día vacío precarga la fecha; crear una tenida ordinaria/extraordinaria de 1ª/2ª/3ª cámara con y sin título libre (verificar autogenerado); **pasar lista a varios hermanos seguidos sin que se deseleccione la tenida**.
- [x] 6.3 Revisión de datos/RLS (Supabase local): confirmar que un secretario solo ve/crea tenidas de su logia (RLS intacta) y que las columnas nuevas se persisten con valores válidos; revisar que no se introdujeron índices/funciones por fila innecesarios (la RLS no cambió).
- [x] 6.4 `npm run typecheck`, `npm run lint` y `npm run check:encoding` (dentro de `plataforma-masonica/`) en verde.
