-- Catálogo de tipo de tenida: clase (ordinaria/extraordinaria) y cámara (1ª/2ª/3ª).
--
-- Cada tenida pasa a declarar su clase y su cámara, ambas OBLIGATORIAS y validadas en el
-- servidor con CHECK. La cámara se almacena como el GRADO del dominio (aprendiz/companero/
-- maestro = 1ª/2ª/3ª cámara), reutilizando el vocabulario ya existente (perfiles.grado,
-- trabajos). Es una etiqueta informativa del tipo de trabajo; NO cambia la autorización: las
-- políticas RLS de `tenidas` operan sobre logia_id y rol y no se tocan.
--
-- Estrategia segura para filas existentes: se añaden las columnas nullable, se rellenan con
-- el valor más común (ordinaria / 1ª cámara = aprendiz) y recién entonces se imponen NOT NULL +
-- CHECK, de modo que nunca hay una ventana con datos inválidos.
--
-- ROLLBACK (manual, si se necesita revertir):
--   alter table tenidas
--     drop constraint if exists tenidas_clase_chk,
--     drop constraint if exists tenidas_camara_chk,
--     drop column if exists clase,
--     drop column if exists camara;

-- 1) Columnas nullable
alter table tenidas add column if not exists clase  text;
alter table tenidas add column if not exists camara text;

-- 2) Backfill de filas existentes al valor por defecto masónico más común
update tenidas set clase  = 'ordinaria' where clase  is null;
update tenidas set camara = 'aprendiz'  where camara is null;

-- 3) Imponer obligatoriedad y dominio
alter table tenidas
  alter column clase  set not null,
  alter column camara set not null,
  add constraint tenidas_clase_chk  check (clase in ('ordinaria', 'extraordinaria')),
  add constraint tenidas_camara_chk check (camara in ('aprendiz', 'companero', 'maestro'));
