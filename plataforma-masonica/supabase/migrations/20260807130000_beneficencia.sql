-- ====================================================================
-- Beneficencia · fondo administrado por el Hospitalario, separado de la tesorería.
-- Ingresos SIEMPRE ligados a una tenida (Saco de beneficencia); egresos sin tenida.
-- RLS por logia: hospitalario/master editan; el secretario SOLO lee (como ve la tesorería).
-- ====================================================================

create table if not exists beneficencia (
  id             uuid primary key default gen_random_uuid(),
  logia_id       uuid not null references logias(id) on delete cascade,
  tipo           text not null check (tipo in ('ingreso','egreso')),
  fecha          date not null,
  concepto       text not null,
  monto          numeric not null check (monto >= 0),
  folio          text,                                   -- null/'' => la UI muestra '---'
  tenida_id      uuid references tenidas(id) on delete cascade,
  registrado_por uuid references perfiles(id),
  created_at     timestamptz default now(),
  -- Ingreso: SIEMPRE con tenida (Saco de beneficencia). Egreso: sin tenida.
  constraint beneficencia_tenida_chk check (
    (tipo = 'ingreso' and tenida_id is not null) or (tipo = 'egreso' and tenida_id is null)
  )
);
create index if not exists beneficencia_logia_fecha_idx on beneficencia (logia_id, fecha);

alter table beneficencia enable row level security;

-- Lectura: master; hospitalario y secretario de la logia (el secretario ve pero no edita).
drop policy if exists beneficencia_read on beneficencia;
create policy beneficencia_read on beneficencia for select to authenticated using (
  (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any(array['hospitalario','secretario']::rol_t[]) and logia_id = (select mi_logia()))
);

-- Escritura: master o hospitalario de la logia. El secretario queda EXCLUIDO (solo lectura).
drop policy if exists beneficencia_write on beneficencia;
create policy beneficencia_write on beneficencia for all to authenticated
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'hospitalario'::rol_t and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = 'hospitalario'::rol_t and logia_id = (select mi_logia()))
  );

grant select, insert, update, delete on beneficencia to authenticated;
