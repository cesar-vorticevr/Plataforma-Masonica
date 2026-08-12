-- ====================================================================
-- Tesorería · Cápitas como cargo con selección de meses.
-- El pago de cápitas deja de marcarse en una matriz y se hace desde un CARGO de categoría 'capita'
-- que cubre uno o varios meses. Al pagarse, la app sincroniza esos meses en `pagos` (fuente que ya
-- leen dashboard/cumplimientos/estadísticas), manteniendo todo consistente.
-- ====================================================================

-- (1) Ampliar el catálogo de categorías de cargo para incluir 'capita'.
alter table cargos drop constraint if exists cargos_categoria_check;
alter table cargos add constraint cargos_categoria_check
  check (categoria in ('capita','aumento_salario','exaltacion','documento','otro'));

-- (2) Meses que cubre un cargo de cápita, como códigos anio*100 + mes (p. ej. 202608 = Ago 2026).
--     Null/'{}' para cargos que no son de cápita.
alter table cargos add column if not exists capita_meses int[];
