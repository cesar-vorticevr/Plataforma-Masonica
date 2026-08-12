-- ====================================================================
-- Trabajos: el AUTOR puede editar/eliminar el suyo; y comentarios + calificaciones (1–5 estrellas,
-- una por hermano) tipo reseña, visibles para quienes pueden ver el trabajo (misma logia + cámara).
-- ====================================================================

-- ---------- 1) Editar / eliminar el propio trabajo ----------
-- (trabajos_read ya existe; el INSERT ya exige usuario_id = auth.uid() y nivel de cámara.)
drop policy if exists trabajos_update on trabajos;
create policy trabajos_update on trabajos for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and nivel(camara) <= nivel((select mi_grado())));

drop policy if exists trabajos_delete on trabajos;
create policy trabajos_delete on trabajos for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- Storage: el autor puede borrar sus archivos.
drop policy if exists trabajos_obj_delete on storage.objects;
create policy trabajos_obj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'trabajos' and exists (
    select 1 from trabajos t where t.id = (split_part(name, '/', 1))::uuid and t.usuario_id = (select auth.uid())
  ));

-- ---------- 2) Comentarios ----------
create table if not exists trabajo_comentarios (
  id           uuid primary key default gen_random_uuid(),
  trabajo_id   uuid not null references trabajos(id) on delete cascade,
  usuario_id   uuid not null references perfiles(id) on delete cascade,
  autor_nombre text,
  cuerpo       text not null,
  fecha        timestamptz default now()
);
create index if not exists trabajo_comentarios_trabajo_idx on trabajo_comentarios (trabajo_id);
alter table trabajo_comentarios enable row level security;

-- Leer: quien pueda ver el trabajo (EXISTS respeta la RLS de trabajos).
drop policy if exists tcoment_read on trabajo_comentarios;
create policy tcoment_read on trabajo_comentarios for select to authenticated using (
  exists (select 1 from trabajos t where t.id = trabajo_id)
);
-- Comentar: el autor del comentario, sobre un trabajo que puede ver.
drop policy if exists tcoment_insert on trabajo_comentarios;
create policy tcoment_insert on trabajo_comentarios for insert to authenticated with check (
  usuario_id = (select auth.uid()) and exists (select 1 from trabajos t where t.id = trabajo_id)
);
-- Borrar el propio comentario.
drop policy if exists tcoment_delete on trabajo_comentarios;
create policy tcoment_delete on trabajo_comentarios for delete to authenticated using (
  usuario_id = (select auth.uid())
);
grant select, insert, delete on trabajo_comentarios to authenticated;

-- ---------- 3) Calificaciones (1–5, una por hermano) ----------
create table if not exists trabajo_calificaciones (
  trabajo_id uuid not null references trabajos(id) on delete cascade,
  usuario_id uuid not null references perfiles(id) on delete cascade,
  estrellas  int not null check (estrellas between 1 and 5),
  fecha      timestamptz default now(),
  primary key (trabajo_id, usuario_id)
);
alter table trabajo_calificaciones enable row level security;

drop policy if exists tcalif_read on trabajo_calificaciones;
create policy tcalif_read on trabajo_calificaciones for select to authenticated using (
  exists (select 1 from trabajos t where t.id = trabajo_id)
);
-- Calificar/actualizar SOLO la propia calificación, sobre un trabajo visible.
drop policy if exists tcalif_write on trabajo_calificaciones;
create policy tcalif_write on trabajo_calificaciones for all to authenticated
  using (usuario_id = (select auth.uid()) and exists (select 1 from trabajos t where t.id = trabajo_id))
  with check (usuario_id = (select auth.uid()) and exists (select 1 from trabajos t where t.id = trabajo_id));
grant select, insert, update, delete on trabajo_calificaciones to authenticated;
