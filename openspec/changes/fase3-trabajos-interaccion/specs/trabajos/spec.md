## ADDED Requirements

### Requirement: Editar y eliminar el propio trabajo

El **autor** de un trabajo SHALL poder **editar** sus datos (título, descripción, cámara) y
**eliminarlo** (incluido su archivo). Ningún otro hermano SHALL poder editar ni eliminar un trabajo
ajeno. La restricción MUST aplicarse en el servidor (RLS `usuario_id = auth.uid()`); al cambiar la
cámara SHALL seguir respetándose el límite por grado.

#### Scenario: El autor edita su trabajo

- **WHEN** el autor cambia el título/descripción/cámara de su trabajo
- **THEN** el cambio se persiste

#### Scenario: No se puede editar/eliminar un trabajo ajeno

- **WHEN** un hermano distinto del autor intenta editar o eliminar el trabajo
- **THEN** la RLS del servidor lo impide

### Requirement: Previsualización del trabajo

El sistema SHALL permitir **previsualizar** un trabajo en **PDF** dentro de la plataforma (mediante un
enlace firmado temporal). Para archivos **Word**, que no cuentan con visor dentro de la plataforma, el
sistema SHALL ofrecer la **descarga**.

#### Scenario: Previsualizar un PDF

- **WHEN** un hermano con acceso abre un trabajo en PDF
- **THEN** el archivo se muestra embebido dentro de la plataforma

### Requirement: Comentarios en el trabajo

Los hermanos que pueden ver un trabajo SHALL poder **comentarlo** en una sección de comentarios, y
SHALL poder eliminar sus **propios** comentarios. Los comentarios SHALL ser visibles solo para quienes
pueden ver el trabajo (misma logia y cámara), aplicado en el servidor (RLS).

#### Scenario: Comentar un trabajo

- **WHEN** un hermano con acceso escribe un comentario
- **THEN** el comentario se persiste y es visible para quienes pueden ver el trabajo

### Requirement: Calificación del trabajo (1–5 estrellas, una por hermano)

Cada hermano con acceso SHALL poder **calificar** un trabajo con **1 a 5 estrellas** de forma
**opcional**, con **una sola calificación por hermano** (podrá actualizarla). El sistema SHALL mostrar
la **cantidad** de calificaciones y el **promedio**, a modo de reseña.

#### Scenario: Calificar y ver el promedio

- **WHEN** varios hermanos califican un trabajo
- **THEN** se muestran la cantidad de calificaciones y el promedio

#### Scenario: Una calificación por hermano

- **WHEN** un hermano que ya calificó vuelve a calificar
- **THEN** se actualiza su calificación sin crear una segunda
