import { Usuario } from "@/lib/types";
import { can, accesoCompleto, esGlobal } from "@/lib/roles";
import { contarNoLeidos } from "@/lib/data/mensajes";
import { contarEventosNuevos } from "@/lib/data/eventos";
import { contarNoLeidos as contarBuzonNoLeidos } from "@/lib/data/buzon";
import { contarNoLeidas as contarCorrespondenciaNoLeidas } from "@/lib/data/correspondencia";
import { createClient } from "@/lib/supabase/client";

export interface NavItem { href: string; label: string; icon: string; show: (u: Usuario) => boolean; badge?: (u: Usuario) => Promise<number> | number; }

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Inicio", icon: "🏛️", show: () => true },
  // Estadísticas: por ahora sin Salud → solo el agregado multi-logia (cápitas/asistencia) para admins globales.
  { href: "/estadisticas", label: "Estadísticas", icon: "📊", show: u => esGlobal(u.rol) },
  // Salud desactivada por ahora (módulo, ruta y datos se conservan para reactivarlo).
  { href: "/generales", label: "Generales", icon: "📋", show: () => true },
  { href: "/cumplimientos", label: "Cumplimientos", icon: "✅", show: u => accesoCompleto(u) },
  // Networking agrupa el Directorio profesional y los Mensajes (pestañas dentro de la sección).
  // El badge muestra los mensajes no leídos, que antes vivían en la entrada "Mensajes".
  { href: "/directorio", label: "Networking", icon: "🤝", show: u => can.directorio(u), badge: u => contarNoLeidos(createClient(), u.id) },
  { href: "/eventos", label: "Eventos", icon: "📅", show: u => accesoCompleto(u), badge: () => contarEventosNuevos(createClient()) },
  { href: "/trabajos", label: "Trabajos", icon: "📜", show: u => can.trabajos(u) },
  { href: "/buzon", label: "Buzón interlogial", icon: "🗂️", show: u => can.buzonInterlogial(u), badge: () => contarBuzonNoLeidos(createClient()) },
  { href: "/correspondencia", label: "Correspondencia", icon: "📨", show: u => can.correspondencia(u), badge: () => contarCorrespondenciaNoLeidas(createClient()) },
  { href: "/tesoreria", label: "Tesorería", icon: "💰", show: u => can.tesoreria(u) },
  { href: "/beneficencia", label: "Hospitalería", icon: "🤲", show: u => can.beneficencia(u) },
  { href: "/tenidas", label: "Tenidas y asistencia", icon: "🗓️", show: u => can.tenidas(u) },
  { href: "/admin", label: "Administración", icon: "⚙️", show: u => can.administrar(u) },
];
