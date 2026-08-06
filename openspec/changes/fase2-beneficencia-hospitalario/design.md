## Context

Existe el rol `tesorero` (oficial acotado a su logia, con módulo propio) y el módulo de Tenidas
(secretario crea tenidas). El Hospitalario es análogo al tesorero pero para el **fondo de
beneficencia**, cuyos ingresos se originan en cada **tenida** (Saco de beneficencia). El secretario
debe poder **ver** ese fondo (como ve la tesorería) sin editarlo.

## Goals / Non-Goals

**Goals:** rol `hospitalario`; libro del fondo (ingresos por tenida, egresos, saldo); informe mensual
PDF; secretario/master en solo lectura; RLS por logia.
**Non-Goals:** fusionar con tesorería; cobranza en línea; agregados multi-logia; PDF server-side.

## Decisions

### Modelo de datos (delta)

**Postgres** — dos migraciones (agregar el valor de enum y usarlo deben ir en transacciones separadas):

```sql
-- Migración A (sola): nuevo valor de enum, committeado antes de usarse.
alter type rol_t add value if not exists 'hospitalario';

-- Migración B: tabla del fondo de beneficencia.
create table beneficencia (
  id uuid primary key default gen_random_uuid(),
  logia_id uuid not null references logias(id) on delete cascade,
  tipo text not null check (tipo in ('ingreso','egreso')),
  fecha date not null,
  concepto text not null,
  monto numeric not null check (monto >= 0),
  folio text,
  -- Ingreso: SIEMPRE ligado a una tenida (Saco de beneficencia). Egreso: sin tenida.
  tenida_id uuid references tenidas(id) on delete cascade,
  registrado_por uuid references perfiles(id),
  created_at timestamptz default now(),
  constraint beneficencia_tenida_chk check (
    (tipo = 'ingreso' and tenida_id is not null) or (tipo = 'egreso' and tenida_id is null)
  )
);
create index on beneficencia (logia_id, fecha);
```

**TypeScript (`lib/types.ts`):**

```ts
export type Rol = "master" | "gran_secretario" | "secretario" | "tesorero" | "hospitalario" | "hermano";
export interface BeneficenciaMovimiento {
  id: string; logia_id: string; tipo: TipoMovimiento; fecha: string; concepto: string;
  monto: number; folio: string | null; tenida_id: string | null;
  registrado_por?: string; created_at?: string;
}
// ROL_LABEL.hospitalario = "Hospitalario"
```

### Seguridad en el SERVIDOR (RLS)

El **secretario** solo LEE; el **hospitalario** (y master) LEE y ESCRIBE, acotado a su logia. Se logra
con una policy de SELECT (incluye secretario) y una policy ALL de escritura (excluye secretario). Se
envuelven `mi_rol()`/`mi_logia()` en `(select …)` por rendimiento.

```sql
alter table beneficencia enable row level security;

create policy beneficencia_read on beneficencia for select to authenticated using (
  (select mi_rol()) = 'master'::rol_t
  or ((select mi_rol()) = any(array['hospitalario','secretario']::rol_t[]) and logia_id = (select mi_logia()))
);
create policy beneficencia_write on beneficencia for all to authenticated
  using ((select mi_rol()) = 'master'::rol_t or ((select mi_rol()) = 'hospitalario'::rol_t and logia_id = (select mi_logia())))
  with check ((select mi_rol()) = 'master'::rol_t or ((select mi_rol()) = 'hospitalario'::rol_t and logia_id = (select mi_logia())));

grant select, insert, update, delete on beneficencia to authenticated;
```

Postgres combina policies por comando con OR: en SELECT aplican read+write → el secretario pasa por
read; en INSERT/UPDATE/DELETE solo aplica write → el secretario queda excluido.

### RBAC de UI (`lib/roles.ts`, `nav.ts`)

- `can.beneficencia = hospitalario | secretario | master` (ver el módulo).
- `accesoCompleto` incluye `hospitalario` (oficial, como el tesorero).
- Nav: item **Beneficencia** con `can.beneficencia`.
- El cliente decide **edición vs solo lectura** por `user.rol` (secretario = solo lectura; RLS lo respalda).
- Tesorería: incluir `hospitalario` en el filtro de miembros (paga cápitas como cualquier hermano).

### Datos y UI

- `lib/data/beneficencia.ts`: `listBeneficencia(sb, logiaId)`, `crearIngresoTenida(...)`,
  `crearEgreso(...)`, `eliminarBeneficencia(sb, id)`. Reutiliza `listTenidas` para el selector.
- `beneficencia/page.tsx`: carga movimientos + tenidas + logia (async, RLS por logia).
- `BeneficenciaClient`: pestañas **Resumen** (saldo del fondo), **Ingresos** (selector de tenida →
  fecha auto, concepto "Saco de beneficencia", monto, folio), **Egresos** (fecha, concepto, monto,
  folio), **Libro/Informe** (lista con saldo acumulado, selector de mes, botón **Descargar PDF**).
  Reutiliza `construirEstado`/`totales`/`filtrarPorMes`/`folioLabel` y primitivos de `DESIGN.md`.
  Para el secretario: sin formularios ni "Eliminar" (solo lectura).

## Risks / Trade-offs

- **`alter type ... add value` dentro de transacción:** por eso va en migración separada (A) antes de B.
- **Borrado de tenida con ingreso:** `on delete cascade` elimina su Saco asociado (edge case; documentado).
- **Secretario solo lectura:** garantizado por RLS (no solo UI); se prueba intento de escritura.
- **Fondos separados:** el saldo de beneficencia NO se mezcla con el de tesorería (evita confusión).
- **RLS por fila a escala:** `(select mi_rol()/mi_logia())` + índice por `logia_id`.

## Migration Plan

1. Rama; Supabase local. Migración A (`add value 'hospitalario'`) → `migration up`.
2. Migración B (tabla + RLS + índices) → `migration up` (no destructivo).
3. Tipos/roles/nav; `lib/data/beneficencia.ts`; página + cliente.
4. Usuario hospitalario de prueba en VITRIOL 45.
5. Validar (ver tasks): ingreso por tenida; egreso; saldo; informe mensual PDF; secretario ve pero no
   edita; aislamiento por logia; typecheck/lint/encoding/build.
6. Rollback: revertir rama; `drop table beneficencia`. (El valor de enum queda; es inocuo.)

## Open Questions

- ¿El hospitalario también debe **ver** la tesorería? (Propuesta: no; solo su fondo.)
- ¿Un egreso de beneficencia puede opcionalmente ligarse a una tenida? (Propuesta: no en v1; egreso sin tenida.)
- ¿El informe debe incluir el detalle de asistencia de la tenida del ingreso? (Propuesta: no; solo el monto del Saco.)
