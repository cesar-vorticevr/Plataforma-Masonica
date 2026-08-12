-- Permisos del rol venerable_maestro: LECTURA de todo lo de su logia + poder ser asignado por el
-- secretario. NO se le da ninguna escritura (no entra en es_admin() ni en ninguna policy de escritura).
--
-- 1) El secretario puede ASIGNAR el rol (se añade 'venerable_maestro' al WITH CHECK de perfiles_admin).
-- 2) Se abre la LECTURA del VM (acotada a su logia) en las tablas que gatean por rol:
--    perfiles, asistencias, beneficencia, pagos, cargos, movimientos.
--    (config_capitas y tenidas ya permiten leer a cualquier miembro de la logia.)

-- ── 1) Asignación por el secretario ─────────────────────────────────────────
drop policy if exists perfiles_admin on perfiles;
create policy perfiles_admin on perfiles for update
  using (
    (select es_global()) or ((select es_admin()) and logia_id = (select mi_logia()))
  )
  with check (
    (select es_global())
    or ((select es_admin()) and logia_id = (select mi_logia())
        and rol = any (array['hermano', 'tesorero', 'hospitalario', 'venerable_maestro']::rol_t[]))
  );

-- ── 2) Lecturas del VM (acotadas a su logia) ────────────────────────────────

-- perfiles: el VM lee los perfiles de su logia (directorio, generales, listados).
drop policy if exists perfiles_self on perfiles;
create policy perfiles_self on perfiles for select using (
  id = (select auth.uid())
  or (select es_global())
  or ((select es_admin()) and logia_id = (select mi_logia()))
  or ((select mi_rol()) = 'tesorero'::rol_t and logia_id = (select mi_logia()))
  or ((select mi_rol()) = 'venerable_maestro'::rol_t and logia_id = (select mi_logia()))
);

-- asistencias: el VM lee las asistencias de las tenidas de su logia.
drop policy if exists asis_read on asistencias;
create policy asis_read on asistencias for select using (
  ((usuario_id = (select auth.uid())) and (select mi_estado()) = 'validado'::estado_t)
  or (select es_global())
  or ((select es_admin()) and exists (select 1 from tenidas t where t.id = asistencias.tenida_id and t.logia_id = (select mi_logia())))
  or ((select mi_rol()) = 'venerable_maestro'::rol_t and exists (select 1 from tenidas t where t.id = asistencias.tenida_id and t.logia_id = (select mi_logia())))
);

-- beneficencia: el VM lee el fondo de su logia (reportes).
drop policy if exists beneficencia_read on beneficencia;
create policy beneficencia_read on beneficencia for select using (
  (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any (array['hospitalario', 'secretario', 'venerable_maestro']::rol_t[]) and logia_id = (select mi_logia()))
);

-- pagos: el VM lee los pagos de los hermanos de su logia (reportes de cápitas).
drop policy if exists pagos_read on pagos;
create policy pagos_read on pagos for select using (
  ((usuario_id = (select auth.uid())) and (select mi_estado()) = 'validado'::estado_t)
  or (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any (array['tesorero', 'secretario', 'venerable_maestro']::rol_t[])
      and exists (select 1 from perfiles p where p.id = pagos.usuario_id and p.logia_id = (select mi_logia())))
);

-- cargos: el VM lee los cargos de su logia.
drop policy if exists cargos_read on cargos;
create policy cargos_read on cargos for select using (
  usuario_id = (select auth.uid())
  or (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any (array['tesorero', 'secretario', 'venerable_maestro']::rol_t[]) and logia_id = (select mi_logia()))
);

-- movimientos (libro de caja): el VM lee los movimientos de su logia.
drop policy if exists movimientos_read on movimientos;
create policy movimientos_read on movimientos for select using (
  (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any (array['tesorero', 'secretario', 'venerable_maestro']::rol_t[]) and logia_id = (select mi_logia()))
);
