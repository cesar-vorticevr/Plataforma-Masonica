## 1. Migración (rol + tabla + RLS) — skills supabase / supabase-postgres-best-practices

- [x] 1.1 Migración A (sola): `alter type rol_t add value if not exists 'hospitalario'`. Aplicar antes de usarla.
- [x] 1.2 Migración B: tabla `beneficencia` (tipo ingreso/egreso CHECK, fecha, concepto, monto ≥ 0, folio, tenida_id, CHECK tenida solo en ingreso) + índice `(logia_id, fecha)`.
- [x] 1.3 RLS: `beneficencia_read` (master; hospitalario/secretario de su logia) y `beneficencia_write` ALL (master; hospitalario de su logia — secretario NO). `grant … to authenticated`.
- [x] 1.4 `migration up`; verificar enum, tabla, CHECKs, índice y policies con query de prueba.

## 2. Tipos, roles y navegación

- [x] 2.1 `lib/types.ts`: `Rol` + `hospitalario`, `ROL_LABEL.hospitalario = "Hospitalario"`, tipo `BeneficenciaMovimiento`.
- [x] 2.2 `lib/roles.ts`: `can.beneficencia` (hospitalario/secretario/master); `accesoCompleto` incluye hospitalario.
- [x] 2.3 `components/layout/nav.ts`: item **Beneficencia**.
- [x] 2.4 Tesorería: incluir `hospitalario` en el filtro de miembros/cápitas.

## 3. Datos y pantalla — skills impeccable (+ ui-ux-pro-max)

- [x] 3.1 `lib/data/beneficencia.ts`: `listBeneficencia`, `crearIngresoTenida`, `crearEgreso`, `eliminarBeneficencia`.
- [x] 3.2 `beneficencia/page.tsx`: carga movimientos + tenidas + logia (RLS por logia).
- [x] 3.3 `BeneficenciaClient`: Resumen (saldo del fondo), Ingresos (selector de tenida → fecha auto + "Saco de beneficencia"), Egresos, Libro/Informe con saldo acumulado y selector de mes + **Descargar PDF**.
- [x] 3.4 Modo **solo lectura** para el secretario (sin formularios ni eliminar); edición para hospitalario/master.

## 4. Diseño (DESIGN.md)

- [x] 4.1 Cumplir `DESIGN.md`: primitivos/tokens existentes; estado con color+texto (Badge Ingreso/Egreso); responsive; sin colores sueltos.

## 5. Verificación

- [x] 5.1 Usuario **hospitalario** de prueba en VITRIOL 45.
- [x] 5.2 Ingreso ligado a una tenida (Saco de beneficencia) persiste; el saldo del fondo se actualiza.
- [x] 5.3 Egreso persiste y reduce el saldo; folio vacío se muestra `---`.
- [x] 5.4 Informe mensual PDF con encabezado, movimientos del mes y totales.
- [x] 5.5 **RLS:** el secretario **lee** pero NO puede escribir; aislamiento entre logias; el hospitalario solo su logia.
- [x] 5.6 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde.
