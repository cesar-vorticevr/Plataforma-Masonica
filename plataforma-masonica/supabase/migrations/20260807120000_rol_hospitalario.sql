-- ====================================================================
-- Nuevo rol: hospitalario (oficial que administra la beneficencia de su logia).
-- El valor de enum se agrega en su PROPIA migración: Postgres no permite usar un valor de enum recién
-- creado en la misma transacción, y la tabla/políticas que lo usan van en la migración siguiente.
-- ====================================================================
alter type rol_t add value if not exists 'hospitalario';
