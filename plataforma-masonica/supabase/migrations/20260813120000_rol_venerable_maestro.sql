-- Nuevo rol: venerable_maestro (oficial de SOLO LECTURA de su logia).
-- Ve todo (secretaría, tesorería, hospitalería) y descarga reportes, pero NO edita nada.
-- El valor de enum se agrega en su PROPIA migración: Postgres no permite usar un valor de enum
-- recién creado en la misma transacción; las políticas que lo usan van en la migración siguiente.
alter type rol_t add value if not exists 'venerable_maestro';
