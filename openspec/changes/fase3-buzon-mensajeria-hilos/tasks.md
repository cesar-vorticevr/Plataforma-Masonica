## 1. Migración (esquema + RLS + RPC + storage) — skills supabase / supabase-postgres-best-practices

- [x] 1.1 Reemplazar `buzon_documentos` por tabla `buzon` (mensajes con hilo, destinatarios, adjuntos, leido_por) + índices.
- [x] 1.2 RLS `buzon_read` (autor/destinatarios). RPCs `enviar_buzon`, `marcar_buzon_leido`, `contar_buzon_no_leidos`.
- [x] 1.3 RPC `listar_hermanos_logia` (id/nombre de mi logia validados).
- [x] 1.4 Storage `buzon` por participante (hereda `buzon_read`; INSERT solo autor).
- [x] 1.5 `correspondencia.hilo_id` (backfill) + RPC `contar_correspondencia_no_leidas`.
- [x] 1.6 `migration up`; verificar tabla, policies y RPCs.

## 2. Tipos, roles y datos

- [x] 2.1 `lib/types.ts`: `BuzonMensaje`, `Correspondencia.hilo_id`.
- [x] 2.2 `lib/roles.ts`: buzón para hermanos validados (`accesoCompleto`).
- [x] 2.3 `lib/data/buzon.ts` (rewrite): list, enviar/responder, marcar leído, contar, hermanos, descarga.
- [x] 2.4 `lib/data/correspondencia.ts`: `responder`, `contarNoLeidas`, `hilo_id` en select/enviar.

## 3. UI — skill impeccable (+ ui-ux-pro-max)

- [x] 3.1 `buzon/page.tsx` + `BuzonClient`: hilos, redactar a hermanos de la logia, responder, adjuntos, marcar leído.
- [x] 3.2 `CorrespondenciaClient`: agrupar por hilo y responder a la logia de origen.

## 4. Notificaciones

- [x] 4.1 Badges de no leídos en `nav.ts` para buzón y correspondencia.

## 5. Verificación

- [x] 5.1 Envío dirigido a un hermano de la logia; el destinatario lo lee.
- [x] 5.2 **Aislamiento:** enviar a un id fuera de la logia → error; otra logia no ve el buzón.
- [x] 5.3 No leídos: contador sube al recibir, baja a 0 al marcar leído.
- [x] 5.4 Respuesta en el mismo hilo; ambos ven el hilo completo.
- [x] 5.5 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
