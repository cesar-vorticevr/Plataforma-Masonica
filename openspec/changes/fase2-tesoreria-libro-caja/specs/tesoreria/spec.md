## ADDED Requirements

### Requirement: Libro de caja (ingresos y egresos con fecha)

El tesorero (o secretario/master de la logia) SHALL poder registrar **ingresos** y **egresos** de su
logia, cada uno con **fecha**, **concepto**, **monto** y un **folio opcional**, persistidos en Supabase.
El monto SHALL ser mayor o igual a cero y el tipo SHALL ser `ingreso` o `egreso`, validado en el
servidor mediante restricciones `CHECK`. El registro SHALL poder eliminarse.

Cuando un movimiento no tenga folio capturado, el sistema SHALL mostrarlo con la leyenda `---`; en
cuanto el tesorero capture el folio, SHALL mostrar el folio capturado.

#### Scenario: Registrar un ingreso

- **WHEN** el tesorero registra un ingreso con fecha, concepto y monto
- **THEN** el movimiento se persiste en su logia y aparece en el libro de caja ordenado por fecha

#### Scenario: Registrar un egreso

- **WHEN** el tesorero registra un egreso con fecha, concepto y monto
- **THEN** el movimiento se persiste y reduce el saldo de la logia

#### Scenario: Folio por defecto

- **WHEN** un movimiento se registra sin folio
- **THEN** el sistema lo muestra como `---` hasta que el tesorero capture un folio

#### Scenario: El servidor rechaza datos inválidos

- **WHEN** se intenta persistir un movimiento con un tipo distinto de `ingreso`/`egreso` o un monto negativo
- **THEN** la restricción `CHECK` del servidor rechaza la escritura

### Requirement: Saldo de la logia en tiempo real

El sistema SHALL calcular el **saldo** de la logia como la suma de los ingresos menos la suma de los
egresos, considerando el libro de caja, las **cápitas pagadas** y los **cargos pagados**, sin doble
conteo. El saldo SHALL actualizarse tras cada registro, pago o eliminación.

#### Scenario: El saldo refleja los movimientos

- **GIVEN** una logia con ingresos y egresos registrados
- **WHEN** el tesorero agrega un nuevo ingreso o egreso
- **THEN** el saldo mostrado se actualiza inmediatamente a Σ ingresos − Σ egresos

### Requirement: Cargos por hermano (cápita, Aumento de Salario, Exaltación y otros)

El tesorero (o secretario/master de la logia) SHALL poder crear **cargos** a un hermano de su logia,
con una **categoría** (`capita`, `aumento_salario`, `exaltacion`, `documento`, `otro`), **concepto**,
**monto**, **fecha** y **folio opcional**. Cada cargo SHALL nacer en estado `pendiente`. El tesorero
SHALL poder marcarlo como **pagado**, registrando la **fecha de pago**. Un cargo pagado SHALL contar
como ingreso en el estado de cuenta y en el saldo, sin generar un movimiento adicional (para evitar
doble conteo). Cada cargo SHALL presentarse con el **nombre registrado** del hermano. La categoría y el
estado SHALL validarse en el servidor mediante restricciones `CHECK`.

Para la categoría `capita`, el cargo SHALL cubrir **uno o varios meses** de cápita seleccionados por el
tesorero; el sistema SHALL ofrecer **solo los meses exigibles aún no cubiertos** por un cargo de cápita
(los ya pagados o ya cargados NO SHALL aparecer). El **monto** del cargo SHALL calcularse
automáticamente como el monto de la cápita × número de meses seleccionados. Al **pagarse** un cargo de
cápita, el sistema SHALL marcar esos meses como pagados en el registro de cápitas por mes, de modo que
el resto de la plataforma (cumplimientos, estadísticas) refleje el pago.

#### Scenario: Cargar cápitas de varios meses en un solo pago

- **WHEN** el tesorero selecciona la categoría "Cápita" para un hermano y marca dos o más meses adeudados
- **THEN** el cargo se crea por la suma (cápita × meses) y, al pagarse, esos meses quedan registrados como pagados

#### Scenario: No se ofrecen meses ya cubiertos

- **GIVEN** un hermano con meses de cápita ya pagados o ya cargados
- **WHEN** el tesorero abre la selección de meses de un nuevo cargo de cápita
- **THEN** esos meses NO aparecen como opción

#### Scenario: Cargar un Aumento de Salario a un hermano

- **WHEN** el tesorero crea un cargo de categoría "Aumento de Salario" con concepto, monto y fecha
- **THEN** el cargo se persiste como `pendiente` y aparece asociado al nombre del hermano

#### Scenario: Pagar un cargo

- **WHEN** el tesorero marca un cargo como pagado
- **THEN** el cargo pasa a `pagado` con su fecha de pago y cuenta como ingreso en el estado de cuenta y el saldo

### Requirement: Sección de cápitas (monto y fecha de cobro por hermano)

La sección de cápitas SHALL permitir configurar el **monto** de la cápita de la logia y, por hermano,
la **fecha desde la cual se le cobra** (fecha de inicio). Esta sección NO SHALL marcar el pago mes a
mes: el pago se realiza mediante cargos de categoría `capita` (ver arriba). La sección SHALL mostrar,
por hermano identificado con su **nombre registrado**, los meses **esperados**, **pagados** y
**adeudados** y el **monto adeudado**, derivados de los cargos de cápita.

#### Scenario: Configurar monto y fecha de cobro

- **WHEN** el tesorero define el monto de la cápita y la fecha de inicio de cobro de un hermano
- **THEN** los meses exigibles del hermano se calculan desde esa fecha hasta el mes actual

#### Scenario: Adeudo derivado de los cargos

- **GIVEN** un hermano con meses esperados y algunos cargos de cápita pagados
- **THEN** la sección muestra los meses pagados y los adeudados con su monto, sin marcar casillas manualmente

### Requirement: Estado de cuenta por logia descargable en PDF

El sistema SHALL presentar un **estado de cuenta** de la logia que una, en orden cronológico, los
movimientos del libro de caja, las cápitas pagadas y los cargos pagados, mostrando el **saldo
acumulado**. El estado de cuenta SHALL poder **filtrarse por mes** y verse **a la fecha**, y SHALL
reflejar siempre los datos actuales. El usuario SHALL poder **descargarlo en PDF**.

Cuando el estado de cuenta se ve **por mes**, la primera línea SHALL ser el **remanente del mes
anterior** (el saldo acumulado hasta el cierre del mes previo), de modo que el saldo del mes parta de
ese remanente y el total de cierre sea remanente + ingresos − egresos del mes.

#### Scenario: Ver el estado de cuenta del mes

- **WHEN** el tesorero selecciona un mes
- **THEN** ve como primera línea el remanente del mes anterior y luego los asientos de ese mes (caja, cápitas y cargos pagados) con su saldo acumulado

#### Scenario: Ver el estado de cuenta a la fecha

- **WHEN** el tesorero selecciona "a la fecha"
- **THEN** ve todos los asientos hasta hoy con el saldo acumulado final igual al saldo de la logia

#### Scenario: Descargar en PDF

- **WHEN** el tesorero elige "Descargar PDF" del estado de cuenta
- **THEN** el sistema genera una vista imprimible con encabezado (logia, oriente, rango, saldo) que puede guardarse como PDF

### Requirement: Estado de cuenta por hermano e informe general de cápitas en PDF

El tesorero SHALL poder ver y **descargar en PDF** el **estado de cuenta de cada hermano**, que SHALL
incluir su situación de cápitas (meses esperados, pagados, adeudados y monto adeudado) y el detalle de
sus **cargos** (concepto, fecha, monto, estado, folio) con totales pagado/pendiente. El tesorero SHALL
poder además **descargar un informe general de cápitas** de la logia en PDF, indicando por hermano el
monto de cápita, meses esperados, pagados y adeudados, el **monto que debe cada quien**, y el **adeudo
total** de la logia.

#### Scenario: Descargar el estado de cuenta de un hermano

- **WHEN** el tesorero elige el informe PDF de un hermano
- **THEN** el sistema genera una vista imprimible con su situación de cápitas y sus cargos, con totales

#### Scenario: Descargar el informe general de cápitas

- **WHEN** el tesorero elige el informe general de cápitas
- **THEN** el sistema genera un PDF con cuánto debe cada hermano y el adeudo total de la logia

### Requirement: Aislamiento del libro de caja y los cargos por logia

El libro de caja y los cargos SHALL estar restringidos a la propia logia. Un tesorero/secretario NO
SHALL ver ni modificar movimientos o cargos de otra logia. Un **hermano** SHALL poder ver únicamente
**sus propios** cargos y NO SHALL ver el libro de caja. La restricción MUST aplicarse en el servidor
(RLS). El Gran Secretario NO SHALL ver el detalle del libro de caja ni de los cargos de las logias.

#### Scenario: Aislamiento entre logias

- **WHEN** un tesorero intenta leer o registrar movimientos o cargos de otra logia
- **THEN** la RLS lo impide

#### Scenario: El hermano solo ve sus cargos

- **WHEN** un hermano validado consulta la Tesorería
- **THEN** solo puede ver los cargos a su nombre y no el libro de caja de la logia
