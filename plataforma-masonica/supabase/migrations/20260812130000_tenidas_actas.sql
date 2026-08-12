-- Actas de las tenidas: cada tenida puede tener UN archivo de acta (PDF o Word), reemplazable.
-- La referencia (ruta + nombre original) se guarda en la propia tabla `tenidas` (reusa su RLS:
-- lectura por logia, escritura secretario/master). El archivo vive en un bucket PRIVADO `actas`,
-- con acceso por carpeta de logia (`${logia_id}/...`) vía URLs firmadas.
--
-- ROLLBACK (manual): drop policies actas_*; delete from storage.buckets where id='actas';
--   alter table tenidas drop column acta_path, drop column acta_nombre;

alter table tenidas add column if not exists acta_path   text;  -- ruta del objeto en el bucket 'actas'
alter table tenidas add column if not exists acta_nombre text;  -- nombre original del archivo (para descargar)

-- Bucket PRIVADO (las actas no son públicas; se descargan con URL firmada). Límite 15 MB.
insert into storage.buckets (id, name, public, file_size_limit)
values ('actas', 'actas', false, 15728640)
on conflict (id) do nothing;

-- Lectura/descarga: cualquier miembro de la logia (carpeta = su logia) o un admin global.
drop policy if exists actas_select on storage.objects;
create policy actas_select on storage.objects for select to authenticated using (
  bucket_id = 'actas' and (
    (select es_global()) or (split_part(name, '/', 1))::uuid = (select mi_logia())
  )
);

-- Alta / reemplazo / borrado: secretario sobre la carpeta de SU logia, o admin global.
drop policy if exists actas_insert on storage.objects;
create policy actas_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'actas' and (
    (select es_global()) or ((select mi_rol()) = 'secretario'::rol_t and (split_part(name, '/', 1))::uuid = (select mi_logia()))
  )
);
drop policy if exists actas_update on storage.objects;
create policy actas_update on storage.objects for update to authenticated using (
  bucket_id = 'actas' and (
    (select es_global()) or ((select mi_rol()) = 'secretario'::rol_t and (split_part(name, '/', 1))::uuid = (select mi_logia()))
  )
);
drop policy if exists actas_delete on storage.objects;
create policy actas_delete on storage.objects for delete to authenticated using (
  bucket_id = 'actas' and (
    (select es_global()) or ((select mi_rol()) = 'secretario'::rol_t and (split_part(name, '/', 1))::uuid = (select mi_logia()))
  )
);
