## Why

En `/tenidas` el panel titulado "Calendario" no es un calendario: es una **lista vertical de
botones** (una tenida por fila) que crece sin estructura temporal. Cuesta ubicar en qué día cae cada
tenida y no hay forma de navegar por mes/año. El usuario pidió verlas en una **cuadrícula mensual**
donde solo se elige mes y año.

Al capturar una tenida hoy solo se pide **título y fecha**; falta el dato masónico que las clasifica:
su **clase** (ordinaria / extraordinaria) y su **cámara** (primera / segunda / tercera). Sin ese
catálogo, las tenidas no reflejan el tipo real de trabajo y el título se escribe a mano cada vez.

Además hay un **bug de usabilidad al pasar lista**: en `TenidasClient.tsx`, `marcar()` llama a
`refrescar()`, que hace `setSel(null)` antes de `router.refresh()`. Marcar la asistencia de un
hermano **deselecciona la tenida**, así que el usuario cae de vuelta a "Selecciona una tenida" y
debe re-seleccionarla por cada hermano. Es indistinguible de un fallo para quien pasa lista.

Pertenece a la **Fase 2 (Administración · tenidas)** del roadmap: completar la gestión de tenidas
para que refleje el trabajo real de la logia. No requiere resolver ninguna decisión abierta del §11
del `.docx`.

## What Changes

- **Vista de calendario mensual.** El panel "Calendario" SHALL mostrar una **cuadrícula de mes**
  (7 columnas, semanas por fila) donde cada tenida aparece en su día. El usuario SHALL poder navegar
  con un selector de **mes y año** (desplegables) y flechas anterior/siguiente. Un día con tenida al
  hacer clic la SHALL seleccionar para pasar lista; un día vacío al hacer clic SHALL **precargar esa
  fecha** en el formulario "Nueva tenida". Se conserva la gráfica "Tendencia de asistencia por mes".
- **Catálogo de tipo de tenida.** Cada tenida SHALL declarar una **clase** (`ordinaria` |
  `extraordinaria`) y una **cámara** (primera | segunda | tercera), **ambas obligatorias**. La cámara
  se almacena como el **grado del dominio** (`aprendiz` | `companero` | `maestro`), reutilizando el
  tipo `Camara` ya existente, y se presenta con nombre ordinal ("Primera/Segunda/Tercera Cámara"). El
  formulario de alta SHALL ofrecer estos catálogos como selects. La cámara es **solo etiqueta
  informativa**: al pasar lista se listan **todos** los hermanos validados de la logia, sin filtrar
  por grado.
- **Título opcional autogenerado.** El título SHALL poder autogenerarse desde el catálogo (p. ej.
  "Ordinaria de Primera Cámara"), con un campo libre **opcional** para casos especiales. Esto cambia
  el título de **obligatorio a opcional** respecto a la spec actual.
- **Corrección al pasar lista.** Marcar asistencia SHALL **conservar la tenida seleccionada**: solo
  refresca los datos, sin deseleccionar. El alta de tenida sigue limpiando la selección tras el éxito.

## Non-goals

- **No se filtra la asistencia por grado.** Aunque la cámara equivale al grado (1ª=aprendiz,
  2ª=compañero, 3ª=maestro), en este cambio la cámara es solo una etiqueta; se listan todos los
  hermanos. El filtrado por grado queda como posible mejora futura.
- No se añade edición ni borrado de tenidas.
- No cambian las políticas RLS ni el aislamiento por logia/grado (misma tabla `tenidas`, mismas
  políticas). No toca datos de salud.
- No se introduce una librería de calendario de terceros; la cuadrícula se construye con los
  primitivos existentes y utilidades de fecha propias.
- No se evoluciona el sistema de diseño salvo que la cuadrícula requiera un token nuevo (se evalúa en
  `design.md`; el objetivo es cumplir `DESIGN.md` tal cual).

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `tenidas`: se **modifica** el requisito "Calendario de tenidas por logia" para que la visualización
  sea una cuadrícula mensual navegable por mes/año y para que el título sea opcional (autogenerado del
  catálogo); se **añade** el requisito "Tipo de tenida (clase y cámara)"; y se **refuerza** el
  requisito de registro de asistencia para que pasar lista conserve la tenida seleccionada.

## Impact

- **Modelo de datos (backend):**
  - `plataforma-masonica/supabase/migrations/`: nueva migración que añade a `tenidas` las columnas
    `clase text` y `camara text`, con `CHECK` y backfill de filas existentes (`ordinaria` /
    `aprendiz`), luego `NOT NULL`. **RLS sin cambios.**
  - `plataforma-masonica/lib/types.ts`: extender `Tenida` con `clase` y `camara` (reutilizando el
    tipo `Camara` existente); añadir `ClaseTenida`, `CLASE_LABEL` y `CAMARA_ORDINAL_LABEL`.
- **Capa de datos:** `plataforma-masonica/lib/data/tenidas.ts`: `addTenida` recibe `clase`, `camara`
  y título opcional; `listTenidas` ya trae `*` (incluirá las columnas nuevas).
- **UI (cliente):** `plataforma-masonica/app/(app)/tenidas/TenidasClient.tsx`: componente de
  cuadrícula mensual + estado mes/año, selects de clase/cámara, título opcional con autogenerado,
  precarga de fecha por clic en día vacío, y la corrección de `marcar()`. Cumple `DESIGN.md` y se
  apoya en las skills **impeccable** + **ui-ux-pro-max**.
- **Permisos:** no cambia el modelo. La cámara no restringe visibilidad ni escritura; el aislamiento
  por logia lo sigue garantizando la RLS existente. No toca datos sensibles de salud.
