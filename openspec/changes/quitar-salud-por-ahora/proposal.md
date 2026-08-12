## Why

Por decisión de producto, el módulo de **Salud** se retira de la app **por ahora**. Es una desactivación
**temporal y reversible**: no se borra su código, sus rutas ni sus datos (tablas `evaluaciones_salud`,
`consentimientos`, `lib/health.ts`, `lib/data/salud*`, `app/(app)/salud/*` se conservan intactos).

## What Changes

- **Navegación:** se quita el ítem **Salud** del menú (`components/layout/nav.ts`). La ruta `/salud`
  sigue existiendo pero queda **sin enlaces** en la app.
- **Dashboard:** se retira la tarjeta "Salud", el acceso rápido "Evaluar mi salud" y la mención a Salud
  en el aviso de validación pendiente (el hermano pendiente solo llena **Generales**).
- **Estadísticas:** deja de mostrar el agregado de salud; queda como **agregado por logia de cápitas y
  asistencia** (retitulada "Estadísticas"). Al perder el contenido de salud, el módulo pasa a ser solo
  para **administradores globales** (`show: esGlobal`), que es el alcance del agregado multi-logia.

## Capabilities

### Modified Capabilities
- `app-runtime` (navegación/entradas): se oculta Salud del menú, el dashboard y las estadísticas, sin
  eliminar el módulo.

## Impact

- **Código:** `components/layout/nav.ts`, `app/(app)/dashboard/page.tsx`,
  `app/(app)/estadisticas/page.tsx` y `EstadisticasClient.tsx`.
- **Sin cambios de base de datos.** Nada se elimina; reactivar Salud es revertir estos cambios de UI.

## Non-goals

- Borrar el módulo de Salud, sus rutas, componentes, lógica (`lib/health.ts`) o tablas.
- Bloquear el acceso directo por URL a `/salud` (la ruta sigue funcionando; solo se ocultó del menú).
- Tocar el aviso de privacidad ni la copy de la landing.
