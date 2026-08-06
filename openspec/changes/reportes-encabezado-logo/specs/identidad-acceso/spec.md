## ADDED Requirements

### Requirement: Identidad de la logia gestionada por el secretario

El secretario SHALL poder subir el **logo** de su logia y fijar su **oriente** desde Administración. La
restricción MUST aplicarse en el servidor: el secretario solo sobre **su** logia; los administradores
globales sobre cualquiera. El logo se almacena de forma pública (para embeberse en los reportes) y su
alta MUST estar acotada al administrador de la logia correspondiente.

#### Scenario: El secretario sube el logo y fija el oriente

- **WHEN** el secretario sube un logo o cambia el oriente de su logia
- **THEN** se guardan y quedan disponibles para el encabezado de los reportes

#### Scenario: No autorizado

- **WHEN** un usuario que no es secretario de esa logia (ni admin global) intenta cambiar su logo/oriente
- **THEN** el servidor lo rechaza

### Requirement: Encabezado institucional en los reportes

Todo reporte descargable (PDF) SHALL mostrar en la parte superior la divisa **A∴L∴G∴D∴G∴A∴D∴U∴** y, a la
izquierda, el **logo** de la logia junto con su nombre y oriente. Si la logia no tiene logo, SHALL
mostrarse un marcador de posición.

#### Scenario: Reporte con encabezado

- **WHEN** el usuario descarga un reporte de Tesorería, Beneficencia o Tenidas
- **THEN** el documento lleva la divisa arriba y el logo de la logia a la izquierda del encabezado
