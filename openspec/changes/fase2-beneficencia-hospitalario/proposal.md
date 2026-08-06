## Why

La logia tiene un oficial —el **Hospitalario**— que administra la **beneficencia** (el "Saco de
beneficencia" que se recauda en cada tenida) de forma independiente a la tesorería. Hoy no existe ese
rol ni un módulo para su fondo. Se agrega el rol **hospitalario** y un módulo de **Beneficencia** con
su propio libro de ingresos/egresos y saldo, e informe mensual descargable en PDF.

Fase del roadmap: **Fase 2 (Administración).** Toca **datos administrativos** y **permisos** (nuevo
rol). No toca datos de salud. No es cobranza en línea.

## What Changes

- **Nuevo rol `hospitalario`** (enum `rol_t`, tipos TS, labels, RBAC de UI). Lo asigna el secretario/
  admin como al tesorero; acotado a su logia. Es un hermano con oficio: sigue apareciendo en cápitas.
- **Módulo Beneficencia** (`/beneficencia`): libro del fondo de beneficencia de la logia.
  - **Ingresos siempre por tenida:** el hospitalario selecciona una **tenida ya creada** por el
    secretario y captura el monto del **Saco de beneficencia** de ese día (concepto por defecto "Saco
    de beneficencia"; la fecha del ingreso es la de la tenida). Folio opcional (leyenda `---`).
  - **Egresos:** pagos/erogaciones con fecha, concepto, monto y folio (sin tenida).
  - **Saldo del fondo** en tiempo real = Σ ingresos − Σ egresos.
  - **Informe mensual** del fondo descargable en **PDF**.
- **Visibilidad:** el **secretario** (y master) **ve** los ingresos/egresos de beneficencia igual que
  la tesorería, pero **no puede editarlos**. El hospitalario edita solo los de su logia.
- **Migración:** valor de enum `hospitalario`; tabla `beneficencia` con **RLS por logia** (hospitalario/
  master editan; secretario solo lee) e índices.

## Capabilities

### New Capabilities
- `beneficencia`: fondo de beneficencia de la logia administrado por el hospitalario — ingresos por
  tenida (Saco de beneficencia), egresos, saldo del fondo e informe mensual en PDF; el secretario lo
  ve en solo lectura.

### Modified Capabilities
<!-- Se agrega el rol hospitalario al modelo de roles/permisos y se le incluye como miembro en cápitas. -->

## Impact

- **Base de datos:** valor de enum `rol_t = 'hospitalario'`; tabla `beneficencia` (+RLS, índices).
- **Código:** `lib/types.ts` (rol + tipo), `lib/roles.ts` (`can.beneficencia`, `accesoCompleto`),
  `components/layout/nav.ts` (item), **nuevos** `lib/data/beneficencia.ts`,
  `app/(app)/beneficencia/page.tsx` y `BeneficenciaClient.tsx`. Tesorería: incluir `hospitalario` en la
  lista de miembros/cápitas.
- **Seguridad:** RLS por logia; el secretario tiene **solo SELECT** sobre `beneficencia` (no escribe);
  el Gran Secretario no ve el detalle (como en tesorería).

## Non-goals

- Fusionar el fondo de beneficencia con el saldo de tesorería (son fondos separados).
- Cobranza en línea / conciliación bancaria.
- Informe agregado multi-logia para el Gran Secretario.
- PDF en el servidor (se usa vista imprimible del navegador, sin nueva dependencia).
