## ADDED Requirements

### Requirement: Rol Hospitalario

El sistema SHALL incluir el rol **hospitalario**, oficial de la logia que administra el fondo de
beneficencia, acotado a su propia logia (como el tesorero). Un hospitalario SHALL tener acceso completo
de hermano validado y SHALL contar como miembro para efectos de cápitas.

El **secretario** (admin de su logia) SHALL poder **asignar y quitar** el rol hospitalario a un hermano
de su logia desde Administración, igual que el rol tesorero. La asignación MUST estar acotada en el
servidor (RLS): un admin de logia SOLO puede dejar el rol en `hermano`, `tesorero` o `hospitalario`, y
NUNCA escalar a `secretario`/`gran_secretario`/`master`.

#### Scenario: El secretario asigna el rol hospitalario

- **WHEN** el secretario asigna el rol "hospitalario" a un hermano de su logia
- **THEN** ese hermano puede administrar la beneficencia de su logia y sigue siendo sujeto de cápitas

#### Scenario: El servidor impide escalar de rol

- **WHEN** un secretario intenta fijar el rol de un hermano a secretario/gran_secretario/master
- **THEN** la RLS del servidor lo impide

### Requirement: Ingresos de beneficencia por tenida (Saco de beneficencia)

El hospitalario (o master) SHALL poder registrar un **ingreso** de beneficencia asociado a una **tenida
ya creada** de su logia, con **monto**, **concepto** (por defecto "Saco de beneficencia"), la **fecha
de la tenida** y **folio opcional**. Todo ingreso de beneficencia MUST estar ligado a una tenida; el
servidor SHALL rechazar un ingreso sin tenida mediante una restricción `CHECK`. Cuando el folio no se
captura, el sistema SHALL mostrar `---`.

#### Scenario: Cargar el Saco de beneficencia de una tenida

- **WHEN** el hospitalario elige una tenida de su logia y captura el monto del Saco de beneficencia
- **THEN** el ingreso se persiste ligado a esa tenida, con la fecha de la tenida, y suma al fondo

#### Scenario: El servidor exige tenida en el ingreso

- **WHEN** se intenta persistir un ingreso de beneficencia sin tenida asociada
- **THEN** la restricción `CHECK` del servidor lo rechaza

### Requirement: Egresos de beneficencia

El hospitalario (o master) SHALL poder registrar **egresos** del fondo (pagos) con **fecha**,
**concepto**, **monto** y **folio opcional**, sin tenida asociada. El registro SHALL poder eliminarse.

#### Scenario: Registrar un egreso

- **WHEN** el hospitalario registra un egreso con fecha, concepto y monto
- **THEN** el egreso se persiste y reduce el saldo del fondo de beneficencia

### Requirement: Saldo del fondo e informe mensual en PDF

El sistema SHALL calcular el **saldo del fondo de beneficencia** = Σ ingresos − Σ egresos, actualizado
en tiempo real. El hospitalario SHALL poder ver el libro del fondo con **saldo acumulado**, filtrarlo
**por mes**, y **descargar un informe mensual en PDF** con encabezado (logia, oriente, mes) y totales.
El informe mensual SHALL iniciar con el **remanente del mes anterior** (saldo acumulado al cierre del
mes previo) como primera línea, y el saldo de cierre SHALL ser remanente + ingresos − egresos del mes.

#### Scenario: Ver el saldo del fondo

- **WHEN** el hospitalario agrega o elimina un ingreso o egreso
- **THEN** el saldo del fondo se actualiza inmediatamente

#### Scenario: Descargar el informe mensual

- **WHEN** el hospitalario selecciona un mes y elige "Descargar PDF"
- **THEN** el sistema genera una vista imprimible con los movimientos del mes y los totales

### Requirement: Visibilidad del secretario en solo lectura

El secretario (y el master) SHALL poder **ver** los ingresos y egresos de beneficencia de su logia,
igual que ve la tesorería, pero NO SHALL poder **crearlos, editarlos ni eliminarlos**. La restricción
de escritura MUST aplicarse en el servidor (RLS): el secretario tiene solo lectura sobre `beneficencia`.

#### Scenario: El secretario ve pero no edita

- **WHEN** un secretario abre el módulo de beneficencia de su logia
- **THEN** ve los ingresos, egresos y saldo, pero no dispone de acciones de creación/edición/eliminación

#### Scenario: El servidor rechaza la escritura del secretario

- **WHEN** un secretario intenta crear o modificar un movimiento de beneficencia
- **THEN** la RLS del servidor lo impide

### Requirement: Aislamiento de la beneficencia por logia

La beneficencia SHALL estar restringida a la propia logia. Un hospitalario/secretario NO SHALL ver ni
modificar movimientos de beneficencia de otra logia. La restricción MUST aplicarse en el servidor
(RLS). El Gran Secretario NO SHALL ver el detalle del fondo de beneficencia de las logias.

#### Scenario: Aislamiento entre logias

- **WHEN** un hospitalario intenta leer o registrar movimientos de beneficencia de otra logia
- **THEN** la RLS lo impide
