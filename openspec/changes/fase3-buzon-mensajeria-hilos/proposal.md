## Why

Hoy el **buzón** es un repositorio de documentos solo para administradores, y la **correspondencia**
(entre logias) no permite responder ni notifica. Se necesita que **cualquier hermano** pueda mandar
mensajes y documentos a **hermanos específicos de su misma logia** (útil para exhortos del
secretario/tesorero y para comunicación entre hermanos), con **hilos de respuesta**; que la
correspondencia entre logias también tenga **hilos**; y que ambos módulos muestren una **notificación**
de mensajes nuevos.

Fase del roadmap: **Fase 3 (Comunicación).** Toca permisos (buzón se abre a hermanos validados) y datos
personales (mensajería intra-logia). No toca datos de salud.

## What Changes

- **Buzón = mensajería dirigida intra-logia:** se reemplaza el repositorio de documentos por una tabla
  `buzon` de mensajes con **asunto, cuerpo, adjuntos, destinatarios (hermanos de la misma logia) e
  hilo**. Cualquier **hermano validado** puede escribir a hermanos específicos de **su** logia; el
  receptor puede **responder en el mismo hilo**. RLS: solo autor/destinatarios ven el mensaje.
- **Correspondencia con hilos:** columna `hilo_id`; el destinatario (otra logia) puede **responder** en
  el hilo (comunicación entre secretarías).
- **Notificaciones:** badge de **no leídos** en el menú para buzón y correspondencia (contadores por
  RPC), con el mismo patrón que Eventos/Mensajes.
- **Seguridad en el servidor:** el alta y el marcado de leído del buzón pasan por RPC `security
  definer` que validan **logia** y **participación en el hilo**; una RPC lista los hermanos de la logia
  (un hermano común no puede leer otros perfiles). Storage del buzón por **participante** (hereda la RLS
  de la fila).

## Capabilities

### Modified Capabilities
- `buzon`: de repositorio de documentos (admins) a **mensajería dirigida entre hermanos de la misma
  logia** con hilos, adjuntos y notificación de no leídos.
- `correspondencia`: se agregan **hilos de respuesta** y **notificación** de no leídas.

## Impact

- **Base de datos:** nueva tabla `buzon` (reemplaza `buzon_documentos`) + RLS + RPCs
  (`enviar_buzon`, `marcar_buzon_leido`, `contar_buzon_no_leidos`, `listar_hermanos_logia`); storage
  `buzon` por participante; `correspondencia.hilo_id` + RPC `contar_correspondencia_no_leidas`.
- **Código:** `lib/types.ts` (`BuzonMensaje`, `Correspondencia.hilo_id`), `lib/roles.ts` (buzón para
  hermanos validados), `lib/data/buzon.ts` (rewrite) y `correspondencia.ts` (responder + contador),
  `app/(app)/buzon/*` y `correspondencia/*` (hilos, responder), `components/layout/nav.ts` (badges).
- **Seguridad:** RLS por logia (autor/destinatarios); el Gran Secretario/otras logias no ven el buzón
  de una logia; el marcado de leído solo lo hace un destinatario.

## Non-goals

- Buzón entre logias distintas (eso es correspondencia).
- Adjuntos con antivirus/validación de contenido (fuera de alcance).
- Notificaciones push/email (solo badge en la app, como el resto).
