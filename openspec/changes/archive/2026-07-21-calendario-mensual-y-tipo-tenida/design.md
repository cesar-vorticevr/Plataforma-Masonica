## Context

`/tenidas` renderiza en `TenidasClient.tsx` un panel "Calendario" que en realidad es una lista de
`<button>` (una por tenida, ordenadas por fecha desc). No hay estructura de mes ni navegación
temporal. El modelo `Tenida` (`lib/types.ts` y tabla `tenidas`) solo tiene `id, logia_id, titulo,
fecha`. La captura pide título (obligatorio) y fecha.

Dos carencias funcionales y un bug:

1. **Sin calendario real.** El usuario quiere una cuadrícula mensual y elegir mes/año.
2. **Sin clasificación de la tenida.** Falta clase (ordinaria/extraordinaria) y cámara (1ª/2ª/3ª),
   que es como la logia nombra sus trabajos.
3. **Bug al pasar lista.** `marcar()` → `refrescar()` → `setSel(null)` deselecciona la tenida en cada
   marca de asistencia, obligando a re-seleccionarla.

Este cambio es mayormente de aplicación, con un único delta de backend acotado (dos columnas en
`tenidas`, sin tocar RLS).

## Goals / Non-Goals

**Goals:**
- Visualizar las tenidas en una cuadrícula mensual navegable por mes y año.
- Clasificar cada tenida por clase y cámara (ambas obligatorias), con título autogenerado opcional.
- Que pasar lista conserve la tenida seleccionada.
- Reutilizar primitivos de `DESIGN.md`; delta de datos mínimo y seguro (backfill + NOT NULL).

**Non-Goals:**
- No filtrar la asistencia por grado/cámara (la cámara es etiqueta informativa por ahora).
- No añadir edición/borrado de tenidas ni nuevas métricas.
- No introducir librerías de calendario de terceros.
- No evolucionar el sistema de diseño salvo necesidad justificada de un token nuevo.

## Decisions

### 1. Modelo de datos: dos columnas nuevas en `tenidas`, RLS intacta

Se añade a `tenidas` (init en `20260624081113_init_schema.sql`). La **cámara se almacena como el grado
del dominio** (`aprendiz`/`companero`/`maestro` = 1ª/2ª/3ª), reutilizando el vocabulario ya presente
en `perfiles.grado` y en `trabajos`, en lugar de un `smallint` 1/2/3 paralelo:

```sql
-- nueva migración: 20260721120000_tenidas_tipo_clase_camara.sql
alter table tenidas add column clase  text;
alter table tenidas add column camara text;

-- backfill de filas existentes al valor por defecto masónico más común (ordinaria de 1ª cámara)
update tenidas set clase  = 'ordinaria' where clase  is null;
update tenidas set camara = 'aprendiz'  where camara is null;

alter table tenidas
  alter column clase  set not null,
  alter column camara set not null,
  add constraint tenidas_clase_chk  check (clase in ('ordinaria','extraordinaria')),
  add constraint tenidas_camara_chk check (camara in ('aprendiz','companero','maestro'));
```

**RLS sin cambios.** Las políticas de `tenidas` (`tenidas_read`/`tenidas_write`) operan sobre
`logia_id` y el rol; las columnas nuevas no afectan la autorización. El aislamiento por logia sigue
garantizado en el servidor.

_Por qué grado-string y no smallint 1/2/3:_ el dominio ya modela la cámara como grado
(`Camara = "aprendiz" | "companero" | "maestro"`). Reutilizarlo evita dos representaciones paralelas
de "cámara" en el código y hace que un futuro filtrado de asistencia por grado sea una comparación
directa con `perfil.grado`. Se presenta con nombre ordinal vía `CAMARA_ORDINAL_LABEL`.

_Alternativa descartada:_ una tabla catálogo `tipos_tenida` con FK. Innecesaria: son dos enumeraciones
cerradas y pequeñas; `CHECK` + etiquetas en TS es más simple y sin joins. Si el catálogo creciera a
tipos configurables por logia, se reconsideraría.

_Alternativa descartada:_ un tipo `enum` de Postgres para `clase`. `text` + `CHECK` es más fácil de
evolucionar (añadir/renombrar valores) sin `ALTER TYPE`; coherente con el estilo del esquema.

### 2. Tipos y etiquetas (lib/types.ts)

Delta en TypeScript, espejo del delta SQL:

```ts
export type ClaseTenida = "ordinaria" | "extraordinaria";
// `Camara` ya existe en el dominio: "aprendiz" | "companero" | "maestro". Se reutiliza.

export interface Tenida {
  id: string;
  logia_id: string;
  fecha: string;
  titulo: string;
  clase: ClaseTenida;   // NUEVO
  camara: Camara;       // NUEVO (grado del dominio)
}

export const CLASE_LABEL: Record<ClaseTenida, string> = {
  ordinaria: "Ordinaria",
  extraordinaria: "Extraordinaria",
};
// Nombre ordinal de la cámara para tenidas (distinto de CAMARA_LABEL/GRADO_LABEL = nombre del grado).
export const CAMARA_ORDINAL_LABEL: Record<Camara, string> = {
  aprendiz: "Primera Cámara",
  companero: "Segunda Cámara",
  maestro: "Tercera Cámara",
};
```

Se mantienen sincronizados `lib/types.ts` (TS) y la migración (Postgres), según la convención del
proyecto.

### 3. Título opcional autogenerado

El título deja de ser obligatorio. Regla de resolución (en el cliente, antes de persistir):

```
tituloEfectivo = tituloLibre.trim() || `${CLASE_LABEL[clase]} de ${CAMARA_ORDINAL_LABEL[camara]}`
// p. ej. "Ordinaria de Primera Cámara"
```

Se persiste siempre un `titulo` no vacío (autogenerado si el campo libre quedó vacío), de modo que la
columna `titulo not null` no requiere cambio. `clase` y `camara` **sí** son obligatorias en el
formulario (selects con valor por defecto `ordinaria` / `1`, ambos válidos, para que nunca se envíe
vacío).

### 4. Capa de datos (lib/data/tenidas.ts)

`addTenida` amplía su firma para recibir el tipo:

```ts
export async function addTenida(
  sb: SupabaseClient, logiaId: string,
  clase: ClaseTenida, camara: Camara, fechaISO: string, titulo: string,
): Promise<{ error: string | null }> {
  const { error } = await sb.from("tenidas").insert({ logia_id: logiaId, clase, camara, fecha: fechaISO, titulo });
  return { error: error?.message ?? null };
}
```

`listTenidas` ya hace `select("*")`, por lo que traerá `clase` y `camara` sin cambios. `setAsistencia`
no cambia.

### 5. UI: cuadrícula mensual (cliente), sin librerías externas

`TenidasClient` mantiene estado `mesSel`/`anioSel` (init = mes/año actuales) además del `sel` de
tenida. La cuadrícula se calcula con utilidades de fecha propias:

- Filtrar `tenidas` al mes/año en foco → mapa `día → tenida` (normalmente 1 por día).
- Construir la matriz de semanas (celdas de días del mes; relleno inicial según el día de la semana en
  que cae el 1). Semana iniciando en lunes (convención local).
- **Selector:** dos `<Select>` (mes con `MESES`, año con un rango razonable alrededor del actual) +
  botones ‹ › que decrementan/incrementan el mes (con carry de año).
- **Interacción por celda:**
  - Día **con** tenida → `setSel(tenida.id)` (abre "pasar lista"), celda marcada visualmente.
  - Día **vacío** → `setNueva({ ...s, fecha: <fecha ISO del día> })` (precarga el formulario).
  - Día fuera de mes / sin acción → inerte.
- **Estado vacío del mes:** si el mes no tiene tenidas, la cuadrícula se muestra igual (días sin
  marca); no se usa el `Empty` de lista.
- Se **conserva** la gráfica "Tendencia de asistencia por mes" (mide asistencia, no agenda) y el panel
  "Asistencia por hermano".

**Primitivos DESIGN.md reutilizados:** `Card`, `PageTitle`, `Stat`, `Button`, `Input`, `Select`
(para clase/cámara/mes/año), `Empty`. Los estados de celda (día normal / con tenida / seleccionado /
hoy) se resuelven con tokens existentes (`navy`, `slate-*`, `royal`) tal como ya hace la lista actual
(`bg-navy text-white` para seleccionado, `bg-slate-50` para normal). **Objetivo: sin tokens nuevos.**
Si al maquetar la cuadrícula se detecta que un estado necesita un token inexistente, se propondrá el
delta de `DESIGN.md` + `tailwind.config.ts`/`globals.css` en el mismo cambio (ver Open Questions).

_Alternativa descartada:_ una librería de calendario (react-day-picker, FullCalendar). Sobredimensiona
el caso (marcar días con datos propios y navegar mes) y mete estilos/tokens ajenos al sistema; una
cuadrícula propia con Tailwind es más ligera y 100% conforme a `DESIGN.md`.

### 6. Corrección del bug al pasar lista

Separar los dos flujos de refresco:

- `crear()` (alta de tenida) → tras éxito, **limpiar selección + refrescar** (comportamiento actual:
  `setSel(null)` + `router.refresh()`), porque tras crear no hay una tenida "en curso".
- `marcar()` (asistencia) → tras éxito, **solo `router.refresh()`**, conservando `sel`. Así el panel
  de pasar lista permanece abierto en la misma tenida y se pueden marcar varios hermanos seguidos.

`router.refresh()` recarga los datos del servidor (RLS) sin desmontar el estado local `sel`, por lo
que la tenida seleccionada se mantiene tras la recarga.

## Privacidad · quién ve qué

- El calendario y el catálogo no exponen datos nuevos: las tenidas ya eran visibles para la logia; se
  añade cómo se **muestran** (cuadrícula) y cómo se **clasifican** (clase/cámara).
- La cámara **no** filtra visibilidad de asistencia en este cambio; se listan todos los hermanos
  validados de la logia (igual que hoy). No se infiere ni expone el grado de nadie por este medio.
- No toca datos de salud; no hay agregado/anonimizado implicado.
- El aislamiento por logia lo mantiene la RLS existente, sin cambios.

## Risks / Trade-offs

- **[Filas existentes sin clase/cámara]** → El backfill las fija a `ordinaria`/`1ª` antes de imponer
  `NOT NULL`. Riesgo: alguna tenida histórica quede mal clasificada. Mitigación: es el valor más común;
  se puede editar cuando exista la edición de tenidas (fuera de alcance).
- **[Cámara como etiqueta vs. filtro por grado]** → Un aprendiz podría aparecer en la lista de una
  tenida de 3ª cámara. Es una decisión consciente de alcance (simplicidad ahora); documentada como
  mejora futura. No es un riesgo de seguridad (no expone datos sensibles).
- **[Varias tenidas el mismo día]** → El diseño asume 1/día (clic abre directo). Si llegara a haber 2
  en un día, la celda debería resolver un desempate. Mitigación: mostrar la primera y, si el uso real
  lo pide, iterar a un contador/selector (fuera de alcance por decisión del usuario).
- **[Zona horaria en el mapeo día↔tenida]** → `fecha` es `timestamptz`. El mapeo a celda debe usar la
  misma base (fecha local MX) que el resto de la app (`lib/format.fecha`) para no desalinear un día.
  Mitigación: derivar el día con las mismas utilidades de formato ya usadas.

## Migration Plan

- **DB:** aplicar la nueva migración (`ALTER TABLE` + backfill + `NOT NULL` + `CHECK`). Es
  compatible hacia atrás para lectura; el código nuevo empieza a escribir `clase`/`camara`. En local:
  `npx supabase migration up` (o `db reset` si se regenera). Producción: la migración corre en el
  pipeline de Supabase/Vercel.
- **Orden de despliegue:** migración primero (columnas con backfill), luego el código de app que ya
  las usa. Como el backfill deja valores válidos, no hay ventana de datos inválidos.
- **Rollback:** revertir el commit de app; para la DB, un `ALTER TABLE tenidas DROP COLUMN clase,
  DROP COLUMN camara` (las lecturas antiguas ignoraban esas columnas). Sin pérdida de datos de
  tenidas más allá de la clasificación.

## Open Questions

- **Rango de años del selector.** Propuesta: año actual ± unos pocos (p. ej. actual-3 … actual+1),
  suficiente para agenda de logia. A confirmar durante la implementación si se prefiere un rango fijo
  o derivado de los datos.
- **¿La cuadrícula requiere algún token nuevo de `DESIGN.md`?** Objetivo: no. Se confirma al maquetar;
  si hiciera falta (p. ej. un realce de "hoy"), se añade el delta de tema en este mismo cambio.
