-- Lista de hermanos validados de la propia logia, para elegir destinatarios en el buzón.
-- Necesaria porque perfiles_self NO deja a un hermano común leer otros perfiles. Es security definer y
-- SOLO devuelve id y nombre (no datos sensibles) de la MISMA logia del llamante; equivalente a lo que
-- ya ve en el directorio. No recibe parámetros: se acota a mi_logia().
create or replace function listar_hermanos_logia()
  returns table (id uuid, nombre text)
  language sql security definer set search_path = public stable as $$
  select p.id, p.nombre
  from perfiles p
  where p.logia_id = mi_logia() and p.estado = 'validado'
  order by p.nombre;
$$;
revoke all on function listar_hermanos_logia() from public, anon;
grant execute on function listar_hermanos_logia() to authenticated;
