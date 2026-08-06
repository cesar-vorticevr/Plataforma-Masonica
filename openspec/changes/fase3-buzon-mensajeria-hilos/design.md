## Context

Buzón era `buzon_documentos` (admins) con bucket `buzon`. Correspondencia es entre logias con `leido_por`
y RPC `marcar_correspondencia_leida`; sin hilos. Los badges del menú siguen el patrón de Eventos/Mensajes
(contador vía consulta/RPC). Un hermano común NO puede leer otros perfiles (RLS `perfiles_self`).

## Decisions

### Datos (Postgres)

- **Tabla `buzon`** (reemplaza `buzon_documentos`): `id, logia_id, hilo_id, autor_id, destinatarios uuid[],
  asunto, cuerpo, adjuntos jsonb, fecha, leido_por uuid[]`. Índices por `logia_id` y `hilo_id`.
- **RLS `buzon_read`:** `autor_id = auth.uid() OR auth.uid() = any(destinatarios)`. Sin INSERT/UPDATE
  directo: se usan RPC `security definer`.
- **RPC `enviar_buzon(p_id, p_hilo, p_destinatarios, p_asunto, p_cuerpo, p_adjuntos)`:** valida emisor
  validado, destinatarios ⊆ mi logia, y —en respuestas— participación en el hilo; inserta con
  `logia_id = mi_logia()`, `hilo_id = coalesce(p_hilo, p_id)`, `leido_por = {emisor}`. El cliente genera
  `p_id` para poder subir adjuntos a `${p_id}/...`.
- **RPC `marcar_buzon_leido(p_id)`** (append idempotente, solo destinatario) y **`contar_buzon_no_leidos()`**.
- **RPC `listar_hermanos_logia()`** (`security definer`, solo `id,nombre` de mi logia validados) para el
  selector de destinatarios.
- **Storage `buzon`:** SELECT/INSERT sobre `storage.objects` con `exists(select 1 from buzon where id =
  split_part(name,'/',1)::uuid ...)`; hereda `buzon_read` (participante) e INSERT solo el autor.
- **Correspondencia:** `hilo_id uuid` (backfill = id); `responder` inserta con `hilo_id` del hilo y
  destino = logia de origen; **`contar_correspondencia_no_leidas()`**.

### TypeScript

`BuzonMensaje` (arriba) y `Correspondencia.hilo_id?`. `lib/roles.ts`: `can.buzonInterlogial =
accesoCompleto` (hermano validado); `correspondencia` sigue en administradores.

### UI

- **Buzón:** lista de **hilos** (asunto, participantes, no leídos, último) → detalle con todos los
  mensajes + caja de respuesta + adjuntos; al abrir un hilo se marcan leídos los pendientes. "Nuevo
  mensaje" elige destinatarios de la logia (RPC), asunto, cuerpo y adjuntos.
- **Correspondencia:** agrupada por hilo; botón **Responder** (a la logia de origen).
- **Notificación:** badges en `nav.ts` con los contadores RPC.
- Primitivos de `DESIGN.md` (Card, Modal, Badge, Button, Input, Textarea); descarga por URL firmada.

## Risks / Trade-offs

- **Fugas entre logias** → RPC valida destinatarios ⊆ mi logia; RLS de lectura por autor/destinatario;
  storage hereda la fila. Probado: enviar fuera de la logia → error.
- **Un hermano no ve otros perfiles** → RPC `listar_hermanos_logia` acotada (solo id/nombre de su logia).
- **Marcado de leído abierto** → RPC solo permite al destinatario y es idempotente.
- **Adjuntos**: mismo patrón probado de correspondencia/eventos (fila primero, luego subida).

## Migration Plan

1. Migración `buzon_mensajeria` (tabla, RLS, RPCs, storage, `correspondencia.hilo_id`) + `listar_hermanos_logia`.
2. Tipos/roles; `lib/data/buzon.ts` (rewrite) y `correspondencia.ts`.
3. UI de buzón (hilos) y correspondencia (responder); badges en nav.
4. Validar (ver tasks): envío dirigido, aislamiento por logia, no leídos, marcar leído, hilo de respuesta.
5. Rollback: revertir rama; `drop table buzon` (recrear `buzon_documentos` si se requiere el modelo previo).

## Open Questions

- ¿El buzón debe permitir mensajes a **toda** la logia (no solo específicos)? (Hoy: solo específicos, por decisión de producto.)
- ¿Notificaciones por correo/push? (Fuera de alcance; solo badge en la app.)
