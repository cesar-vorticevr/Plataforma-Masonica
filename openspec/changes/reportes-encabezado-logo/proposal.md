## Why

Los reportes en PDF (Tesorería, Beneficencia, Tenidas) no llevaban la **divisa masónica** ni el **logo
de la logia**, y no había forma de que el secretario subiera el logo ni ajustara el oriente de su
logia. Se agrega el encabezado institucional a todos los reportes y la gestión de identidad de la logia
por el secretario.

Fase del roadmap: **Fase 5 (mejoras / reportes).** Toca permisos (secretario edita su logia) y branding.

## What Changes

- **Encabezado de reportes:** helper compartido `lib/reporte.ts` (`documentoReporte`) que arma todo PDF
  con la divisa **A∴L∴G∴D∴G∴A∴D∴U∴** centrada arriba y, a la izquierda, el **logo** de la logia junto a
  su nombre y oriente. Lo usan los reportes de Tesorería, Beneficencia y Tenidas.
- **Logo y oriente por el secretario:** `logias.logo_url`; RPC `set_logia_branding(logia, oriente,
  logo_url)` que autoriza al **secretario** sobre **su** logia (y a los admins globales sobre
  cualquiera); bucket **público** `logos` (el logo se embebe en los PDF) con alta acotada al admin de
  la logia. Sección **"Identidad de la logia"** en Administración (subir logo + fijar oriente).
- **Imagen de evento sin recorte:** en el detalle del evento la foto se muestra **completa**
  (`object-contain`, hasta 75vh) en lugar de recortada.

## Capabilities

### Modified Capabilities
- `identidad-acceso`: el secretario puede subir el **logo** y fijar el **oriente** de su logia; los
  reportes muestran el encabezado institucional con la divisa y el logo.

## Impact

- **Base de datos:** `logias.logo_url`; RPC `set_logia_branding`; bucket público `logos` con RLS de alta.
- **Código:** `lib/reporte.ts` (nuevo), `lib/types.ts` (`Logia.logo_url`), `lib/data/identidad.ts`
  (`adminSetLogiaBranding`), `admin/AdminClient.tsx` (Identidad de la logia), páginas y clients de
  Tesorería/Beneficencia/Tenidas (cargan `logo_url` y usan `documentoReporte`), `eventos/EventosClient`
  (imagen completa).
- **Seguridad:** el secretario solo edita el oriente/logo de **su** logia (RPC + storage por carpeta de logia).

## Non-goals

- Editar nombre/número de la logia por el secretario (sigue siendo de admin global).
- Optimización de imágenes (`next/image`) para el logo (bucket público, `<img>`).
- Encabezado en reportes que aún no existen (se agregará al crearlos, reutilizando el helper).
