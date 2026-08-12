## 1. Migración (RLS + tablas) — skills supabase / supabase-postgres-best-practices

- [x] 1.1 RLS `trabajos_update`/`trabajos_delete` (autor) + `trabajos_obj_delete` en storage (autor).
- [x] 1.2 Tabla `trabajo_comentarios` (RLS: leer si ve el trabajo; comentar/borrar el propio).
- [x] 1.3 Tabla `trabajo_calificaciones` (1–5, PK `(trabajo_id, usuario_id)`; RLS: propia y sobre trabajo visible).
- [x] 1.4 `migration up`; verificar tablas y policies.

## 2. Tipos y datos

- [x] 2.1 `lib/types.ts`: `TrabajoComentario`, `TrabajoCalificacion`.
- [x] 2.2 `lib/data/trabajos.ts`: `editarTrabajo`, `eliminarTrabajo`, comentarios (list/agregar/eliminar), `calificar` (upsert), listados.

## 3. UI — skill impeccable (+ ui-ux-pro-max)

- [x] 3.1 `trabajos/page.tsx`: cargar comentarios y calificaciones.
- [x] 3.2 `TrabajosClient`: detalle con **previsualización PDF** (Word → descarga), **editar/eliminar** propio.
- [x] 3.3 **Comentarios** (lista + alta + borrar propio) y **calificación** (estrellas, promedio y conteo tipo reseña).
- [x] 3.4 Buzón/Correspondencia: disparar el evento de badge al marcar leído (la notificación se limpia al abrir).

## 4. Verificación

- [x] 4.1 El autor edita y elimina su trabajo; otro hermano NO (RLS).
- [x] 4.2 Comentar y calificar; promedio y conteo correctos; una calificación por hermano (upsert).
- [x] 4.3 Previsualización de PDF embebida; Word ofrece descarga.
- [x] 4.4 El badge del buzón baja al abrir el mensaje.
- [x] 4.5 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
