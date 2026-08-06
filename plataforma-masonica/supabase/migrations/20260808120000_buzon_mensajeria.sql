-- ====================================================================
-- Buzón: de repositorio de documentos (solo admins) a MENSAJERÍA DIRIGIDA dentro de la logia.
-- Cualquier hermano validado envía mensajes/documentos a hermanos ESPECÍFICOS de SU MISMA logia,
-- con hilos de respuesta y adjuntos. La correspondencia sigue siendo entre logias (secretarías).
-- Además: hilos en correspondencia y contadores de no leídos para notificaciones.
-- ====================================================================

-- ---------- 1) Reemplazar el buzón anterior ----------
drop table if exists buzon_documentos cascade;   -- retira el modelo/políticas anteriores

create table buzon (
  id            uuid primary key default gen_random_uuid(),
  logia_id      uuid not null references logias(id) on delete cascade,
  hilo_id       uuid not null,                       -- id del mensaje raíz del hilo
  autor_id      uuid not null references perfiles(id) on delete cascade,
  destinatarios uuid[] not null default '{}',        -- hermanos de la misma logia
  asunto        text not null,
  cuerpo        text,
  adjuntos      jsonb not null default '[]'::jsonb,   -- [{nombre,tipo,ruta}]
  fecha         timestamptz default now(),
  leido_por     uuid[] not null default '{}'
);
create index on buzon (logia_id);
create index on buzon (hilo_id);

alter table buzon enable row level security;

-- Leer: solo el autor o un destinatario (por construcción, todos de la misma logia).
drop policy if exists buzon_read on buzon;
create policy buzon_read on buzon for select to authenticated using (
  autor_id = (select auth.uid()) or (select auth.uid()) = any(destinatarios)
);
-- La escritura y el marcado de leído pasan por RPC security definer (validan logia/hilo). Sin INSERT/UPDATE directo.
grant select on buzon to authenticated;

-- Enviar un mensaje (raíz si p_hilo es null, o respuesta en un hilo existente). El cliente genera p_id
-- (para poder subir adjuntos a `${p_id}/...`) y las rutas de p_adjuntos. Valida: emisor validado,
-- destinatarios de la MISMA logia, y —en respuestas— que el emisor participe del hilo.
create or replace function enviar_buzon(
  p_id uuid, p_hilo uuid, p_destinatarios uuid[], p_asunto text, p_cuerpo text, p_adjuntos jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_logia uuid := mi_logia();
begin
  if mi_estado() <> 'validado' then raise exception 'Solo hermanos validados pueden usar el buzón'; end if;
  if v_logia is null then raise exception 'Sin logia'; end if;
  if coalesce(array_length(p_destinatarios, 1), 0) = 0 then raise exception 'Indica al menos un destinatario'; end if;
  -- Todos los destinatarios deben pertenecer a mi logia.
  if exists (
    select 1 from unnest(p_destinatarios) as d(id)
    where d.id not in (select p.id from perfiles p where p.logia_id = v_logia)
  ) then raise exception 'Destinatario fuera de tu logia'; end if;
  -- En una respuesta, debo ser participante del hilo.
  if p_hilo is not null and not exists (
    select 1 from buzon b where b.hilo_id = p_hilo and (b.autor_id = v_uid or v_uid = any(b.destinatarios))
  ) then raise exception 'No autorizado en este hilo'; end if;

  insert into buzon (id, logia_id, hilo_id, autor_id, destinatarios, asunto, cuerpo, adjuntos, leido_por)
    values (p_id, v_logia, coalesce(p_hilo, p_id), v_uid, p_destinatarios, p_asunto, p_cuerpo,
            coalesce(p_adjuntos, '[]'::jsonb), array[v_uid]);
  return p_id;
end $$;
revoke all on function enviar_buzon(uuid, uuid, uuid[], text, text, jsonb) from public, anon;
grant execute on function enviar_buzon(uuid, uuid, uuid[], text, text, jsonb) to authenticated;

-- Marcar un mensaje como leído por el destinatario actual (append idempotente).
create or replace function marcar_buzon_leido(p_id uuid)
  returns void language plpgsql security definer set search_path = public as $$
begin
  update buzon
     set leido_por = (select array(select distinct e from unnest(coalesce(leido_por, '{}') || auth.uid()) e))
   where id = p_id and auth.uid() = any(destinatarios);
end $$;
revoke all on function marcar_buzon_leido(uuid) from public, anon;
grant execute on function marcar_buzon_leido(uuid) to authenticated;

-- Contador de mensajes de buzón no leídos (para el badge de notificación).
create or replace function contar_buzon_no_leidos()
  returns integer language sql security definer set search_path = public as $$
  select count(*)::int from buzon
   where auth.uid() = any(destinatarios) and not (auth.uid() = any(leido_por));
$$;
revoke all on function contar_buzon_no_leidos() from public, anon;
grant execute on function contar_buzon_no_leidos() to authenticated;

-- ---------- 2) Storage del buzón: acceso por PARTICIPANTE (hereda la RLS de la tabla) ----------
insert into storage.buckets (id, name, public) values ('buzon', 'buzon', false) on conflict (id) do nothing;

drop policy if exists buzon_obj_select on storage.objects;
drop policy if exists buzon_obj_insert on storage.objects;
drop policy if exists buzon_obj_delete on storage.objects;
-- El objeto vive bajo `${mensajeId}/...`; el EXISTS respeta buzon_read (autor/destinatario).
create policy buzon_obj_select on storage.objects for select to authenticated
  using (bucket_id = 'buzon' and exists (select 1 from buzon b where b.id = (split_part(name, '/', 1))::uuid));
-- Alta: solo el autor del mensaje puede subir sus adjuntos.
create policy buzon_obj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'buzon' and exists (
    select 1 from buzon b where b.id = (split_part(name, '/', 1))::uuid and b.autor_id = (select auth.uid())
  ));

-- ---------- 3) Correspondencia: hilos + contador de no leídas ----------
alter table correspondencia add column if not exists hilo_id uuid;
update correspondencia set hilo_id = id where hilo_id is null;

create or replace function contar_correspondencia_no_leidas()
  returns integer language sql security definer set search_path = public as $$
  select count(*)::int from correspondencia c
   where mi_logia() = any(c.destinatarios_logia_ids) and not (auth.uid() = any(coalesce(c.leido_por, '{}')));
$$;
revoke all on function contar_correspondencia_no_leidas() from public, anon;
grant execute on function contar_correspondencia_no_leidas() to authenticated;
