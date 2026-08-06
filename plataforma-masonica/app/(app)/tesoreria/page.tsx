import { createClient } from "@/lib/supabase/server";
import { cargarPerfil } from "@/lib/data/perfil";
import { resolverLogiaActiva } from "@/lib/data/logia-activa";
import { listMiembros, getCapitaConfig, listMovimientos, listCargos } from "@/lib/data/tesoreria";
import TesoreriaClient from "./TesoreriaClient";

// Server Component: carga miembros, cápita, pagos, movimientos (libro de caja) y cargos del año en el
// servidor (RLS por logia). La logia sobre la que opera un admin global viene de la logia activa.
export const metadata = { title: "Tesorería · Plataforma Masónica" };

export default async function Tesoreria() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const perfil = await cargarPerfil(supabase, user.id);
  if (!perfil) return null;
  const { logiaId } = await resolverLogiaActiva(supabase, perfil);
  const anio = new Date().getFullYear();

  const [miembros, config, movimientos, cargos, logiaRow] = await Promise.all([
    listMiembros(supabase, logiaId),
    getCapitaConfig(supabase, logiaId),
    listMovimientos(supabase, logiaId),
    listCargos(supabase, logiaId),
    logiaId
      ? supabase.from("logias").select("nombre,numero,oriente,logo_url").eq("id", logiaId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const logia = (logiaRow?.data ?? null) as { nombre: string; numero: number; oriente: string; logo_url?: string | null } | null;

  return (
    <TesoreriaClient
      anio={anio}
      logiaId={logiaId}
      logia={logia}
      miembros={miembros}
      capita={config.monto}
      periodicidad={config.periodicidad}
      movimientos={movimientos}
      cargos={cargos}
    />
  );
}
