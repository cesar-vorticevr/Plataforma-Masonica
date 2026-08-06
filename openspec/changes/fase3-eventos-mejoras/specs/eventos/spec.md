## ADDED Requirements

### Requirement: Publicación de eventos por el secretario con alcance de logia o global

El secretario SHALL poder publicar un evento con alcance **de su logia** o **de todas las logias**. La
restricción MUST aplicarse en el servidor: un admin de logia SHALL publicar como **autor** y, para
alcance de logia, solo sobre **su propia logia**; los administradores globales SHALL poder publicar sin
restricción.

#### Scenario: El secretario publica para todas las logias

- **WHEN** el secretario publica un evento con alcance "todas las logias"
- **THEN** el evento se persiste como global y es visible para los hermanos validados de todas las logias

#### Scenario: El secretario publica para su logia

- **WHEN** el secretario publica un evento con alcance "mi logia"
- **THEN** el evento se persiste para su logia

### Requirement: Editar y eliminar eventos

El autor de un evento (o un admin de su logia; los administradores globales sin restricción) SHALL poder
**editar** y **eliminar** el evento. Ningún hermano sin ese permiso SHALL poder modificarlo, aplicado en
el servidor (RLS).

#### Scenario: El autor edita/elimina su evento

- **WHEN** el autor edita o elimina un evento que publicó
- **THEN** el cambio se persiste

#### Scenario: No se puede modificar un evento ajeno

- **WHEN** un usuario sin permiso intenta editar o eliminar el evento
- **THEN** la RLS del servidor lo impide

### Requirement: Vista de próximos y pasados

La vista de eventos SHALL separar los **eventos próximos** (fecha del evento igual o posterior a hoy,
orden ascendente) de los **eventos pasados**, e indicar en cada evento si es **"Próximo"** o **"Ya pasó"**
según su fecha.

#### Scenario: Distinguir próximos de pasados

- **WHEN** el usuario abre Eventos
- **THEN** ve una sección de próximos y otra de pasados, con la etiqueta correspondiente por fecha

### Requirement: Foto del evento con miniatura y detalle

Un evento SHALL poder tener una **foto**. La lista SHALL mostrarla como **miniatura**, y el usuario SHALL
poder abrir el **detalle** del evento para ver la **imagen grande**, la descripción completa y los
adjuntos. La imagen se almacena de forma privada y se muestra mediante enlace firmado temporal.

#### Scenario: Subir y ver la foto del evento

- **WHEN** el autor publica un evento con una foto
- **THEN** la foto aparece como miniatura en la lista y en grande al abrir el detalle
