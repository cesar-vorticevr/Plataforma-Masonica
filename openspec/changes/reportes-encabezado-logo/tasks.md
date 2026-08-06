## 1. Migración (logo + RPC + bucket) — skills supabase / supabase-postgres-best-practices

- [x] 1.1 `logias.logo_url`; RPC `set_logia_branding` (secretario su logia / global cualquiera).
- [x] 1.2 Bucket público `logos` con RLS de alta/actualización por admin de la logia.
- [x] 1.3 `migration up`; verificar columna, bucket y RPC.

## 2. Encabezado de reportes

- [x] 2.1 `lib/reporte.ts`: `documentoReporte` con divisa A∴L∴G∴D∴G∴A∴D∴U∴ + logo + datos de la logia.
- [x] 2.2 Usar el helper en Tesorería, Beneficencia y Tenidas (cargar `logo_url` en sus páginas/props).

## 3. Admin: identidad de la logia

- [x] 3.1 `lib/data/identidad.ts`: `adminSetLogiaBranding` (sube logo a `logos`, guarda URL + oriente).
- [x] 3.2 `AdminClient`: sección "Identidad de la logia" (subir logo + fijar oriente) para secretario/global.

## 4. Eventos

- [x] 4.1 Imagen del evento en el detalle se muestra completa (`object-contain`, sin recorte).

## 5. Verificación

- [x] 5.1 El secretario fija oriente + logo de su logia (RPC 204); el tesorero no (400 No autorizado).
- [x] 5.2 `npm run typecheck`, `lint`, `check:encoding`, `build` en verde (la divisa ∴ pasa encoding).
