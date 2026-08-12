// Acceso a datos de Tenidas/asistencia (Supabase). RLS: acotado a la logia del administrador.
// Módulo agnóstico: recibe el SupabaseClient por parámetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { Tenida, ClaseTenida, Camara } from "../types";

export interface MiembroTenida { id: string; nombre: string; fecha_inicio: string | null; fecha_registro: string }
export interface AsistenciaRow { tenida_id: string; usuario_id: string; presente: boolean }

export async function listTenidas(sb: SupabaseClient, logiaId: string): Promise<Tenida[]> {
  const { data } = await sb.from("tenidas").select("*").eq("logia_id", logiaId).order("fecha", { ascending: false });
  return (data ?? []) as Tenida[];
}

// El título ya viene resuelto por el cliente (libre o autogenerado del catálogo), nunca vacío.
export async function addTenida(
  sb: SupabaseClient, logiaId: string,
  clase: ClaseTenida, camara: Camara, fechaISO: string, titulo: string,
): Promise<{ error: string | null }> {
  const { error } = await sb.from("tenidas").insert({ logia_id: logiaId, clase, camara, fecha: fechaISO, titulo });
  return { error: error?.message ?? null };
}

// Edición de una tenida existente (mismos campos que el alta). RLS: solo secretario de su logia / master.
export async function updateTenida(
  sb: SupabaseClient, id: string,
  clase: ClaseTenida, camara: Camara, fechaISO: string, titulo: string,
): Promise<{ error: string | null }> {
  const { error } = await sb.from("tenidas").update({ clase, camara, fecha: fechaISO, titulo }).eq("id", id);
  return { error: error?.message ?? null };
}

// Elimina una tenida; sus asistencias se borran en cascada (FK on delete cascade). RLS acota por logia.
export async function deleteTenida(sb: SupabaseClient, id: string): Promise<{ error: string | null }> {
  const { error } = await sb.from("tenidas").delete().eq("id", id);
  return { error: error?.message ?? null };
}

// ---- Actas de la tenida (bucket privado 'actas'; una por tenida, reemplazable) ----

// Sube (o reemplaza) el acta de una tenida. Guarda la referencia en tenidas y borra el acta previa.
export async function subirActa(
  sb: SupabaseClient, tenida: { id: string; logia_id: string; acta_path?: string | null }, file: File,
): Promise<{ error: string | null }> {
  const limpio = file.name.replace(/[^\w.\-]+/g, "_");
  const ruta = `${tenida.logia_id}/${tenida.id}-${crypto.randomUUID()}-${limpio}`;
  const up = await sb.storage.from("actas").upload(ruta, file, { contentType: file.type || undefined });
  if (up.error) return { error: up.error.message };
  const { error } = await sb.from("tenidas").update({ acta_path: ruta, acta_nombre: file.name }).eq("id", tenida.id);
  if (error) { await sb.storage.from("actas").remove([ruta]); return { error: error.message }; }
  // Elimina el archivo anterior para no dejar huérfanos.
  if (tenida.acta_path && tenida.acta_path !== ruta) await sb.storage.from("actas").remove([tenida.acta_path]);
  return { error: null };
}

// URL firmada para descargar/leer un acta (bucket privado). `descargarComo` fuerza la descarga con nombre.
export async function urlActa(sb: SupabaseClient, path: string, descargarComo?: string): Promise<string | null> {
  const { data } = await sb.storage.from("actas").createSignedUrl(path, 120, descargarComo ? { download: descargarComo } : undefined);
  return data?.signedUrl ?? null;
}

// Elimina el acta de una tenida (archivo + referencia).
export async function eliminarActa(
  sb: SupabaseClient, tenida: { id: string; acta_path?: string | null },
): Promise<{ error: string | null }> {
  if (tenida.acta_path) {
    const r = await sb.storage.from("actas").remove([tenida.acta_path]);
    if (r.error) return { error: r.error.message };
  }
  const { error } = await sb.from("tenidas").update({ acta_path: null, acta_nombre: null }).eq("id", tenida.id);
  return { error: error?.message ?? null };
}

export async function listMiembros(sb: SupabaseClient, logiaId: string): Promise<MiembroTenida[]> {
  const { data } = await sb
    .from("perfiles").select("id,nombre,fecha_inicio,fecha_registro")
    .eq("logia_id", logiaId).eq("estado", "validado").order("nombre");
  return (data ?? []) as MiembroTenida[];
}

// Asistencias de la logia (la RLS las acota a las tenidas de la logia del administrador).
export async function listAsistencias(sb: SupabaseClient): Promise<AsistenciaRow[]> {
  const { data } = await sb.from("asistencias").select("tenida_id,usuario_id,presente");
  return (data ?? []) as AsistenciaRow[];
}

export async function setAsistencia(sb: SupabaseClient, tenidaId: string, usuarioId: string, presente: boolean): Promise<{ error: string | null }> {
  const { error } = await sb.from("asistencias").upsert(
    { tenida_id: tenidaId, usuario_id: usuarioId, presente },
    { onConflict: "tenida_id,usuario_id" },
  );
  return { error: error?.message ?? null };
}

export interface AsistenciaLogiaAgg {
  logia_id: string; nombre: string; numero: number;
  tenidas: number; presentes: number; registros: number; asistencia_pct: number;
}

// Vista AGREGADA de asistencia por logia (RPC security definer). Para master/Gran Secretario.
export async function estadisticasAsistencia(sb: SupabaseClient): Promise<AsistenciaLogiaAgg[]> {
  const { data } = await sb.rpc("estadisticas_asistencia");
  return ((data ?? []) as AsistenciaLogiaAgg[]);
}
