## Why

Eventos hoy limita al secretario a publicar solo para su logia, no permite editar/eliminar, no
distingue eventos próximos de pasados y no admite una foto. Se amplía para que el secretario publique
para su logia **o para todas**, pueda **editar/eliminar** lo suyo, se muestren los eventos como
**próximos** o **ya pasó** por fecha, y cada evento tenga **foto** (miniatura + detalle con imagen
grande e información ampliada).

Fase del roadmap: **Fase 3 (Comunicación).** Toca permisos (secretario global) y datos administrativos.

## What Changes

- **Alcance por el secretario:** el secretario SHALL poder publicar eventos de **su logia** o de
  **todas las logias**. RLS `eventos_write` reescrita: admin de logia como **autor** puede crear logia
  (su logia) o global; global admins todo.
- **Editar / eliminar:** el autor (o admin de su logia; global admins todo) puede editar y eliminar el
  evento. RLS `using` por autor/logia.
- **Próximos / pasados:** la vista separa **Próximos eventos** (orden por fecha ascendente) de **Eventos
  pasados**, con etiqueta "Próximo" / "Ya pasó" por fecha.
- **Foto del evento:** columna `imagen_url` (bucket `eventos`, privado, URL firmada). Miniatura en la
  tarjeta y **detalle** con imagen grande, descripción completa y adjuntos.

## Capabilities

### Modified Capabilities
- `eventos`: publicación por el secretario con alcance logia o global; edición/eliminación por el autor;
  vista de próximos/pasados; foto del evento (miniatura + detalle).

## Impact

- **Base de datos:** `eventos.imagen_url`; RLS `eventos_write` reescrita (secretario global + autoría).
- **Código:** `lib/types.ts` (`Evento.imagen_url`), `lib/data/eventos.ts` (imagen en alta, `editarEvento`,
  `eliminarEvento`), `app/(app)/eventos/*` (detalle, foto, próximos/pasados, editar/eliminar, alcance).
- **Seguridad:** el secretario solo publica como autor y (para logia) sobre su propia logia; solo edita/
  elimina lo suyo o lo de su logia; los hermanos validados leen global + su logia (RLS existente).

## Non-goals

- Optimización de imágenes con `next/image` (se usa `<img>` con URL firmada de bucket privado).
- Adjuntos nuevos al editar (se conservan; la edición cubre datos y reemplazo de foto).
- Recordatorios/notificaciones por correo (el badge de "no vistos" ya existe).
