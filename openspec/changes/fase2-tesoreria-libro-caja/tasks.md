## 1. Preparación

- [x] 1.1 Rama desde `main`; Supabase local corriendo; logia VITRIOL 45 (tesorero + hermanos) y otra logia para probar aislamiento.

## 2. Migración (esquema + RLS) — skills `supabase` y `supabase-postgres-best-practices`

- [x] 2.1 Nueva migración `..._tesoreria_libro_caja.sql`: tabla `movimientos` (tipo ingreso/egreso con CHECK, fecha, concepto, monto ≥ 0 con CHECK, folio nullable, registrado_por, created_at) + índice `(logia_id, fecha)`.
- [x] 2.2 Tabla `cargos` (categoria con CHECK, concepto, monto ≥ 0, fecha, folio, estado pendiente/pagado con CHECK, fecha_pago, registrado_por) + índices `(logia_id, estado)` y `(usuario_id)`.
- [x] 2.3 RLS: `movimientos_rw` (master o tesorero/secretario de su logia, lectura+escritura); `cargos_read` (hermano ve los suyos + admins de la logia) y `cargos_write` (tesorero/secretario/master de la logia). Envolver `mi_rol()`/`mi_logia()` en `(select …)`. `grant … to authenticated`.
- [x] 2.4 `npx supabase migration up`; verificar tablas, CHECKs, índices y policies con query de prueba.

## 3. Tipos y lógica pura

- [x] 3.1 `lib/types.ts`: `Movimiento`, `TipoMovimiento`, `Cargo`, `CategoriaCargo`, `EstadoCargo` + `TIPO_MOVIMIENTO_LABEL`, `CATEGORIA_CARGO_LABEL`. Sincronizado con la migración.
- [x] 3.2 `lib/tesoreria-estado.ts` (puro): `construirEstado(movs, pagos, cargos, nombrePorId)` (une 3 fuentes disjuntas, ordena por fecha, saldo acumulado), `saldoActual`, `filtrarPorMes`, `folioLabel`.

## 4. Datos (Supabase) — conservar firmas del módulo

- [x] 4.1 `lib/data/tesoreria.ts`: `listMovimientos`, `crearMovimiento`, `eliminarMovimiento`, `listCargos`, `crearCargo`, `pagarCargo`, `eliminarCargo` (SupabaseClient por parámetro; `logia_id` desde la logia activa).

## 5. Pantalla — skills `impeccable` (+ `ui-ux-pro-max`)

- [x] 5.1 `tesoreria/page.tsx`: cargar también movimientos y cargos de la logia activa (async, RLS por logia).
- [x] 5.2 `TesoreriaClient`: pestañas Resumen · Libro de caja · Cápitas · Cargos · Estado de cuenta.
- [x] 5.3 Resumen: Stats de saldo actual, ingresos/egresos del mes y cumplimiento de cápitas.
- [x] 5.4 Libro de caja: alta de ingreso/egreso (fecha, concepto, monto, folio opcional → muestra `---`) + tabla ordenada por fecha con eliminar.
- [x] 5.5 Cápitas: conservar la matriz actual mostrando el **nombre registrado** de cada hermano.
- [x] 5.6 Cargos: alta por hermano (Select de categoría: Aumento de Salario / Exaltación / Documento / Otro; concepto, monto, fecha, folio) + tabla con Badge de estado y botón **Pagar** (fija fecha_pago).
- [x] 5.7 Estado de cuenta: selector mes / "a la fecha"; tabla cronológica con saldo acumulado; botón **Descargar PDF** (ventana imprimible + `print()`), con encabezado logia/oriente/rango/saldo.

## 6. Diseño (DESIGN.md)

- [x] 6.1 Verificar cumplimiento de `DESIGN.md`: solo tokens/primitivos existentes; estado comunicado con color+texto (Badge); sin colores hex sueltos, sin glassmorphism/glows. Responsive.

## 7. Validación

- [x] 7.1 Alta de ingreso y egreso persiste; el **saldo** se recalcula en tiempo real.
- [x] 7.2 Folio vacío se muestra como `---`; con folio capturado se muestra el folio.
- [x] 7.3 Crear un cargo (Aumento de Salario / Exaltación) a un hermano; aparece con su **nombre**; **Pagar** lo pasa a `pagado` y entra al estado de cuenta y al saldo.
- [x] 7.4 Estado de cuenta filtra por mes y "a la fecha", con saldo acumulado correcto (sin doble conteo cápita/cargo).
- [x] 7.5 Descargar PDF abre la vista imprimible con encabezado y totales.
- [x] 7.6 **Aislamiento (RLS):** un tesorero/secretario NO lee ni escribe movimientos/cargos de otra logia; un **hermano** solo ve **sus** cargos y no el libro de caja.
- [x] 7.7 `npm run typecheck`, `npm run lint`, `npm run check:encoding`, `npm run build` en verde.
