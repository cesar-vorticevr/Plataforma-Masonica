-- ====================================================================
-- Eventos: el secretario puede publicar para su logia O para todas las logias, y editar/eliminar sus
-- propios eventos (o los de su logia). Global admins: todo. Se agrega imagen del evento (miniatura).
-- ====================================================================

alter table eventos add column if not exists imagen_url text;   -- ruta en el bucket 'eventos'

drop policy if exists eventos_write on eventos;
create policy eventos_write on eventos for all to authenticated
  using (
    (select es_global())
    or ((select es_admin()) and (autor_id = (select auth.uid()) or logia_id = (select mi_logia())))
  )
  with check (
    (select es_global())
    or (
      (select es_admin()) and autor_id = (select auth.uid())
      and (alcance = 'global'::alcance_t or logia_id = (select mi_logia()))
    )
  );
