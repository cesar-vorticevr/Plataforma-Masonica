-- ====================================================================
-- Tesorería · Libro de caja (ingresos/egresos) y cargos por hermano.
-- Amplía la tesorería (hoy solo cápitas: config_capitas + pagos) con el flujo de efectivo real.
-- RLS por logia espejando pagos: tesorero/secretario/master de su logia; el hermano lee sus cargos;
-- el Gran Secretario NO ve el detalle. Funciones por fila envueltas en (select ...) por rendimiento.
-- ====================================================================

-- ------------------------------- MOVIMIENTOS -------------------------------
-- Libro de caja: fuente de verdad de ingresos/egresos manuales de la logia.
create table if not exists movimientos (
  id             uuid primary key default gen_random_uuid(),
  logia_id       uuid not null references logias(id) on delete cascade,
  tipo           text not null check (tipo in ('ingreso','egreso')),
  fecha          date not null,
  concepto       text not null,
  monto          numeric not null check (monto >= 0),
  folio          text,                                   -- null/'' => la UI muestra '---'
  registrado_por uuid references perfiles(id),
  created_at     timestamptz default now()
);
create index if not exists movimientos_logia_fecha_idx on movimientos (logia_id, fecha);

-- --------------------------------- CARGOS ----------------------------------
-- Cargos por hermano; nacen 'pendiente'. Al pagarse cuentan como ingreso en el estado de cuenta.
create table if not exists cargos (
  id             uuid primary key default gen_random_uuid(),
  logia_id       uuid not null references logias(id) on delete cascade,
  usuario_id     uuid not null references perfiles(id) on delete cascade,
  categoria      text not null check (categoria in ('aumento_salario','exaltacion','documento','otro')),
  concepto       text not null,
  monto          numeric not null check (monto >= 0),
  fecha          date not null,
  folio          text,
  estado         text not null default 'pendiente' check (estado in ('pendiente','pagado')),
  fecha_pago     date,
  registrado_por uuid references perfiles(id),
  created_at     timestamptz default now()
);
create index if not exists cargos_logia_estado_idx on cargos (logia_id, estado);
create index if not exists cargos_usuario_idx on cargos (usuario_id);

-- ----------------------------------- RLS -----------------------------------
alter table movimientos enable row level security;
alter table cargos      enable row level security;

-- Movimientos: solo tesorero/secretario/master de la logia (lectura y escritura).
drop policy if exists movimientos_rw on movimientos;
create policy movimientos_rw on movimientos for all to authenticated
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = any(array['tesorero'::rol_t,'secretario'::rol_t]) and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = any(array['tesorero'::rol_t,'secretario'::rol_t]) and logia_id = (select mi_logia()))
  );

-- Cargos: el hermano LEE los suyos; tesorero/secretario/master de la logia leen y escriben.
drop policy if exists cargos_read on cargos;
create policy cargos_read on cargos for select to authenticated using (
  usuario_id = (select auth.uid())
  or (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any(array['tesorero'::rol_t,'secretario'::rol_t]) and logia_id = (select mi_logia()))
);
drop policy if exists cargos_write on cargos;
create policy cargos_write on cargos for all to authenticated
  using (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = any(array['tesorero'::rol_t,'secretario'::rol_t]) and logia_id = (select mi_logia()))
  )
  with check (
    (select mi_rol()) = 'master'::rol_t
    or ((select mi_rol()) = any(array['tesorero'::rol_t,'secretario'::rol_t]) and logia_id = (select mi_logia()))
  );

-- Grants para el Data API (la RLS de arriba controla qué filas).
grant select, insert, update, delete on movimientos to authenticated;
grant select, insert, update, delete on cargos      to authenticated;
