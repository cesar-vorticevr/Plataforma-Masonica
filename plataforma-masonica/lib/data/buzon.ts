// Buzón de la logia (Supabase + Storage): mensajería DIRIGIDA entre hermanos de LA MISMA logia, con
// hilos y adjuntos. RLS: solo autor/destinatarios (buzon_read). El alta y el marcado de leído pasan por
// RPC security definer (validan logia y participación en el hilo). Módulo agnóstico: recibe el client.
import type { SupabaseClient } from "@supabase/supabase-js";
import { BuzonMensaje } from "../types";

const BUCKET = "buzon";

export interface HermanoLogia { id: string; nombre: string }

// Hermanos validados de la propia logia (para elegir destinatarios). RPC security definer: un hermano
// común no puede leer otros perfiles por RLS, pero sí ver a sus hermanos de logia (id + nombre).
export async function listHermanosLogia(sb: SupabaseClient): Promise<HermanoLogia[]> {
  const { data } = await sb.rpc("listar_hermanos_logia");
  return ((data ?? []) as HermanoLogia[]);
}

export async function listBuzon(sb: SupabaseClient): Promise<BuzonMensaje[]> {
  // La RLS deja solo los mensajes donde soy autor o destinatario.
  const { data } = await sb
    .from("buzon").select("id,logia_id,hilo_id,autor_id,destinatarios,asunto,cuerpo,adjuntos,fecha,leido_por")
    .order("fecha", { ascending: true });
  return (data ?? []) as BuzonMensaje[];
}

export interface EnvioBuzon {
  hilo?: string | null;            // null = mensaje raíz; id de hilo = respuesta
  destinatarios: string[];
  asunto: string;
  cuerpo: string;
}

// Envía un mensaje (o respuesta). Genera el id en el cliente para poder subir los adjuntos a
// `${id}/...`; la RPC valida logia/hilo e inserta la fila; luego se suben los archivos.
export async function enviarBuzon(sb: SupabaseClient, envio: EnvioBuzon, files: File[]): Promise<{ error: string | null }> {
  const id = crypto.randomUUID();
  const adjuntos = files.map(f => ({
    nombre: f.name,
    tipo: f.name.split(".").pop()?.toLowerCase() ?? "file",
    ruta: `${id}/${crypto.randomUUID()}-${f.name}`,
  }));
  const { error: rpcErr } = await sb.rpc("enviar_buzon", {
    p_id: id, p_hilo: envio.hilo ?? null, p_destinatarios: envio.destinatarios,
    p_asunto: envio.asunto, p_cuerpo: envio.cuerpo, p_adjuntos: adjuntos,
  });
  if (rpcErr) return { error: rpcErr.message };
  for (let i = 0; i < files.length; i++) {
    const up = await sb.storage.from(BUCKET).upload(adjuntos[i].ruta, files[i]);
    if (up.error) return { error: up.error.message };
  }
  return { error: null };
}

export async function marcarLeido(sb: SupabaseClient, id: string): Promise<void> {
  await sb.rpc("marcar_buzon_leido", { p_id: id });
}

export async function urlDescarga(sb: SupabaseClient, ruta: string): Promise<string | null> {
  const { data } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}

export async function contarNoLeidos(sb: SupabaseClient): Promise<number> {
  const { data } = await sb.rpc("contar_buzon_no_leidos");
  return (data as number | null) ?? 0;
}
