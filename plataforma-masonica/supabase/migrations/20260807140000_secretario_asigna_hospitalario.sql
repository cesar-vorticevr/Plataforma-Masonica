-- ====================================================================
-- Permitir que el admin de logia (secretario) asigne el rol 'hospitalario' a un hermano de su logia,
-- igual que ya puede asignar 'tesorero'. Se amplía la whitelist del WITH CHECK de perfiles_admin.
-- El Gran Secretario/Master (es_global) sigue sin restricción de rol; el secretario solo puede dejar
-- el rol en hermano/tesorero/hospitalario (nunca escalar a secretario/gran_secretario/master).
-- ====================================================================
drop policy if exists perfiles_admin on perfiles;
create policy perfiles_admin on perfiles for update to authenticated
  using ((select es_global()) or ((select es_admin()) and logia_id = (select mi_logia())))
  with check (
    (select es_global())
    or ((select es_admin()) and logia_id = (select mi_logia())
        and rol = any(array['hermano'::rol_t,'tesorero'::rol_t,'hospitalario'::rol_t]))
  );
