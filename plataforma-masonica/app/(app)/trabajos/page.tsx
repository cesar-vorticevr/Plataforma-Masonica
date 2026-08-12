import { createClient } from "@/lib/supabase/server";
import { listTrabajos, listComentarios, listCalificaciones } from "@/lib/data/trabajos";
import TrabajosClient from "./TrabajosClient";

// Server Component: trabajos visibles para el grado (RLS) + comentarios y calificaciones visibles.
export const metadata = { title: "Trabajos · Plataforma Masónica" };

export default async function TrabajosPage() {
  const supabase = await createClient();
  const [trabajos, comentarios, calificaciones] = await Promise.all([
    listTrabajos(supabase),
    listComentarios(supabase),
    listCalificaciones(supabase),
  ]);
  return <TrabajosClient trabajos={trabajos} comentarios={comentarios} calificaciones={calificaciones} />;
}
