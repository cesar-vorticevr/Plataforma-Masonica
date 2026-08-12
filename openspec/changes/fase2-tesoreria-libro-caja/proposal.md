## Why

Hoy la **Tesorería** es *solo cápitas*: una matriz hermano × mes con casillas de pagado, el monto de
la cápita por logia y el % de cumplimiento. El tesorero **no** puede llevar el flujo de efectivo real
de la logia: registrar ingresos y egresos con fecha, conocer el **saldo en tiempo real**, cargar a un
hermano conceptos como **Aumento de Salario** o **Exaltación**, ni emitir un **estado de cuenta** del
taller descargable. Este cambio amplía la Tesorería a un libro de caja completo, conservando el modelo
de cápitas ya cableado.

Fase del roadmap: **Fase 2 (Administración), corte 2 de Tesorería.** Toca **datos administrativos** y
**permisos** (rol tesorero). No toca datos de salud. Decisión abierta §11: reglas de cápita — se
respeta el modelo actual (mensual, desde la fecha de inicio del hermano) y se añade el flujo de caja
sobre él, sin cobranza en línea.

## What Changes

- **Libro de caja (flujo de efectivo):** nueva tabla `movimientos` (ingreso/egreso) con **fecha**,
  **concepto**, **monto** y **folio**. El folio es opcional; cuando no se captura, la UI lo muestra
  como `---`. El **saldo de la logia** se calcula en tiempo real = Σ ingresos − Σ egresos.
- **Cargos por hermano:** nueva tabla `cargos` — el tesorero carga a un hermano un concepto
  (**Aumento de Salario**, **Exaltación**, **Documento**, **Otro**) con **monto**, **fecha** y
  **folio**. Un cargo nace `pendiente`; al **pagarse** pasa a `pagado` (con fecha de pago) y cuenta
  como ingreso en el estado de cuenta y en el saldo.
- **Sección de cápitas:** se conserva la matriz existente (`config_capitas` + `pagos`), mostrando cada
  cápita **con el nombre registrado del hermano**. Las cápitas pagadas cuentan como ingreso en el
  estado de cuenta.
- **Estado de cuenta por logia:** vista cronológica que **une** movimientos + cápitas pagadas + cargos
  pagados, con saldo acumulado, **filtrable por mes** y a la fecha, siempre actualizada, y
  **descargable en PDF** (vista imprimible → Guardar como PDF).
- **Migración** en `supabase/migrations/`: tablas `movimientos` y `cargos` con **RLS por logia**
  (tesorero/secretario/master de su logia; el hermano lee sus propios cargos; Gran Secretario NO ve el
  detalle, igual que las cápitas). Índices por `logia_id`/`fecha`/`usuario_id`.
- **Tipos y datos:** `lib/types.ts` (nuevos `Movimiento`, `Cargo` y labels), helper puro
  `lib/tesoreria-estado.ts` (unir/saldo/filtrar por mes) y ampliación de `lib/data/tesoreria.ts`.
- **UI:** `TesoreriaClient` pasa a una vista por secciones (Resumen · Libro de caja · Cápitas ·
  Cargos · Estado de cuenta) reutilizando los primitivos de `components/ui` y los tokens de
  `DESIGN.md`. **Cumple `DESIGN.md` tal cual** (no requiere evolucionar el sistema de diseño).

## Capabilities

### Modified Capabilities
- `tesoreria`: se amplía de gestión de cápitas a **tesorería de la logia**: libro de caja
  (ingresos/egresos con fecha, folio y saldo en tiempo real), cargos por hermano (Aumento de Salario,
  Exaltación y otros con monto/concepto/fecha/folio) y estado de cuenta mensual descargable en PDF.
  Se conserva la matriz de cápitas existente.

## Impact

- **Base de datos:** migración — nuevas tablas `movimientos` y `cargos`, su RLS por logia e índices.
  `config_capitas`/`pagos` y su RLS **no cambian**.
- **Código:** `lib/types.ts` (+tipos), **nuevo** `lib/tesoreria-estado.ts`, ampliación de
  `lib/data/tesoreria.ts`, `app/(app)/tesoreria/page.tsx` (carga movimientos + cargos) y
  `app/(app)/tesoreria/TesoreriaClient.tsx` (secciones + PDF).
- **Seguridad:** tesorero/secretario operan solo sobre **su** logia (RLS de las tres tablas); el
  hermano solo ve **sus propios** cargos; el Gran Secretario NO ve el detalle (agregado en otra fase).
- **Permisos UI:** el acceso a `/tesoreria` no cambia (tesorero/secretario/master); `lib/roles.ts` y
  `nav.ts` ya lo contemplan.

## Non-goals

- **Cobranza / pasarela de pagos en línea** (fuera de alcance del proyecto).
- **Conciliación bancaria** o categorías contables formales (catálogo de cuentas, partida doble).
- **Reportes agregados multi-logia** para el Gran Secretario (se hará junto con el resto de estadísticas administrativas).
- **Adeudos históricos** de cápitas previos al inicio del hermano (el modelo cuenta desde la fecha de inicio, sin cambios).
- **Generación de PDF en el servidor** (v1 usa vista imprimible → Guardar como PDF del navegador; sin nueva dependencia).
