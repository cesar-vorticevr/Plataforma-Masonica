## Why

Hoy Trabajos solo permite subir y descargar. Falta que el **autor** pueda **editar/eliminar** el suyo,
**previsualizar** el archivo dentro de la plataforma, y que los hermanos con acceso puedan **comentar**
y **calificar** el trabajo (1–5 estrellas, una por hermano) con **promedio** tipo reseña. Además, al
abrir un mensaje del buzón la **notificación** debe limpiarse.

Fase del roadmap: **Fase 3 (Comunicación).** Respeta la visibilidad por cámara existente.

## What Changes

- **Editar / eliminar el propio trabajo:** RLS de `update`/`delete` para el autor (`usuario_id =
  auth.uid()`), storage delete del autor, y UI (Editar/Eliminar) visible solo para el autor.
- **Previsualización:** los **PDF** se muestran embebidos dentro de la plataforma (enlace firmado); los
  **Word** no tienen visor offline y se ofrecen para descarga.
- **Comentarios:** tabla `trabajo_comentarios` visible para quien puede ver el trabajo; cada hermano
  comenta y puede borrar su propio comentario.
- **Calificaciones (reseña):** tabla `trabajo_calificaciones` con **1–5 estrellas, una por hermano**
  (clave `(trabajo_id, usuario_id)`); se muestra el **promedio** y la **cantidad**; el hermano puede
  actualizar su propia calificación.
- **Notificación del buzón:** al abrir un hilo se marca leído y se **actualiza el badge** del menú.

## Capabilities

### Modified Capabilities
- `trabajos`: edición/eliminación por el autor, previsualización de PDF, comentarios y calificaciones
  (promedio y conteo) con visibilidad heredada de la cámara.

## Impact

- **Base de datos:** RLS `trabajos_update`/`trabajos_delete` + storage delete; tablas
  `trabajo_comentarios` y `trabajo_calificaciones` con RLS heredada de la visibilidad del trabajo.
- **Código:** `lib/types.ts` (+tipos), `lib/data/trabajos.ts` (editar/eliminar/comentarios/calificar),
  `app/(app)/trabajos/*` (detalle con preview, comentarios, estrellas, editar/eliminar);
  `buzon/BuzonClient` y `correspondencia/CorrespondenciaClient` disparan el evento de badge al marcar leído.
- **Seguridad:** comentarios/calificaciones solo sobre trabajos **visibles** (EXISTS respeta la RLS de
  `trabajos`); editar/eliminar/comentar/calificar acotado al **autor** correspondiente.

## Non-goals

- Visor de Word dentro de la plataforma (sin servicio externo; se descarga).
- Reemplazar el archivo al editar (se elimina y se vuelve a subir).
- Notificaciones por correo/push (solo badge en la app).
