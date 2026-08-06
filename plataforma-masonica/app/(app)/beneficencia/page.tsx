import { createClient } from "@/lib/supabase/server";
import { cargarPerfil } from "@/lib/data/perfil";
import { resolverLogiaActiva } from "@/lib/data/logia-activa";
import { listBeneficencia } from "@/lib/data/beneficencia";
import { listTenidas } from "@/lib/data/tenidas";
import BeneficenciaClient from "./BeneficenciaClient";

// Server Component: carga los movimientos del fondo de beneficencia y las tenidas de la logia (RLS por
// logia). El hospitalario administra; el secretario ve en solo lectura (lo decide el cliente por rol).
export const metadata = { title: "Beneficencia · Plataforma Masónica" };

export default async function Beneficencia() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const perfil = await cargarPerfil(supabase, user.id);
  if (!perfil) return null;
  const { logiaId } = await resolverLogiaActiva(supabase, perfil);

  const [movimientos, tenidas, logiaRow] = await Promise.all([
    listBeneficencia(supabase, logiaId),
    listTenidas(supabase, logiaId),
    logiaId
      ? supabase.from("logias").select("nombre,numero,oriente,logo_url").eq("id", logiaId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const logia = (logiaRow?.data ?? null) as { nombre: string; numero: number; oriente: string; logo_url?: string | null } | null;

  return (
    <BeneficenciaClient
      logiaId={logiaId}
      logia={logia}
      movimientos={movimientos}
      tenidas={tenidas.map(t => ({ id: t.id, titulo: t.titulo, fecha: t.fecha }))}
    />
  );
}
