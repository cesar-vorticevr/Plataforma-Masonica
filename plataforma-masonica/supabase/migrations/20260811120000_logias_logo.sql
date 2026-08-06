-- ====================================================================
-- Identidad de la logia: logo (para encabezar los reportes) y edición de oriente por el secretario.
-- El logo vive en un bucket PÚBLICO (se embebe en los PDF); lo sube el secretario de su logia o un
-- admin global. El secretario también puede fijar el oriente de SU logia.
-- ====================================================================

alter table logias add column if not exists logo_url text;   -- URL pública del logo en el bucket 'logos'

-- El secretario fija oriente y/o logo de SU logia; los admins globales, de cualquiera.
create or replace function set_logia_branding(p_logia uuid, p_oriente text, p_logo_url text)
  returns void language plpgsql security definer set search_path = public as $$
begin
  if not ((select es_global()) or ((select mi_rol()) = 'secretario'::rol_t and p_logia = (select mi_logia()))) then
    raise exception 'No autorizado';
  end if;
  update logias set
    oriente  = coalesce(nullif(btrim(p_oriente), ''), oriente),
    logo_url = coalesce(nullif(btrim(p_logo_url), ''), logo_url)
  where id = p_logia;
end $$;
revoke all on function set_logia_branding(uuid, text, text) from public, anon;
grant execute on function set_logia_branding(uuid, text, text) to authenticated;

-- Bucket PÚBLICO de logos (lectura pública; se embeben en los reportes).
insert into storage.buckets (id, name, public) values ('logos', 'logos', true) on conflict (id) do nothing;

-- Alta/actualización del logo: admin global, o secretario sobre la carpeta de SU logia (`${logiaId}/...`).
drop policy if exists logos_insert on storage.objects;
create policy logos_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'logos' and (
    (select es_global())
    or ((select mi_rol()) = 'secretario'::rol_t and (split_part(name, '/', 1))::uuid = (select mi_logia()))
  )
);
drop policy if exists logos_update on storage.objects;
create policy logos_update on storage.objects for update to authenticated using (
  bucket_id = 'logos' and (
    (select es_global())
    or ((select mi_rol()) = 'secretario'::rol_t and (split_part(name, '/', 1))::uuid = (select mi_logia()))
  )
);
