// Acceso a datos de Eventos (Supabase). RLS: lectura de globales + de la logia; publicación acotada por rol.
// Módulo agnóstico: recibe el SupabaseClient por parámetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { Evento } from "../types";

export async function listEventos(sb: SupabaseClient): Promise<Evento[]> {
  const { data } = await sb.from("eventos").select("*").order("fecha_evento", { ascending: false });
  return (data ?? []) as Evento[];
}

const BUCKET = "eventos";

export interface NuevoEvento {
  titulo: string; descripcion: string; fecha_evento: string;
  alcance: "logia" | "global"; logia_id: string | null; autor_id: string;
}

export async function addEvento(sb: SupabaseClient, ev: NuevoEvento, files: File[] = [], imagen?: File | null): Promise<{ error: string | null }> {
  const id = crypto.randomUUID();
  const adjuntos = files.map(f => ({
    nombre: f.name,
    tipo: f.name.split(".").pop()?.toLowerCase() ?? "file",
    ruta: `${id}/${crypto.randomUUID()}-${f.name}`,
  }));
  const imagenRuta = imagen ? `${id}/img-${crypto.randomUUID()}-${imagen.name}` : null;
  // Insertar primero: la RLS de Storage requiere que el evento exista para subir.
  const { error } = await sb.from("eventos").insert({ id, ...ev, adjuntos, imagen_url: imagenRuta });
  if (error) return { error: error.message };
  for (let i = 0; i < files.length; i++) {
    const up = await sb.storage.from(BUCKET).upload(adjuntos[i].ruta, files[i]);
    if (up.error) return { error: up.error.message };
  }
  if (imagen && imagenRuta) {
    const up = await sb.storage.from(BUCKET).upload(imagenRuta, imagen);
    if (up.error) return { error: up.error.message };
  }
  return { error: null };
}

export interface CamposEvento {
  titulo: string; descripcion: string; fecha_evento: string;
  alcance: "logia" | "global"; logia_id: string | null;
}

// Editar un evento (solo autor / admin de su logia; RLS lo respalda). Opcional: reemplazar la imagen.
export async function editarEvento(sb: SupabaseClient, id: string, campos: CamposEvento, imagen?: File | null): Promise<{ error: string | null }> {
  let imagen_url: string | undefined;
  if (imagen) {
    const ruta = `${id}/img-${crypto.randomUUID()}-${imagen.name}`;
    const up = await sb.storage.from(BUCKET).upload(ruta, imagen);
    if (up.error) return { error: up.error.message };
    imagen_url = ruta;
  }
  const { error } = await sb.from("eventos")
    .update({ ...campos, ...(imagen_url ? { imagen_url } : {}) })
    .eq("id", id);
  return { error: error?.message ?? null };
}

export async function eliminarEvento(sb: SupabaseClient, id: string): Promise<{ error: string | null }> {
  const { error } = await sb.from("eventos").delete().eq("id", id);
  return { error: error?.message ?? null };
}

export async function urlDescargaEvento(sb: SupabaseClient, ruta: string): Promise<string | null> {
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}

// Badge de no vistos: cuenta eventos visibles publicados tras el último visto del hermano (RPC).
export async function contarEventosNuevos(sb: SupabaseClient): Promise<number> {
  const { data } = await sb.rpc("contar_eventos_nuevos");
  return (data as number | null) ?? 0;
}

// Marca todos los eventos como vistos para el hermano actual (al abrir /eventos).
export async function marcarEventosVistos(sb: SupabaseClient): Promise<void> {
  await sb.rpc("marcar_eventos_vistos");
}
