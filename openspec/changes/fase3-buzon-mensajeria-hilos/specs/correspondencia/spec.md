## ADDED Requirements

### Requirement: Hilos de respuesta en la correspondencia

La correspondencia entre logias SHALL soportar **hilos**: el destinatario (una logia) SHALL poder
**responder** a una correspondencia recibida, quedando la respuesta en el **mismo hilo**, dirigida a la
logia de origen. La respuesta SHALL respetar la RLS existente (emisor de su propia logia; autor = la
sesión).

#### Scenario: Responder una correspondencia

- **WHEN** el secretario de una logia responde una correspondencia recibida
- **THEN** la respuesta se agrega al mismo hilo y se envía a la logia de origen

### Requirement: Notificación de correspondencia no leída

El sistema SHALL indicar en la navegación la cantidad de correspondencias **no leídas** por el usuario
(aquellas dirigidas a su logia que aún no ha marcado como leídas).

#### Scenario: Badge de correspondencia no leída

- **WHEN** llega una correspondencia dirigida a la logia del usuario
- **THEN** la navegación muestra el conteo de no leídas, que disminuye al marcarla leída
