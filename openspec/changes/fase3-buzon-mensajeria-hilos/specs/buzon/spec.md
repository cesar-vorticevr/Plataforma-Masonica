## MODIFIED Requirements

### Requirement: Buzón de mensajería dirigida entre hermanos de la misma logia

El buzón SHALL ser un canal de **mensajería dirigida** dentro de una logia: cualquier **hermano
validado** SHALL poder enviar un mensaje —con **asunto**, **cuerpo** y **adjuntos** (PDF, Word, PNG,
JPG)— a **uno o varios hermanos específicos de su misma logia**. El sistema NO SHALL permitir enviar a
hermanos de otra logia; esta restricción MUST validarse en el servidor. Solo el **autor** y los
**destinatarios** SHALL poder ver un mensaje (RLS).

El alta SHALL realizarse mediante una operación del servidor (`security definer`) que fije la logia y el
autor a partir de la sesión y valide que los destinatarios pertenecen a la misma logia; el cliente NO
SHALL poder falsear autor, logia ni destinatarios de otra logia.

#### Scenario: Enviar un mensaje a un hermano de la logia

- **WHEN** un hermano validado envía un mensaje a otro hermano de su logia
- **THEN** el mensaje se persiste y solo el autor y el destinatario pueden verlo

#### Scenario: No se puede enviar fuera de la logia

- **WHEN** se intenta enviar un mensaje a un usuario que no pertenece a la logia del emisor
- **THEN** el servidor rechaza la operación

### Requirement: Hilos de respuesta en el buzón

El destinatario de un mensaje del buzón SHALL poder **responder sobre el mismo mensaje**, quedando la
respuesta en el **mismo hilo**. Solo un **participante** del hilo (autor o destinatario de algún mensaje
del hilo) SHALL poder responder en él, validado en el servidor.

#### Scenario: Responder en el hilo

- **WHEN** un participante responde un mensaje del buzón
- **THEN** la respuesta se agrega al mismo hilo y es visible para los participantes

### Requirement: Selección de destinatarios de la logia

El sistema SHALL ofrecer al hermano la lista de **hermanos validados de su propia logia** para elegir
destinatarios, incluso cuando el hermano no tenga permiso para leer otros perfiles directamente
(mediante una operación de servidor acotada que devuelve solo identificador y nombre de su logia).

#### Scenario: Elegir destinatarios

- **WHEN** un hermano redacta un mensaje nuevo
- **THEN** puede elegir entre los hermanos validados de su logia como destinatarios

### Requirement: Notificación de mensajes no leídos del buzón

El sistema SHALL indicar en la navegación la cantidad de mensajes del buzón **no leídos** por el hermano
(mensajes donde es destinatario y aún no marca como leído). Al abrir un hilo, sus mensajes pendientes
SHALL marcarse como leídos.

#### Scenario: Badge de no leídos

- **WHEN** un hermano recibe un mensaje del buzón
- **THEN** la navegación muestra el conteo de no leídos, que disminuye al leer el hilo
