// Trabajos por cámara (Supabase + Storage). RLS: misma logia y nivel(camara) <= nivel(mi_grado()).
// Módulo agnóstico: recibe el SupabaseClient por parámetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { Trabajo, Camara, TrabajoComentario, TrabajoCalificacion } from "../types";

const BUCKET = "trabajos";

export async function listTrabajos(sb: SupabaseClient): Promise<Trabajo[]> {
  const { data } = await sb
    .from("trabajos")
    .select("id,usuario_id,logia_id,titulo,descripcion,camara,archivo_url,archivo_nombre,autor_nombre,fecha")
    .order("fecha", { ascending: false });
  return (data ?? []) as Trabajo[];
}

export async function subir(
  sb: SupabaseClient, usuarioId: string, logiaId: string, titulo: string, descripcion: string,
  camara: Camara, file: File, autorNombre: string,
): Promise<{ error: string | null }> {
  const id = crypto.randomUUID();
  const ruta = `${id}/${crypto.randomUUID()}-${file.name}`;

  // Insertar la fila primero: la RLS de Storage requiere que exista para subir.
  const { error: insErr } = await sb.from("trabajos").insert({
    id, usuario_id: usuarioId, logia_id: logiaId, titulo, descripcion: descripcion || null,
    camara, archivo_url: ruta, archivo_nombre: file.name, autor_nombre: autorNombre,
  });
  if (insErr) return { error: insErr.message };

  const up = await sb.storage.from(BUCKET).upload(ruta, file);
  if (up.error) return { error: up.error.message };
  return { error: null };
}

export async function urlDescarga(sb: SupabaseClient, ruta: string): Promise<string | null> {
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}

// ---- Editar / eliminar (solo el autor; RLS lo respalda) ----
export async function editarTrabajo(
  sb: SupabaseClient, id: string, campos: { titulo: string; descripcion: string; camara: Camara },
): Promise<{ error: string | null }> {
  const { error } = await sb.from("trabajos")
    .update({ titulo: campos.titulo, descripcion: campos.descripcion || null, camara: campos.camara })
    .eq("id", id);
  return { error: error?.message ?? null };
}

export async function eliminarTrabajo(sb: SupabaseClient, id: string, archivoRuta?: string): Promise<{ error: string | null }> {
  if (archivoRuta) await sb.storage.from(BUCKET).remove([archivoRuta]); // borra el archivo mientras la fila existe (RLS)
  const { error } = await sb.from("trabajos").delete().eq("id", id);    // cascade elimina comentarios y calificaciones
  return { error: error?.message ?? null };
}

// ---- Comentarios (visibles para quien ve el trabajo) ----
export async function listComentarios(sb: SupabaseClient): Promise<TrabajoComentario[]> {
  const { data } = await sb
    .from("trabajo_comentarios").select("id,trabajo_id,usuario_id,autor_nombre,cuerpo,fecha")
    .order("fecha", { ascending: true });
  return (data ?? []) as TrabajoComentario[];
}

export async function agregarComentario(
  sb: SupabaseClient, trabajoId: string, usuarioId: string, autorNombre: string, cuerpo: string,
): Promise<{ error: string | null }> {
  const { error } = await sb.from("trabajo_comentarios")
    .insert({ trabajo_id: trabajoId, usuario_id: usuarioId, autor_nombre: autorNombre, cuerpo });
  return { error: error?.message ?? null };
}

export async function eliminarComentario(sb: SupabaseClient, id: string): Promise<void> {
  await sb.from("trabajo_comentarios").delete().eq("id", id);
}

// ---- Calificaciones (1–5, una por hermano; upsert) ----
export async function listCalificaciones(sb: SupabaseClient): Promise<TrabajoCalificacion[]> {
  const { data } = await sb
    .from("trabajo_calificaciones").select("trabajo_id,usuario_id,estrellas,fecha");
  return (data ?? []) as TrabajoCalificacion[];
}

export async function calificar(sb: SupabaseClient, trabajoId: string, usuarioId: string, estrellas: number): Promise<{ error: string | null }> {
  const { error } = await sb.from("trabajo_calificaciones")
    .upsert({ trabajo_id: trabajoId, usuario_id: usuarioId, estrellas }, { onConflict: "trabajo_id,usuario_id" });
  return { error: error?.message ?? null };
}
