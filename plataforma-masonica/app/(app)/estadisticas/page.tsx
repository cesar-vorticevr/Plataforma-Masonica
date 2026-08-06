import { createClient } from "@/lib/supabase/server";
import { cargarPerfil } from "@/lib/data/perfil";
import { esGlobal } from "@/lib/roles";
import { estadisticasCapitas, CapitaLogiaAgg } from "@/lib/data/tesoreria";
import { estadisticasAsistencia, AsistenciaLogiaAgg } from "@/lib/data/tenidas";
import EstadisticasClient from "./EstadisticasClient";

// Server Component: agregado por logia (cápitas y asistencia) para administradores globales.
// El módulo de Salud está desactivado por ahora; sus estadísticas se reactivarán con él.
export const metadata = { title: "Estadísticas · Plataforma Masónica" };

export default async function Estadisticas() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const perfil = await cargarPerfil(supabase, user.id);
  if (!perfil) return null;
  const global = esGlobal(perfil.rol);
  const [capitas, asistencia] = await Promise.all([
    global ? estadisticasCapitas(supabase) : Promise.resolve([] as CapitaLogiaAgg[]),
    global ? estadisticasAsistencia(supabase) : Promise.resolve([] as AsistenciaLogiaAgg[]),
  ]);
  return <EstadisticasClient capitas={capitas} asistencia={asistencia} />;
}
