## 1. Migración (RLS + imagen) — skills supabase / supabase-postgres-best-practices

- [x] 1.1 `eventos.imagen_url text`.
- [x] 1.2 Reescribir `eventos_write`: secretario publica logia (su logia) o global como autor; edita/elimina lo suyo o lo de su logia; global admins todo.
- [x] 1.3 `migration up`; verificar columna y política.

## 2. Datos

- [x] 2.1 `lib/types.ts`: `Evento.imagen_url`.
- [x] 2.2 `lib/data/eventos.ts`: imagen en `addEvento`, `editarEvento`, `eliminarEvento`.

## 3. UI — skill impeccable (+ ui-ux-pro-max)

- [x] 3.1 Alta/edición con **alcance global** disponible para el secretario y **foto** del evento.
- [x] 3.2 Lista con **miniatura**, secciones **Próximos** / **Pasados** y etiqueta Próximo/Ya pasó.
- [x] 3.3 **Detalle** del evento (imagen grande, descripción, adjuntos) con **Editar/Eliminar** para quien puede.

## 4. Verificación

- [x] 4.1 Secretario publica global y de logia; edita y elimina lo suyo.
- [x] 4.2 Un no-admin no puede publicar; nadie edita/elimina un evento ajeno (RLS).
- [x] 4.3 Próximos/pasados se separan por fecha; miniatura y detalle muestran la foto.
- [x] 4.4 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
