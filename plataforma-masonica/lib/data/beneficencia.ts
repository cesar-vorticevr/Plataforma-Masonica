// Acceso a datos del fondo de Beneficencia (Supabase). RLS: hospitalario/master editan; secretario
// solo lee; todo acotado a la logia. Módulo agnóstico: recibe el SupabaseClient por parámetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { BeneficenciaMovimiento } from "../types";

export async function listBeneficencia(sb: SupabaseClient, logiaId: string): Promise<BeneficenciaMovimiento[]> {
  const { data } = await sb
    .from("beneficencia").select("id,logia_id,tipo,fecha,concepto,monto,folio,tenida_id,registrado_por,created_at")
    .eq("logia_id", logiaId).order("fecha", { ascending: false }).order("created_at", { ascending: false });
  return (data ?? []) as BeneficenciaMovimiento[];
}

export interface NuevoIngresoBeneficencia {
  logia_id: string; tenida_id: string; fecha: string; concepto: string; monto: number; folio: string | null;
}

// Ingreso SIEMPRE ligado a una tenida (Saco de beneficencia). La fecha es la de la tenida.
export async function crearIngresoTenida(sb: SupabaseClient, i: NuevoIngresoBeneficencia, registradoPor: string): Promise<{ error: string | null }> {
  const { error } = await sb.from("beneficencia").insert({
    logia_id: i.logia_id, tipo: "ingreso", tenida_id: i.tenida_id, fecha: i.fecha,
    concepto: i.concepto.trim() || "Saco de beneficencia", monto: i.monto, folio: i.folio || null,
    registrado_por: registradoPor,
  });
  return { error: error?.message ?? null };
}

export interface NuevoEgresoBeneficencia {
  logia_id: string; fecha: string; concepto: string; monto: number; folio: string | null;
}

export async function crearEgreso(sb: SupabaseClient, e: NuevoEgresoBeneficencia, registradoPor: string): Promise<{ error: string | null }> {
  const { error } = await sb.from("beneficencia").insert({
    logia_id: e.logia_id, tipo: "egreso", tenida_id: null, fecha: e.fecha,
    concepto: e.concepto.trim(), monto: e.monto, folio: e.folio || null, registrado_por: registradoPor,
  });
  return { error: error?.message ?? null };
}

export async function eliminarBeneficencia(sb: SupabaseClient, id: string): Promise<void> {
  await sb.from("beneficencia").delete().eq("id", id);
}
