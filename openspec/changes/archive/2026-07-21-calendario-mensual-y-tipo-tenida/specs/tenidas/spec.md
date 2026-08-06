## MODIFIED Requirements

### Requirement: Calendario de tenidas por logia

El secretario (o master) SHALL poder crear tenidas de su logia y visualizarlas en una **cuadrícula
mensual**, persistidas en Supabase. Los hermanos de la logia SHALL poder ver las tenidas de su logia.

La vista de tenidas SHALL presentar un **calendario de mes** (cuadrícula de días, semanas por fila)
donde cada tenida aparece marcada en su día. El usuario SHALL poder **navegar por mes y año** mediante
un selector de mes y año y controles de anterior/siguiente. Al hacer clic en un día **con** tenida,
esta SHALL seleccionarse para el registro de asistencia; al hacer clic en un día **sin** tenida, el
sistema SHALL precargar esa fecha en el formulario de alta.

El **título** de la tenida SHALL ser opcional: si no se captura, el sistema SHALL autogenerarlo a
partir del catálogo (clase y cámara), de modo que la tenida siempre tenga un título no vacío.

El administrador global (master / Gran Secretario) NO pertenece a ninguna logia; opera sobre la
**logia activa** que elige en el selector del header. Toda la vista de `/tenidas` SHALL reencuadrarse
a la logia en foco. El alta de tenida SHALL usar la logia en foco y SHALL rechazar el envío si no hay
logia en foco; el sistema NUNCA SHALL intentar crear una tenida con un identificador de logia vacío.

#### Scenario: Visualizar tenidas en cuadrícula mensual

- **GIVEN** una logia con tenidas en distintos días de un mes
- **WHEN** el usuario abre `/tenidas`
- **THEN** ve una cuadrícula del mes en curso con cada tenida marcada en su día correspondiente

#### Scenario: Navegar por mes y año

- **WHEN** el usuario cambia el mes y el año en el selector (o usa las flechas anterior/siguiente)
- **THEN** la cuadrícula muestra las tenidas de ese mes y año

#### Scenario: Seleccionar una tenida desde el día

- **WHEN** el usuario hace clic en un día que tiene una tenida
- **THEN** esa tenida queda seleccionada para pasar lista

#### Scenario: Precargar la fecha desde un día vacío

- **WHEN** el usuario hace clic en un día sin tenida
- **THEN** el formulario "Nueva tenida" queda con esa fecha precargada, listo para capturar el resto

#### Scenario: Título autogenerado cuando se omite

- **WHEN** el usuario crea una tenida sin capturar título
- **THEN** el sistema genera el título a partir de la clase y la cámara (p. ej. "Ordinaria de Primera Cámara") y lo persiste

#### Scenario: Crear y ver una tenida en su día

- **WHEN** el secretario crea una tenida con fecha (y clase/cámara)
- **THEN** la tenida se persiste en su logia y aparece marcada en su día dentro de la cuadrícula

## ADDED Requirements

### Requirement: Tipo de tenida (clase y cámara)

Cada tenida SHALL declarar una **clase** —`ordinaria` o `extraordinaria`— y una **cámara** —primera,
segunda o tercera—. La cámara SHALL almacenarse como el grado del dominio (`aprendiz`, `companero`,
`maestro`), presentado con nombre ordinal ("Primera/Segunda/Tercera Cámara"). Ambos valores SHALL ser
**obligatorios** y SHALL validarse en el servidor mediante restricciones de dominio (`CHECK`) sobre la
tabla `tenidas`. El formulario de alta SHALL ofrecer la clase y la cámara como catálogos
seleccionables, con un valor por defecto válido para que nunca se envíe un tipo vacío.

La cámara es una **etiqueta informativa** del tipo de trabajo; en esta capacidad NO SHALL restringir
qué hermanos aparecen al registrar la asistencia. Al pasar lista SHALL listarse a **todos** los
hermanos validados de la logia, sin filtrar por grado.

#### Scenario: Crear una tenida con clase y cámara

- **WHEN** el usuario crea una tenida seleccionando clase (ordinaria/extraordinaria) y cámara (1ª/2ª/3ª)
- **THEN** la tenida se persiste con esa clase y esa cámara

#### Scenario: El servidor rechaza un tipo inválido

- **WHEN** se intenta persistir una tenida con una clase distinta de `ordinaria`/`extraordinaria` o una cámara distinta de `aprendiz`/`companero`/`maestro`
- **THEN** la restricción `CHECK` del servidor rechaza la escritura

#### Scenario: La cámara no filtra la asistencia

- **GIVEN** una tenida de tercera cámara
- **WHEN** el usuario abre el registro de asistencia de esa tenida
- **THEN** se listan todos los hermanos validados de la logia, sin filtrar por grado

### Requirement: Pasar lista conserva la tenida seleccionada

Al registrar la asistencia de un hermano en una tenida, el sistema SHALL **conservar la tenida
seleccionada** tras la operación: SHALL refrescar los datos sin deseleccionar la tenida, de modo que
el usuario pueda marcar la asistencia de varios hermanos de forma consecutiva sin volver a
seleccionarla. El flujo de **alta** de una nueva tenida SÍ SHALL limpiar la selección tras el éxito.

#### Scenario: Marcar varios hermanos sin re-seleccionar

- **GIVEN** una tenida seleccionada con su lista de hermanos abierta
- **WHEN** el usuario marca la asistencia de un hermano
- **THEN** la asistencia se persiste, los indicadores se actualizan y la tenida permanece seleccionada con la lista abierta

#### Scenario: El alta sí limpia la selección

- **WHEN** el usuario crea una tenida nueva y la operación tiene éxito
- **THEN** el formulario se limpia y no queda ninguna tenida seleccionada para pasar lista
