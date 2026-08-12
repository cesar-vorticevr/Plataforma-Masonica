## Context

La Tesorería ya está cableada a Supabase para **cápitas**: `config_capitas` (monto por logia) y `pagos`
(hermano × año × mes, con `monto` y `pagado`), con RLS que acota a tesorero/secretario/master de la
logia y excluye al Gran Secretario del detalle. La lógica de cápitas es pura (`lib/capitas.ts`). Falta
todo el **flujo de efectivo**: no hay un libro de ingresos/egresos, ni saldo, ni cargos por hermano, ni
estado de cuenta. Este cambio agrega ese modelo **encima** del de cápitas, sin tocarlo.

## Goals / Non-Goals

**Goals:**
- Libro de caja por logia: ingresos/egresos con fecha, concepto, monto y folio; saldo en tiempo real.
- Cargos por hermano (Aumento de Salario, Exaltación, Documento, Otro) con monto/fecha/folio; pagarlos.
- Estado de cuenta que une caja + cápitas pagadas + cargos pagados, por mes y a la fecha, descargable en PDF.
- Todo con RLS por logia en el servidor; el hermano solo ve sus propios cargos.

**Non-Goals:**
- Cobranza en línea; conciliación bancaria/partida doble; reportes agregados multi-logia; PDF en servidor.

## Decisions

### Modelo de datos (delta)

**Postgres (`supabase/migrations/…_tesoreria_libro_caja.sql`):**

```sql
-- Libro de caja: fuente de verdad de ingresos/egresos manuales de la logia.
create table movimientos (
  id uuid primary key default gen_random_uuid(),
  logia_id uuid not null references logias(id) on delete cascade,
  tipo text not null check (tipo in ('ingreso','egreso')),
  fecha date not null,
  concepto text not null,
  monto numeric not null check (monto >= 0),
  folio text,                                   -- null/'' => la UI muestra '---'
  registrado_por uuid references perfiles(id),
  created_at timestamptz default now()
);
create index on movimientos (logia_id, fecha);

-- Cargos por hermano: nacen 'pendiente'; al pagarse cuentan como ingreso en el estado de cuenta.
create table cargos (
  id uuid primary key default gen_random_uuid(),
  logia_id uuid not null references logias(id) on delete cascade,
  usuario_id uuid not null references perfiles(id) on delete cascade,
  categoria text not null check (categoria in ('aumento_salario','exaltacion','documento','otro')),
  concepto text not null,
  monto numeric not null check (monto >= 0),
  fecha date not null,
  folio text,
  estado text not null default 'pendiente' check (estado in ('pendiente','pagado')),
  fecha_pago date,
  registrado_por uuid references perfiles(id),
  created_at timestamptz default now()
);
create index on cargos (logia_id, estado);
create index on cargos (usuario_id);
```

**TypeScript (`lib/types.ts`):**

```ts
export type TipoMovimiento = "ingreso" | "egreso";
export interface Movimiento {
  id: string; logia_id: string; tipo: TipoMovimiento; fecha: string;
  concepto: string; monto: number; folio: string | null;
  registrado_por?: string; created_at?: string;
}
export type CategoriaCargo = "aumento_salario" | "exaltacion" | "documento" | "otro";
export type EstadoCargo = "pendiente" | "pagado";
export interface Cargo {
  id: string; logia_id: string; usuario_id: string; categoria: CategoriaCargo;
  concepto: string; monto: number; fecha: string; folio: string | null;
  estado: EstadoCargo; fecha_pago: string | null; registrado_por?: string; created_at?: string;
}
export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento,string>;
export const CATEGORIA_CARGO_LABEL: Record<CategoriaCargo,string>; // Aumento de Salario, Exaltación, Documento, Otro
```

### Seguridad en el SERVIDOR (RLS)

Espeja el patrón de `pagos` (por logia, sin Gran Secretario). Se envuelven `mi_rol()`/`mi_logia()` en
subconsulta (`(select …)`) por rendimiento de RLS a escala (best-practices), apoyado por los índices.

```sql
alter table movimientos enable row level security;
alter table cargos      enable row level security;

-- Movimientos: solo tesorero/secretario/master de la logia (lectura y escritura).
create policy movimientos_rw on movimientos for all
  using (
    (select mi_rol()) = 'master'
    or ((select mi_rol()) in ('tesorero','secretario') and logia_id = (select mi_logia()))
  ) with check (
    (select mi_rol()) = 'master'
    or ((select mi_rol()) in ('tesorero','secretario') and logia_id = (select mi_logia()))
  );

-- Cargos: el hermano LEE los suyos; tesorero/secretario/master de la logia leen y escriben.
create policy cargos_read on cargos for select using (
  usuario_id = (select auth.uid())
  or (select mi_rol()) = 'master'
  or ((select mi_rol()) in ('tesorero','secretario') and logia_id = (select mi_logia()))
);
create policy cargos_write on cargos for all
  using (
    (select mi_rol()) = 'master'
    or ((select mi_rol()) in ('tesorero','secretario') and logia_id = (select mi_logia()))
  ) with check (
    (select mi_rol()) = 'master'
    or ((select mi_rol()) in ('tesorero','secretario') and logia_id = (select mi_logia()))
  );

grant select, insert, update, delete on movimientos, cargos to authenticated;
```

El `logia_id` en cada inserción lo fija el servidor de la app a partir de la **logia activa**
(`resolverLogiaActiva`), nunca el cliente arbitrariamente; la RLS lo respalda (with check).

### Estado de cuenta y saldo (helper puro `lib/tesoreria-estado.ts`)

Para no duplicar dinero, el estado de cuenta se compone de **tres fuentes disjuntas**:
1. `movimientos` (ingresos/egresos manuales),
2. `pagos` con `pagado = true` → ingreso "Cápita <Mes> <Año> — <Hermano>" (usa `pagos.monto`, fecha `fecha_registro`),
3. `cargos` con `estado = 'pagado'` → ingreso "<concepto> — <Hermano>" (fecha `fecha_pago`).

Un cargo pagado **no** genera además un `movimiento` (se cuenta desde `cargos`), evitando doble conteo.

```ts
export interface AsientoEstado { fecha: string; concepto: string; tipo: TipoMovimiento;
  monto: number; folio: string | null; origen: "caja"|"capita"|"cargo"; hermano?: string; saldo?: number }
export function construirEstado(movs, pagos, cargos, nombrePorId): AsientoEstado[]; // ordena por fecha, calcula saldo acumulado
export function saldoActual(asientos): number;                                       // Σ ingresos − Σ egresos
export function filtrarPorMes(asientos, anio, mes): AsientoEstado[];
export function folioLabel(folio: string | null): string;                           // folio?.trim() || "---"
```

### Datos (`lib/data/tesoreria.ts`, se conservan las firmas actuales)

`listMovimientos(sb, logiaId, {desde?, hasta?})`, `crearMovimiento(sb, m)`, `eliminarMovimiento(sb, id)`,
`listCargos(sb, logiaId)`, `crearCargo(sb, c)`, `pagarCargo(sb, id, fecha_pago, folio?)`,
`eliminarCargo(sb, id)`. Reutilizan el `SupabaseClient` por parámetro (patrón del módulo).

### UI (`TesoreriaClient`)

Vista por **secciones** con una barra de pestañas simple (botones; no hay primitivo Tabs):
**Resumen** (Stat: saldo actual, ingresos/egresos del mes, cumplimiento de cápitas) · **Libro de caja**
(alta ingreso/egreso + tabla) · **Cápitas** (la matriz actual, mostrando el **nombre registrado**) ·
**Cargos** (alta por hermano con catálogo de categoría + tabla con "Pagar") · **Estado de cuenta**
(selector de mes/"a la fecha", tabla con saldo acumulado, botón **Descargar PDF**).

- Primitivos de `DESIGN.md`: `Card`, `PageTitle`, `Stat`, `Button`, `Input`, `Select`, `Badge`, `Empty`,
  `Modal`; tabla con las clases ya usadas; tokens `navy`/`gold`/`slate`; `money`/`fecha` de `lib/format`.
- **Estado con redundancia** (no solo color): `Badge` con texto ("Pendiente"/"Pagado", "Ingreso"/"Egreso").
- **PDF sin dependencias:** el botón abre una ventana con el estado de cuenta en HTML + `@media print`
  y llama `print()`; el usuario elige "Guardar como PDF". Encabezado con logia, oriente, rango y saldo.
- No se introducen tokens nuevos; **no** se modifica `DESIGN.md` ni el tema.

## Risks / Trade-offs

- **Doble conteo** cápita/cargo/movimiento → se evita con fuentes disjuntas (un cargo pagado no crea movimiento).
- **RLS por logia mal gateada** → espejo exacto de `pagos`; se prueba acceso cruzado entre logias y lectura del hermano.
- **Rendimiento de RLS** (funciones por fila a escala) → `(select mi_rol()/mi_logia())` + índices por `logia_id`.
- **PDF vía print** → depende del navegador; aceptable en v1, sin nueva dependencia. Si luego se requiere PDF server-side, se aísla en el data layer.
- **`monto >= 0` y `tipo`/`categoria`/`estado` con CHECK** → validación de dominio en el servidor, no solo en la UI.

## Migration Plan

1. Rama; Supabase local; usar la logia VITRIOL 45 (tesorero Jorge, hermanos) y otra logia para aislamiento.
2. Migración: `movimientos`, `cargos`, RLS, índices, grants. `npx supabase migration up` (no destructivo).
3. `lib/types.ts` (+tipos/labels) y `lib/tesoreria-estado.ts` (puro).
4. Ampliar `lib/data/tesoreria.ts` (movimientos/cargos).
5. `tesoreria/page.tsx` (carga movimientos + cargos) y `TesoreriaClient` (secciones + PDF).
6. Validar (ver tasks): saldo en tiempo real; folio '---' por defecto; cargo pagado entra al estado de
   cuenta; estado por mes; aislamiento entre logias; hermano solo sus cargos; typecheck/lint/encoding/build.
7. Rollback: revertir rama (migración aditiva: `drop table movimientos, cargos`).

## Open Questions

- ¿La cápita pagada debe poder llevar folio propio? (Propuesta: no en v1; el folio vive en movimientos y cargos; la cápita usa '---'.)
- ¿El hermano debe **ver** su estado de cuenta personal? (Propuesta: fuera de v1; hoy solo lee sus cargos. Se puede añadir después.)
- ¿Egresos con adjunto/comprobante? (Propuesta: fuera de v1; se integraría con Storage como en otros módulos.)
