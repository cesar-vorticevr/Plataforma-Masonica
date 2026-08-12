## 1. Ocultar Salud (reversible, sin borrar código ni datos)

- [x] 1.1 `nav.ts`: quitar el ítem "Salud"; `Estadísticas` pasa a `show: esGlobal`.
- [x] 1.2 `dashboard/page.tsx`: quitar tarjeta Salud, acceso rápido "Evaluar mi salud" y mención en el aviso de validación.
- [x] 1.3 `estadisticas/page.tsx` + `EstadisticasClient`: quitar el agregado de salud; conservar cápitas y asistencia; retitular "Estadísticas".

## 2. Verificación

- [x] 2.1 No queda ningún enlace visible a `/salud` en app/components.
- [x] 2.2 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
- [x] 2.3 El módulo `/salud`, `lib/health.ts`, `lib/data/salud*` y las tablas quedan intactos (reactivación = revertir).
