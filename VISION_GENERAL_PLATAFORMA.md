# Plataforma Masónica · Gran Logia de Estado "Restauración"

## Documento de visión general y detallada

> **Para qué sirve este documento.** Describe, en lenguaje no técnico pero con detalle
> suficiente, **qué es la plataforma, a quién sirve, qué hace hoy, qué no hace todavía y
> cómo está construida**. Está pensado como insumo para trabajo de **estrategia de
> marketing, comunicación institucional y presentación a autoridades de la Orden**, fuera
> del entorno de desarrollo.
>
> **Fecha de corte:** 16 de septiembre de 2026 · **Versión de la app:** 1.0.0 (en desarrollo activo)
> **Fuentes:** código fuente del repositorio, especificación funcional v1.0, documentos
> `PRODUCT.md`, `DESIGN.md` y `AGENTS.md`.

---

## 1. Resumen ejecutivo

La **Plataforma Masónica de la Gran Logia de Estado "Restauración"** es una aplicación web
privada que centraliza la **administración de la vida institucional de la Orden**: el padrón
de hermanos, la tesorería de cada logia, el fondo de beneficencia, el calendario de tenidas y
asistencia, la comunicación oficial entre secretarías, la biblioteca de trabajos por cámara y
un directorio profesional entre hermanos.

Nació del **Proyecto Salud Integral** (un censo de salud preventiva de los hermanos) y creció
hasta convertirse en el **sistema administrativo integral** de la jurisdicción.

Tres ideas resumen su propuesta:

1. **Una sola plataforma para toda la jurisdicción.** Diseñada desde el origen para más de
   **30 logias** y miles de hermanos, con **aislamiento estricto de datos por logia y por
   grado**: cada logia ve lo suyo, cada hermano ve lo que su grado permite.
2. **La seguridad no es una promesa, es arquitectura.** Los permisos no se aplican "en la
   pantalla": se aplican en la base de datos mediante *Row Level Security* de PostgreSQL.
   Aunque alguien intentara consultar datos de otra logia, el servidor no se los entrega.
3. **Hecha en el lenguaje de la Orden.** Cápitas, tenidas, cámaras, burilados, trazados,
   Saco de beneficencia, Venerable Maestro, Hospitalario, correspondencia interlogial. No es
   un ERP genérico adaptado: el dominio masónico está en el modelo de datos.

**Estado actual:** aplicación funcional, desplegada y en uso de prueba en vivo. Doce módulos
operativos, siete roles, más de cuarenta migraciones de base de datos aplicadas. El módulo de
Salud está construido pero **temporalmente desactivado** por decisión de producto.

---

## 2. El problema que resuelve

La administración de una jurisdicción masónica se sostiene hoy, en la mayoría de los casos,
sobre herramientas dispersas:

| Necesidad real | Cómo se resuelve normalmente | Costo oculto |
|---|---|---|
| Padrón de hermanos | Listas de Excel por secretaría, cada una con su formato | Nadie tiene el dato consolidado y actualizado |
| Cápitas y adeudos | Libreta del tesorero, hoja de cálculo o memoria | Adeudos que se pierden, relevos de tesorero sin traspaso |
| Asistencia a tenidas | Lista de papel que se archiva | Imposible saber quién está en riesgo de plancha o baja |
| Correspondencia entre logias | WhatsApp, correo personal, oficios impresos | Sin trazabilidad, sin acuse, sin archivo |
| Trabajos y planchas | Grupos de chat mezclados por grado | Riesgo real de exponer trabajos de cámaras superiores |
| Fondo de beneficencia | Cuaderno del Hospitalario | Sin informe mensual verificable |
| Actas de tenidas | Carpetas físicas y archivos sueltos | Sin respaldo, sin búsqueda |
| Datos personales sensibles | Formularios de Google, grupos de mensajería | **Incumplimiento de la LFPDPPP 2025** |

La consecuencia no es solo desorden: es **pérdida de continuidad institucional**. Cuando cambia
un secretario o un tesorero, el conocimiento administrativo se va con la persona.

La plataforma sustituye ese mosaico por **un sistema único, con memoria, con permisos y con
trazabilidad**, sin cambiar los usos y costumbres de la Orden: cada oficial sigue haciendo lo
que le corresponde, pero deja registro.

---

## 3. A quién sirve: los siete roles

La cadena de mando digital replica la cadena de mando real.

```
Administrador Master  →  Gran Secretario  →  Secretario de logia
                                              ├── Tesorero
                                              ├── Hospitalario
                                              ├── Venerable Maestro (solo lectura)
                                              └── Hermanos
```

### 3.1 Hermano

El usuario base. Pertenece a **una logia** y tiene un **grado** (Aprendiz, Compañero o Maestro).

**Qué hace en la plataforma:** llena sus datos generales, consulta sus cumplimientos (cápitas
pagadas y asistencia), lee y sube trabajos de su cámara, ve eventos, usa el buzón de su logia,
publica su perfil profesional en el directorio y conversa por mensajería interna.

**Perfil demográfico clave para marketing:** población **muy heterogénea en edad y
alfabetización digital**, incluyendo adultos mayores de 65+. La plataforma está diseñada
explícitamente para ellos: texto legible, flujos cortos, lenguaje llano, objetivos táctiles
amplios, español de México.

### 3.2 Secretario (administrador de su logia)

El usuario de trabajo recurrente. Es quien sostiene la operación diaria.

**Qué hace:** valida a los hermanos que se registran y les asigna grado; bloquea o reactiva
cuentas; cambia la palabra clave de registro de la logia; administra la identidad de la logia
(nombre, número, oriente, logo); designa al Tesorero y al Hospitalario; publica eventos;
gestiona el calendario de tenidas y pasa lista; sube las actas; envía y recibe correspondencia
oficial de otras logias; consulta la tesorería (solo lectura).

### 3.3 Tesorero

Acceso especializado, otorgado por el Secretario, acotado a su logia.

**Qué hace:** registra el pago de cápitas en una **matriz hermano × mes**; configura el monto
de la cápita; lleva el **libro de caja** de la logia (ingresos y egresos con folio); genera
**cargos individuales** por Aumento de Salario, Exaltación, documentos u otros conceptos; emite
el **estado de cuenta por hermano en PDF** y el **informe general de cápitas**.

### 3.4 Hospitalario

Rol propio de la Orden, incorporado al sistema.

**Qué hace:** administra el **fondo de beneficencia**. Registra los ingresos del *Saco de
beneficencia* —siempre ligados a una tenida específica, como ocurre en la realidad— y los
egresos por apoyos otorgados. Emite el informe mensual del fondo con remanente del mes anterior.

### 3.5 Venerable Maestro

Un rol diseñado con una decisión de producto poco común y muy valiosa: **es de solo lectura**.

**Qué hace:** ve **todo** lo de su logia —tesorería, beneficencia, tenidas, asistencia— y
**descarga todos los reportes**, pero **no puede editar nada**. El Venerable supervisa y rinde
cuentas; no opera la caja. Esto protege tanto al Venerable como al Tesorero: la visibilidad
total no implica capacidad de alterar registros.

### 3.6 Gran Secretario

Alcance estatal.

**Qué hace:** da de alta logias y designa secretarios; ve **estadísticas agregadas por logia**
de cápitas y asistencia. **Nunca ve datos individuales sensibles.**

### 3.7 Administrador Master

Control técnico. Catálogos, parámetros globales, la cuenta del Gran Secretario y soporte.

---

## 4. Los módulos, uno por uno

### 4.1 Registro, validación y acceso

El registro **no es abierto**. Para crear una cuenta, el hermano debe:

1. Seleccionar su logia de un catálogo.
2. Escribir la **palabra clave de esa logia** (que el Secretario cambia cuando quiere).
3. Registrar nombre, correo y contraseña, y aceptar el **Aviso de Privacidad**.

La cuenta nace en estado **pendiente**: solo puede llenar sus Generales. El Secretario la
**valida y le asigna grado**, y entonces se abre el resto de la plataforma.

Tres estados de cuenta: `pendiente` · `validado` · `bloqueado` (sin acceso, **sin borrar
datos** — importante para historia institucional y para casos *post mortem*).

**Detalle técnico con valor de venta:** la palabra clave se verifica **en el servidor contra un
hash**, nunca en el navegador ni en texto plano. La logia se asigna del lado del servidor: el
cliente no puede falsear a qué logia pertenece.

### 4.2 Panel de inicio (Dashboard)

Lo primero que ve el hermano: sus cápitas pagadas del año, su porcentaje de asistencia,
el número de hermanos de su logia (si tiene rol administrativo), los próximos eventos y
accesos rápidos. Si su cuenta está pendiente, un aviso claro le explica qué falta.

Los cálculos son **personales y honestos**: la asistencia se mide solo sobre las tenidas
posteriores a su fecha de ingreso, y las cápitas solo sobre los meses que le corresponden.

### 4.3 Generales

Ficha de datos del hermano: fecha de nacimiento, teléfono, dirección, **contacto de
emergencia**, tipo de sangre y notas. Es el único módulo disponible para cuentas pendientes.

### 4.4 Cumplimientos

La vista personal de "cómo voy": cápitas pagadas del año en cuadrícula mes a mes, adeudo
estimado, porcentaje de asistencia y el detalle de tenida por tenida (Presente / Ausente).

Es el módulo que convierte la administración en algo **transparente para el hermano**: ya no
depende de preguntarle al tesorero.

### 4.5 Tesorería

El módulo más extenso. Cinco pestañas:

- **Resumen** — saldo actual de la logia, ingresos y egresos del mes, porcentaje de
  cumplimiento de cápitas y adeudo global.
- **Libro de caja** — ingresos y egresos con fecha, concepto, monto y folio opcional.
- **Cápitas** — la matriz **hermano × mes**: un clic marca el mes como pagado. Solo se
  habilitan los meses que aplican a cada hermano según su fecha de ingreso.
- **Cargos** — cobros individuales por Aumento de Salario, Exaltación, documentos u otros.
  Nacen `pendiente`, pasan a `pagado` y entonces cuentan como ingreso.
- **Estado de cuenta** — asientos con saldo corrido, filtrables por fecha o por mes, con
  remanente del mes anterior.

**Reportes en PDF:** estado de cuenta por hermano, informe general de cápitas del año, libro
de caja. Todos con el encabezado institucional (ver §6.5).

**Separación de funciones:** el Tesorero edita; el Secretario y el Venerable Maestro solo
consultan. Esa restricción está aplicada **en la base de datos**, no solo en la pantalla.

### 4.6 Hospitalería (fondo de beneficencia)

Módulo del Hospitalario. Registra los **ingresos del Saco de beneficencia ligados a la tenida**
en que se recaudaron —un detalle de fidelidad al rito que ninguna herramienta genérica
contempla— y los **egresos** por apoyos (despensa, apoyo a hermano, etc.).

Muestra el saldo del fondo y genera el **informe mensual imprimible**, con el remanente del mes
anterior y los totales del periodo.

### 4.7 Tenidas y asistencia

Calendario y registro de sesiones de la logia.

- Cada tenida tiene **clase** (Ordinaria / Extraordinaria) y **cámara** (Primera / Segunda /
  Tercera), en dos ejes independientes.
- **Pase de lista** con todos los hermanos validados.
- **Actas**: se sube el archivo del acta a cada tenida, se descarga individualmente o **todas
  juntas en un ZIP**.
- **Matriz de asistencia** hermano × tenida, con vista de calendario y filtros por mes y cámara.
- **Gráfica de tendencia** de asistencia por mes del año.
- **Reportes PDF**: reporte general de asistencia de la logia y reporte individual por hermano
  (fecha, tenida, tipo, asistencia).

La asistencia de cada hermano se calcula **desde su fecha de ingreso**, no desde el inicio del
registro: un hermano recién iniciado no aparece con 20% de asistencia por tenidas anteriores
a su iniciación.

### 4.8 Eventos y anuncios

Publicación de eventos con título, descripción, fecha, **imagen** y archivos adjuntos. Alcance
seleccionable: **solo mi logia** o **todas las logias**. Se separan en próximos y pasados, y el
menú lleva un **contador de eventos no vistos**.

Publican los secretarios y la Gran Secretaría; leen todos los hermanos validados.

### 4.9 Trabajos, Burilados y Trazados

La biblioteca de estudio de la Orden, con la **regla de cámara aplicada en el servidor**:

- Aprendiz ve solo trabajos de Aprendiz.
- Compañero ve Aprendiz + Compañero.
- Maestro ve los tres.

Cada documento tiene título, descripción, cámara, archivo descargable y **previsualización en
la propia plataforma**. Los hermanos pueden **comentar** y **calificar con estrellas** los
trabajos que sí les corresponde ver.

Este es, probablemente, el módulo de mayor carga simbólica: resuelve un riesgo real —que un
trabajo de cámara superior circule por un grupo de chat— con una garantía técnica.

### 4.10 Buzón de logia

Mensajería dirigida **entre hermanos de la misma logia**, con hilos de conversación, múltiples
destinatarios y archivos adjuntos. Contador de no leídos en el menú.

### 4.11 Correspondencia masónica

Comunicación **oficial entre secretarías de distintas logias**: asunto, cuerpo, adjuntos,
selección de logias destinatarias, **hilos de respuesta**, marca de leído y fecha.

Es la versión digital y trazable del oficio entre logias. Cada pieza queda archivada y
consultable, con acuse de lectura.

### 4.12 Networking: directorio profesional y mensajería

Dos pestañas en una sección:

- **Directorio** — cada hermano publica (si quiere) su **perfil profesional**: profesión,
  negocio o empresa, sector, descripción de servicios y palabras clave. Buscador por
  profesión, negocio o palabra clave. La publicación es **opt-in**: el hermano decide si
  aparece.
- **Mensajes** — conversación privada uno a uno entre hermanos, con contador de no leídos.

Es el módulo con mayor potencial de **valor percibido y adopción voluntaria**: el resto de la
plataforma le sirve a la institución; este le sirve directamente al hermano.

### 4.13 Estadísticas (Gran Secretaría)

Tableros agregados **por logia**: recaudación de cápitas, porcentaje de cumplimiento, pagos
cubiertos, porcentaje de asistencia y número de tenidas.

Cada tabla lleva impresa la leyenda: *"Cifras agregadas por logia. No se muestran pagos
individuales."* No es un adorno legal: es la política de privacidad hecha interfaz.

### 4.14 Administración

Panel del Secretario y de la Gran Secretaría:

- **Hermanos** — validar y asignar grado, fijar fecha de ingreso, cambiar estado
  (pendiente / validado / bloqueado), designar Tesorero, Hospitalario o Venerable Maestro.
- **Logias** (solo alcance global) — crear, editar, activar o desactivar logias.
- **Palabra clave** de registro de la logia.
- **Identidad de la logia** — nombre, número, oriente y **logo**, que se embebe automáticamente
  en todos los reportes.

### 4.15 Salud preventiva *(construido, desactivado por ahora)*

El módulo fundacional del proyecto. **Está íntegramente construido —código, base de datos,
lógica— pero retirado del menú por decisión de producto.** Reactivarlo es revertir un cambio
de interfaz, no volver a desarrollarlo.

Qué hace cuando se activa:

- Cuestionario de **27 preguntas** en cuatro bloques: metabólico, hábitos, oncológico y
  padecimientos diagnosticados.
- **Semáforo doble** (metabólico y oncológico) con puntaje ponderado, **etiquetas de riesgo** y
  registro de condiciones (diabetes, hipertensión, obesidad, colesterol, cardiopatía, tiroides,
  enfermedad renal, asma/EPOC).
- **Histórico**: cada evaluación se guarda con fecha y se compara con la anterior para mostrar
  mejora o deterioro.
- **Consentimiento expreso obligatorio** antes de contestar, registrado con fecha y versión del
  aviso de privacidad. El hermano puede **revocar el consentimiento y borrar sus datos de
  salud**.
- Para la Gran Comisión: **estadísticas agregadas y anonimizadas** por logia.

**Deslinde permanente y no negociable:** es un **tamizaje orientativo**, no un diagnóstico.
Toda pantalla lleva la leyenda de que **no sustituye una consulta médica**. La lógica del
cuestionario debe ser validada por un médico antes de su puesta en producción.

---

## 5. Seguridad, privacidad y cumplimiento legal

Este es el eje que más pesa en una decisión institucional, y donde la plataforma tiene su
diferenciador más defendible.

### 5.1 Los permisos viven en el servidor

Cada tabla de la base de datos tiene políticas de **Row Level Security** de PostgreSQL. El
filtro por logia, por grado y por rol ocurre **antes de que el dato salga del servidor**. La
interfaz oculta lo que no corresponde, pero aunque alguien la modificara, el servidor no
entregaría el dato.

Esto se refuerza con reglas explícitas del proyecto:

- El rol y la logia de cada usuario se leen de metadatos **que el usuario no puede editar**.
- Existen migraciones dedicadas a **anti-escalada de privilegios**: un hermano no puede
  auto-asignarse un grado o un rol superior.
- **Aislamiento de escrituras por logia**: no se puede escribir en datos de otra logia.

### 5.2 Privacidad de datos sensibles

- **La salud individual es solo del propio hermano.** Ni el Secretario, ni el Gran Secretario,
  ni el Master ven el detalle de salud de nadie. Solo agregados anonimizados.
- **Consentimiento expreso**, con fecha y versión, antes de recabar datos de salud.
- **Derecho de revocación y borrado** implementado, no solo documentado.
- Las palabras clave se guardan **cifradas (hash)**, nunca en texto plano.
- **Bitácora de auditoría** de acciones administrativas y accesos a datos sensibles.

### 5.3 Marco legal

Cumplimiento con la **Ley Federal de Protección de Datos Personales en Posesión de los
Particulares**, vigente desde el **21 de marzo de 2025** (órgano regulador: Secretaría
Anticorrupción y Buen Gobierno). El aviso de privacidad está publicado en la plataforma y
debe ser revisado por abogado antes del despliegue definitivo.

### 5.4 Cómo comunicarlo (y cómo no)

| Sí se puede afirmar | No se debe afirmar |
|---|---|
| "Los permisos se aplican en la base de datos, no solo en la pantalla" | "Es imposible de hackear" |
| "La salud individual solo la ve el propio hermano" | "Cumplimiento legal certificado" (falta revisión de abogado) |
| "Las palabras clave se guardan cifradas" | "Certificado ISO / auditado por terceros" |
| "Hay bitácora de auditoría de acciones administrativas" | "Diagnóstico médico" — jamás |
| "Cumple con la LFPDPPP 2025 por diseño" | "Sustituye la consulta médica" — jamás |

---

## 6. Identidad y experiencia

### 6.1 Personalidad de marca

Tres palabras: **institucional, discreto, riguroso.**

- **Voz:** formal y respetuosa, propia de la tradición masónica. Usa las formas de la Orden
  (*Resp.·. Log.·.*, *Or.·.*, "hermano"). Español de México. Sin jerga técnica.
- **Emoción objetivo:** confianza, seriedad, orden y discreción.
- **En salud:** prudente y orientador, nunca alarmista.

### 6.2 Anti-referencias (qué NO debe parecer)

Definidas explícitamente en la estrategia de producto:

- **No** una red social ni una app de consumo: nada de gamificación, "me gusta", rachas ni
  mecánicas de enganche.
- **No** una startup llamativa: sin gradientes neón, sin *glassmorphism*, sin brillos ni
  animaciones de marketing.
- **No** una app médica que diagnostica.
- **No** un panel saturado de color: el color significa estado, no decora.

### 6.3 Sistema visual

Paleta institucional sobria: **azul marino** (`#1F3864`), **azul medio** (`#2E75B6`), **oro**
(`#C8A14B`) como acento, y tinta sobre fondos claros. Tipografía de sistema, legible. El sistema
de diseño está documentado formalmente y toda pantalla debe cumplirlo.

### 6.4 Accesibilidad

- **WCAG 2.1 AA** como mínimo.
- **Nunca se comunica un estado solo con color**: los semáforos y badges usan color + texto +
  ícono.
- Pensado para adultos mayores y baja alfabetización digital.
- **Responsive real**: funciona en teléfono.
- Respeta la preferencia del sistema de movimiento reducido.

### 6.5 Detalle de identidad en los reportes

Todos los reportes imprimibles (PDF) llevan, como encabezado:

- La **divisa** `A∴L∴G∴D∴G∴A∴D∴U∴` centrada.
- El **logo de la logia** (cargado por el Secretario) a la izquierda.
- Nombre, número y oriente de la logia.
- Tipografía serif (Georgia / Times), como corresponde a un documento oficial.

Es un detalle pequeño con efecto grande: el documento que sale de la plataforma **parece un
documento de la Orden**, no un reporte de software.

---

## 7. Cómo está construida

| Capa | Tecnología |
|---|---|
| Interfaz | Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind CSS 3 |
| Backend | Supabase — PostgreSQL gestionado, autenticación, almacenamiento de archivos y Row Level Security |
| Despliegue | Cloudflare Workers (adaptador OpenNext) + Supabase |
| Dominio | Dominio propio `.com` de dos palabras (por definir, ej. `logiahub.com`); DNS en Cloudflare |

**Costo de operación estimado:** capa gratuita para arrancar; en régimen, aproximadamente
**500–700 MXN al mes** (~25 USD Supabase + hosting en Cloudflare, gratis o ~5 USD/mes en Workers
Paid), más el dominio `.com` (~10–13 USD/año).

**Método de trabajo:** desarrollo dirigido por especificación (*Spec-Driven Development*). Cada
funcionalidad pasa por propuesta escrita, diseño, especificación y tareas antes de escribirse
el código. Hay **más de 35 capacidades especificadas** y **más de 40 migraciones de base de
datos** versionadas. Esto importa para marketing por una razón concreta: **el sistema es
auditable y transferible**; no depende de la memoria de una persona.

---

## 8. Estado real hoy: qué existe y qué no

Esta sección es deliberadamente estricta para que ninguna pieza de comunicación prometa de más.

### ✅ Construido y funcionando

- Registro con palabra clave de logia, validación por Secretario, estados de cuenta
- Los siete roles, con permisos aplicados en la base de datos
- Dashboard, Generales, Cumplimientos
- Tesorería completa (5 pestañas + reportes PDF)
- Hospitalería / fondo de beneficencia + informe mensual
- Tenidas, pase de lista, actas, matriz de asistencia, reportes PDF, descarga en ZIP
- Eventos con imagen y adjuntos
- Trabajos por cámara con comentarios y calificaciones
- Buzón de logia y Correspondencia entre logias, ambos con hilos y adjuntos
- Directorio profesional y mensajería interna
- Estadísticas agregadas por logia
- Administración de logias, secretarios, hermanos, palabra clave e identidad visual
- Bitácora de auditoría
- Aviso de privacidad publicado
- Reportes PDF con divisa y logo institucional
- Backend de producción en Supabase, con uso de prueba en vivo; hosting de la app migrando a
  Cloudflare Workers con dominio propio (en proceso de montaje)

### ⏸️ Construido pero desactivado

- **Módulo de Salud completo** (cuestionario, semáforos, histórico, consentimiento,
  estadísticas agregadas). Retirado del menú por decisión de producto; reactivable.

### ❌ Todavía no existe

- **Sitio público / landing de marketing.** Hoy la raíz del sitio redirige directo a
  inicio de sesión. **No hay página pública que explique la plataforma.**
- **Aplicación móvil nativa.** La web es responsive, pero no hay app de tiendas.
- **Acceso con Google.** El botón existe, marcado "próximamente", desactivado.
- **Notificaciones por correo** (validación aprobada, nuevo evento, recordatorio de cápita).
- **Cobro de cápitas en línea.** El tesorero registra pagos; no hay pasarela.
- **Exportación a Excel.** Los reportes son PDF (vía impresión del navegador).
- **Autenticación de dos factores.** Recomendada en la especificación, no implementada.
- **Validación médica formal del cuestionario de salud** y **revisión legal del aviso de
  privacidad por abogado**. Ambas son requisitos previos al despliegue pleno.

---

## 9. Insumos para la estrategia de marketing

### 9.1 Propuestas de valor por audiencia

| Audiencia | Su dolor | Mensaje central |
|---|---|---|
| **Gran Secretaría** | No tiene visión consolidada de la jurisdicción | "Por primera vez, el estado real de las 30+ logias en una sola pantalla — sin exponer un solo dato personal." |
| **Venerables Maestros** | Firman informes que no pueden verificar | "Vea todo lo de su logia, en cualquier momento, sin tocar nada." |
| **Secretarios** | Cargan la operación completa en hojas sueltas | "Su secretaría, ordenada: padrón, tenidas, actas y correspondencia en un solo lugar." |
| **Tesoreros** | Trabajo repetitivo y sin respaldo | "Un clic por hermano y por mes. El estado de cuenta se imprime solo." |
| **Hospitalarios** | El fondo depende de un cuaderno | "El Saco de beneficencia, ligado a su tenida, con informe mensual." |
| **Hermanos** | No saben cómo van ni qué deben | "Sus cápitas, su asistencia y sus trabajos, siempre a la mano." |
| **Hermanos con negocio** | La red masónica no se aprovecha | "El directorio profesional de los hermanos de la jurisdicción." |

### 9.2 Diferenciadores defendibles

1. **Roles propios de la Orden**, no roles genéricos: Venerable Maestro de solo lectura,
   Hospitalario con Saco ligado a tenida, cámaras que filtran trabajos.
2. **Privacidad aplicada, no declarada**: la salud individual es técnicamente inaccesible para
   los administradores.
3. **Continuidad institucional**: el relevo de un oficial no pierde la información.
4. **Documentos con identidad de la Orden**: divisa y logo en cada reporte.
5. **Accesibilidad real para adultos mayores**, tratada como requisito, no como cortesía.
6. **Costo de operación marginal** (~1,000 MXN/mes para toda la jurisdicción).

### 9.3 Objeciones previsibles y cómo responderlas

| Objeción | Respuesta honesta |
|---|---|
| "¿Quién puede ver mis datos de salud?" | Solo usted. Los administradores ven exclusivamente cifras agregadas y anónimas. Puede revocar su consentimiento y borrar sus datos cuando quiera. |
| "¿Y si se filtra la base de datos?" | Los permisos viven en la base de datos, las contraseñas y palabras clave están cifradas, y hay bitácora de accesos. Ningún sistema es invulnerable; este está diseñado para minimizar el daño. |
| "Los hermanos mayores no van a usarla" | Se diseñó para ellos primero: pocos pasos, texto grande, lenguaje llano, funciona en el teléfono. |
| "Ya tenemos WhatsApp" | WhatsApp no distingue cámaras, no deja acuse, no guarda actas ni genera estados de cuenta, y no cumple la ley de datos personales. |
| "¿Quién paga esto?" | Aproximadamente 1,000 MXN al mes para toda la jurisdicción. Debe definirse quién contrata y administra la cuenta. |
| "¿Qué pasa si el hermano programador se va?" | Todo está especificado y versionado: más de 35 capacidades documentadas y 40+ migraciones. El sistema es transferible. |

### 9.4 Riesgos de comunicación (líneas rojas)

- **Nunca** presentar el módulo de salud como diagnóstico, ni omitir el deslinde.
- **Nunca** mostrar datos reales de hermanos en materiales de difusión: usar datos ficticios.
- **Nunca** prometer lo que está en la lista ❌ de §8 como si existiera hoy.
- **Nunca** usar estética de app de consumo: contradice la personalidad institucional definida.
- Considerar la **discreción propia de la Orden** al decidir qué se difunde públicamente y qué
  se comunica solo hacia adentro.

### 9.5 Huecos de marketing que conviene atender

1. **No existe una página pública.** Es el primer entregable natural de marketing: una landing
   institucional en el subdominio que explique la plataforma a hermanos y autoridades.
2. **No hay materiales de inducción**: guía rápida por rol (una hoja para Secretario, una para
   Tesorero, una para Hospitalario, una para el hermano).
3. **No hay un video de recorrido** de 2–3 minutos.
4. **No hay un nombre propio de producto.** Hoy se llama descriptivamente "Plataforma
   Masónica". Definir un nombre e identidad propia es una decisión abierta.
5. **No hay estrategia de adopción por logia**: conviene un plan de despliegue logia por logia,
   empezando por una logia piloto con secretario y tesorero comprometidos.

---

## 10. Decisiones abiertas que afectan la comunicación

Tomadas de la especificación y aún sin resolver:

1. **Catálogo oficial de logias** (nombres, números, orientes) y quién es secretario de cada una.
2. **Validación médica del cuestionario** de salud por la Gran Comisión de Superación Personal.
3. **Revisión legal del aviso de privacidad** y designación del responsable de datos.
4. **Reglas de cápita**: montos, periodicidad, si varían por logia o grado, manejo de adeudos
   históricos.
5. **Política de archivos**: tamaños y tipos permitidos.
6. **Bajas y *post mortem***: qué ocurre con los datos de un hermano que fallece o se retira.
7. **Identidad visual definitiva**: uso del logo y colores institucionales de la Gran Logia.
8. **Hospedaje y responsable técnico**: quién contrata, paga y administra.
9. **Reactivación del módulo de Salud**: cuándo y bajo qué condiciones.

---

## 11. Glosario para quien no conoce el dominio

| Término | Significado |
|---|---|
| **Hermano (HH)** | Miembro de una logia. |
| **Logia** | Unidad organizativa local. Tiene número, oriente y su propia palabra clave de registro. |
| **Oriente** | La ciudad o localidad donde trabaja la logia. |
| **Grado** | Aprendiz < Compañero < Maestro. Determina qué puede ver el hermano. |
| **Cámara** | El espacio de trabajo correspondiente a cada grado (Primera, Segunda, Tercera). |
| **Trabajo / Burilado / Trazado** | Documento de estudio, según la cámara del autor: Aprendiz = Trabajo, Compañero = Burilado, Maestro = Trazado. |
| **Tenida** | Sesión o reunión de la logia. Puede ser ordinaria o extraordinaria. |
| **Cápita** | Cuota periódica que aporta cada hermano. |
| **Saco de beneficencia** | Colecta que se realiza durante la tenida para el fondo de ayuda. |
| **Hospitalario** | Oficial encargado del fondo de beneficencia. |
| **Venerable Maestro** | Máxima autoridad de la logia. |
| **Validación** | Acto por el que el Secretario confirma al hermano y le asigna grado. |
| **Divisa** | `A∴L∴G∴D∴G∴A∴D∴U∴` — "A la Gloria del Gran Arquitecto del Universo". Encabeza los documentos oficiales. |

---

*Documento generado a partir del código fuente y la documentación del proyecto.
Refleja el estado del sistema al 16 de septiembre de 2026.*
