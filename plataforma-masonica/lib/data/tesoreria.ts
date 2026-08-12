// Acceso a datos de Tesorería (Supabase). RLS: tesorero/secretario/master de su logia.
// Módulo agnóstico: recibe el SupabaseClient por parámetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { Rol, Movimiento, Cargo, TipoMovimiento, CategoriaCargo } from "../types";

export interface MiembroTesoreria {
  id: string; nombre: string; rol: Rol; fecha_registro: string; fecha_inicio: string | null;
}
export interface PagoRow { usuario_id: string; mes: number; pagado: boolean; monto: number }

export async function listMiembros(sb: SupabaseClient, logiaId: string): Promise<MiembroTesoreria[]> {
  const { data } = await sb
    .from("perfiles").select("id,nombre,rol,fecha_registro,fecha_inicio")
    .eq("logia_id", logiaId).order("nombre");
  return (data ?? []) as MiembroTesoreria[];
}

export async function getCapita(sb: SupabaseClient, logiaId: string): Promise<number> {
  const { data } = await sb.from("config_capitas").select("monto").eq("logia_id", logiaId).maybeSingle();
  return (data?.monto as number | undefined) ?? 0;
}

export interface CapitaConfig { monto: number; periodicidad: string }

export async function getCapitaConfig(sb: SupabaseClient, logiaId: string): Promise<CapitaConfig> {
  const { data } = await sb.from("config_capitas").select("monto,periodicidad").eq("logia_id", logiaId).maybeSingle();
  return { monto: (data?.monto as number | undefined) ?? 0, periodicidad: (data?.periodicidad as string | undefined) ?? "mensual" };
}

export async function setCapita(sb: SupabaseClient, logiaId: string, monto: number): Promise<void> {
  await sb.from("config_capitas").upsert({ logia_id: logiaId, monto, periodicidad: "mensual" }, { onConflict: "logia_id" });
}

// Pagos de la logia para un año. La RLS de `pagos` ya acota a la logia del tesorero/secretario.
export async function listPagos(sb: SupabaseClient, anio: number): Promise<PagoRow[]> {
  const { data } = await sb.from("pagos").select("usuario_id,mes,pagado,monto").eq("anio", anio);
  return (data ?? []) as PagoRow[];
}

export async function setPago(
  sb: SupabaseClient, usuarioId: string, anio: number, mes: number, pagado: boolean, monto: number, registradoPor: string,
): Promise<void> {
  await sb.from("pagos").upsert(
    { usuario_id: usuarioId, anio, mes, pagado, monto, registrado_por: registradoPor, fecha_registro: new Date().toISOString() },
    { onConflict: "usuario_id,anio,mes" },
  );
}

export async function setInicioCapita(sb: SupabaseClient, usuarioId: string, fecha: string): Promise<void> {
  await sb.rpc("set_inicio_capita", { p_usuario: usuarioId, p_fecha: fecha });
}

export interface CapitaLogiaAgg {
  logia_id: string; nombre: string; numero: number;
  recaudado: number; pagos_cubiertos: number; pagos_registrados: number; cumplimiento_pct: number;
}

// Vista AGREGADA de cápitas por logia (RPC security definer). Para master/Gran Secretario;
// no expone pagos individuales.
export async function estadisticasCapitas(sb: SupabaseClient): Promise<CapitaLogiaAgg[]> {
  const { data } = await sb.rpc("estadisticas_capitas");
  return ((data ?? []) as CapitaLogiaAgg[]);
}

// ==================== Libro de caja (movimientos) ====================
// La RLS de `movimientos` ya acota a tesorero/secretario/master de la logia.

export async function listMovimientos(sb: SupabaseClient, logiaId: string): Promise<Movimiento[]> {
  const { data } = await sb
    .from("movimientos").select("id,logia_id,tipo,fecha,concepto,monto,folio,registrado_por,created_at")
    .eq("logia_id", logiaId).order("fecha", { ascending: false }).order("created_at", { ascending: false });
  return (data ?? []) as Movimiento[];
}

export interface NuevoMovimiento {
  logia_id: string; tipo: TipoMovimiento; fecha: string; concepto: string; monto: number; folio: string | null;
}

export async function crearMovimiento(sb: SupabaseClient, m: NuevoMovimiento, registradoPor: string): Promise<void> {
  await sb.from("movimientos").insert({ ...m, folio: m.folio || null, registrado_por: registradoPor });
}

export async function eliminarMovimiento(sb: SupabaseClient, id: string): Promise<void> {
  await sb.from("movimientos").delete().eq("id", id);
}

// ==================== Cargos por hermano ====================
// La RLS de `cargos` permite al hermano leer los suyos; escribe el tesorero/secretario/master.

export async function listCargos(sb: SupabaseClient, logiaId: string): Promise<Cargo[]> {
  const { data } = await sb
    .from("cargos").select("id,logia_id,usuario_id,categoria,concepto,monto,fecha,folio,estado,fecha_pago,capita_meses,registrado_por,created_at")
    .eq("logia_id", logiaId).order("fecha", { ascending: false });
  return (data ?? []) as Cargo[];
}

export interface NuevoCargo {
  logia_id: string; usuario_id: string; categoria: CategoriaCargo; concepto: string;
  monto: number; fecha: string; folio: string | null;
  // Solo para categoria "capita": meses que cubre, como códigos anio*100+mes.
  capita_meses?: number[] | null;
}

export async function crearCargo(sb: SupabaseClient, c: NuevoCargo, registradoPor: string): Promise<void> {
  await sb.from("cargos").insert({
    logia_id: c.logia_id, usuario_id: c.usuario_id, categoria: c.categoria, concepto: c.concepto,
    monto: c.monto, fecha: c.fecha, folio: c.folio || null,
    capita_meses: c.categoria === "capita" ? (c.capita_meses ?? []) : null,
    estado: "pendiente", registrado_por: registradoPor,
  });
}

// Sincroniza los meses de un cargo de cápita hacia la tabla `pagos` (fuente que leen
// dashboard/cumplimientos/estadísticas). `pagado` = true al pagar el cargo, false al reabrir/eliminar.
async function sincronizarPagosCapita(sb: SupabaseClient, cargo: Cargo, pagado: boolean, registradoPor: string): Promise<void> {
  if (cargo.categoria !== "capita" || !cargo.capita_meses?.length) return;
  const porMes = cargo.capita_meses.length > 0 ? Number(cargo.monto) / cargo.capita_meses.length : 0;
  const filas = cargo.capita_meses.map(cod => ({
    usuario_id: cargo.usuario_id, anio: Math.floor(cod / 100), mes: cod % 100,
    pagado, monto: porMes, registrado_por: registradoPor, fecha_registro: new Date().toISOString(),
  }));
  await sb.from("pagos").upsert(filas, { onConflict: "usuario_id,anio,mes" });
}

// Marca un cargo como pagado (fecha_pago). Cuenta como ingreso en el estado de cuenta y el saldo;
// si es de cápita, marca esos meses como pagados en `pagos`.
export async function pagarCargo(sb: SupabaseClient, cargo: Cargo, fechaPago: string, registradoPor: string): Promise<void> {
  await sb.from("cargos").update({ estado: "pagado", fecha_pago: fechaPago }).eq("id", cargo.id);
  await sincronizarPagosCapita(sb, cargo, true, registradoPor);
}

// Revierte un cargo pagado a pendiente (por si se marcó por error).
export async function reabrirCargo(sb: SupabaseClient, cargo: Cargo, registradoPor: string): Promise<void> {
  await sb.from("cargos").update({ estado: "pendiente", fecha_pago: null }).eq("id", cargo.id);
  await sincronizarPagosCapita(sb, cargo, false, registradoPor);
}

export async function eliminarCargo(sb: SupabaseClient, cargo: Cargo, registradoPor: string): Promise<void> {
  // Si estaba pagado y era de cápita, liberar esos meses en `pagos` antes de borrar el cargo.
  if (cargo.estado === "pagado") await sincronizarPagosCapita(sb, cargo, false, registradoPor);
  await sb.from("cargos").delete().eq("id", cargo.id);
}
