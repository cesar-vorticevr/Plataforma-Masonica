## ADDED Requirements

### Requirement: Fecha de ingreso del hermano gestionada por el secretario

El secretario (o master/tesorero de la logia) SHALL poder fijar la **fecha de ingreso a la logia** de un
hermano desde Administración. Esta fecha (`perfiles.fecha_inicio`, o `fecha_registro` si no se fija)
SHALL ser el **origen único** tanto del porcentaje real de asistencia como de las cápitas exigibles. La
operación MUST estar acotada en el servidor a admin/tesorero/master de la misma logia (RPC
`security definer`) y NO SHALL permitir modificar otros campos del perfil.

#### Scenario: El secretario fija la fecha de ingreso

- **WHEN** el secretario fija la fecha de ingreso de un hermano de su logia
- **THEN** se guarda y recalcula tanto su % de asistencia como sus cápitas exigibles

### Requirement: Porcentaje de asistencia real desde el ingreso

El sistema SHALL calcular el porcentaje de asistencia de cada hermano considerando **solo las tenidas a
partir de su fecha de ingreso** (no todas las de la logia). Las tenidas anteriores al ingreso NO SHALL
contar ni en el numerador ni en el denominador.

#### Scenario: Tenidas anteriores al ingreso no cuentan

- **GIVEN** un hermano con fecha de ingreso posterior a algunas tenidas de la logia
- **WHEN** se calcula su porcentaje de asistencia
- **THEN** esas tenidas anteriores a su ingreso no se consideran

### Requirement: Matriz de asistencia (hermanos × tenidas)

`/tenidas` SHALL presentar una **matriz** con los hermanos en las filas y las tenidas (ordenadas por
fecha) en las columnas. Cada celda SHALL indicar: **asistió** (✓), **ausente** (vacía) o **no aplica**
(la tenida es anterior al ingreso del hermano). La matriz SHALL mostrar el **porcentaje real** por
hermano y SHALL desplazarse horizontalmente cuando haya muchas tenidas, manteniendo visible el nombre.

#### Scenario: Ver la matriz de asistencia

- **WHEN** el usuario abre `/tenidas`
- **THEN** ve una tabla con cada hermano y sus tenidas marcadas como asistió/ausente/no aplica, y su % real

### Requirement: Reportes de asistencia descargables en PDF

El usuario SHALL poder descargar un **reporte por hermano** (detalle de sus tenidas desde el ingreso con
Presente/Ausente y su %) y un **reporte general** de la logia (por hermano: tenidas, asistencias,
ausencias y %, con el promedio de la logia). Ambos SHALL generarse como vista imprimible con encabezado
(logia, oriente).

#### Scenario: Descargar el reporte por hermano

- **WHEN** el usuario elige el PDF de asistencia de un hermano
- **THEN** el sistema genera una vista imprimible con sus tenidas desde el ingreso, su asistencia y su %

#### Scenario: Descargar el reporte general

- **WHEN** el usuario elige el reporte general de asistencia
- **THEN** el sistema genera un PDF con el % de cada hermano y el promedio de la logia
