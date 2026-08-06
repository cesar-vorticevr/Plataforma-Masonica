import { createClient } from "@/lib/supabase/server";
import { listBuzon, listHermanosLogia } from "@/lib/data/buzon";
import BuzonClient from "./BuzonClient";

// Server Component: mensajes del buzón de la logia (RLS: autor/destinatarios) + hermanos de la logia
// para elegir destinatarios (RPC segura). El agrupado por hilo lo hace el cliente.
export const metadata = { title: "Buzón · Plataforma Masónica" };

export default async function Buzon() {
  const supabase = await createClient();
  const [mensajes, hermanos] = await Promise.all([
    listBuzon(supabase),
    listHermanosLogia(supabase),
  ]);
  return <BuzonClient mensajes={mensajes} hermanos={hermanos} />;
}
