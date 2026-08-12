-- Tesorería: el SECRETARIO pasa a SOLO LECTURA. Puede ver y descargar reportes, pero NO escribir
-- (movimientos de caja, cargos, configuración de cápitas, pagos, ni fijar el inicio de cápita).
-- Se retira 'secretario' de las políticas de ESCRITURA y del RPC set_inicio_capita, conservando su
-- acceso de LECTURA. La escritura queda en tesorero / master. El bloqueo es en el SERVIDOR (RLS),
-- no solo en la UI.
--
-- ROLLBACK (manual): recrear cada *_write/_rw con el predicado previo que incluía 'secretario', y
-- restaurar el guard del RPC a ('tesorero','secretario','master').

-- ── movimientos ─────────────────────────────────────────────────────────────
-- Tenía una sola política FOR ALL (movimientos_rw) que daba lectura Y escritura al secretario.
-- Se separa: lectura (incluye secretario) + escritura (solo tesorero/master).
drop policy if exists movimientos_rw on movimientos;

create policy movimientos_read on movimientos for select using (
  (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any (array['tesorero'::rol_t, 'secretario'::rol_t]) and logia_id = (select mi_logia()))
);

create policy movimientos_write on movimientos for all
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  );

-- ── cargos ──────────────────────────────────────────────────────────────────
-- cargos_read ya cubre al secretario; solo se restringe la escritura a tesorero/master.
drop policy if exists cargos_write on cargos;
create policy cargos_write on cargos for all
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  );

-- ── config_capitas ──────────────────────────────────────────────────────────
-- capita_read (por logia) ya cubre al secretario.
drop policy if exists capita_write on config_capitas;
create policy capita_write on config_capitas for all
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  );

-- ── pagos ───────────────────────────────────────────────────────────────────
-- pagos_read ya cubre al secretario.
drop policy if exists pagos_write on pagos;
create policy pagos_write on pagos for all
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and exists (
      select 1 from perfiles p where p.id = pagos.usuario_id and p.logia_id = (select mi_logia())))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'tesorero'::rol_t and exists (
      select 1 from perfiles p where p.id = pagos.usuario_id and p.logia_id = (select mi_logia())))
  );

-- ── RPC set_inicio_capita: quitar 'secretario' del guard ────────────────────
create or replace function set_inicio_capita(p_usuario uuid, p_fecha date)
  returns void language plpgsql security definer set search_path = public as $$
begin
  if not (
    mi_rol() in ('tesorero','master')
    and exists (
      select 1 from perfiles p
      where p.id = p_usuario and (p.logia_id = mi_logia() or mi_rol() = 'master')
    )
  ) then
    raise exception 'No autorizado';
  end if;
  update perfiles set fecha_inicio = p_fecha where id = p_usuario;
end $$;
