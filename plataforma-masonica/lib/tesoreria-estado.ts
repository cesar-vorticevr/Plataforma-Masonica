// Lógica pura del estado de cuenta de la logia (sin dependencia de datos).
// Une DOS fuentes disjuntas para no duplicar dinero:
//   1) movimientos   → ingresos/egresos manuales del libro de caja
//   2) cargos pagados → ingreso por el concepto del cargo (estado = 'pagado').
//      Incluye las CÁPITAS, que ahora se cobran como cargos de categoría 'capita'.
import { Movimiento, Cargo, TipoMovimiento } from "./types";

export interface AsientoEstado {
  fecha: string;                 // YYYY-MM-DD
  concepto: string;
  tipo: TipoMovimiento;
  monto: number;
  folio: string | null;
  origen: "caja" | "capita" | "cargo";
  hermano?: string;
  saldo: number;                 // saldo acumulado DESPUÉS de este asiento
}

// Folio a mostrar: la leyenda "---" hasta que el tesorero capture un folio.
export function folioLabel(folio: string | null | undefined): string {
  const f = (folio ?? "").trim();
  return f === "" ? "---" : f;
}

const efectoEnSaldo = (a: { tipo: TipoMovimiento; monto: number }) =>
  a.tipo === "ingreso" ? a.monto : -a.monto;

interface EntradasEstado {
  movimientos: Movimiento[];
  cargos: Cargo[];
  nombrePorId: (id: string) => string;
  // Si se indica, solo se incluyen los cargos de este hermano (para su estado de cuenta personal).
  soloHermano?: string;
}

// Construye los asientos ordenados por fecha (ascendente) con saldo acumulado.
export function construirEstado({ movimientos, cargos, nombrePorId, soloHermano }: EntradasEstado): AsientoEstado[] {
  const asientos: Omit<AsientoEstado, "saldo">[] = [];

  // El estado de cuenta de un hermano no incluye el libro de caja (no está ligado a un hermano).
  if (!soloHermano) {
    for (const m of movimientos) {
      asientos.push({ fecha: m.fecha, concepto: m.concepto, tipo: m.tipo, monto: Number(m.monto) || 0, folio: m.folio, origen: "caja" });
    }
  }
  for (const c of cargos) {
    if (c.estado !== "pagado") continue;
    if (soloHermano && c.usuario_id !== soloHermano) continue;
    asientos.push({
      fecha: c.fecha_pago ?? c.fecha, concepto: c.concepto, tipo: "ingreso",
      monto: Number(c.monto) || 0, folio: c.folio,
      origen: c.categoria === "capita" ? "capita" : "cargo", hermano: nombrePorId(c.usuario_id),
    });
  }

  // Orden estable por fecha ascendente (los empates conservan el orden de inserción).
  const ordenados = asientos
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.fecha < y.a.fecha ? -1 : x.a.fecha > y.a.fecha ? 1 : x.i - y.i))
    .map(({ a }) => a);

  let saldo = 0;
  return ordenados.map(a => { saldo += efectoEnSaldo(a); return { ...a, saldo }; });
}

// Saldo de la logia = Σ ingresos − Σ egresos (independiente del orden).
export function saldoActual(asientos: AsientoEstado[]): number {
  return asientos.reduce((s, a) => s + efectoEnSaldo(a), 0);
}

// Totales de un conjunto de asientos (para encabezados/resúmenes).
export function totales(asientos: AsientoEstado[]): { ingresos: number; egresos: number; saldo: number } {
  let ingresos = 0, egresos = 0;
  for (const a of asientos) { if (a.tipo === "ingreso") ingresos += a.monto; else egresos += a.monto; }
  return { ingresos, egresos, saldo: ingresos - egresos };
}

// Filtra los asientos a un mes (anio, mes 1-12) conservando su saldo acumulado a la fecha.
export function filtrarPorMes(asientos: AsientoEstado[], anio: number, mes: number): AsientoEstado[] {
  const pref = `${anio}-${String(mes).padStart(2, "0")}-`;
  return asientos.filter(a => a.fecha.startsWith(pref));
}

// Remanente (saldo) acumulado ANTES del primer día del mes indicado: es el "saldo inicial" del mes,
// para encabezar el reporte mensual con el remanente del mes anterior.
export function remanenteAntesDe(asientos: AsientoEstado[], anio: number, mes: number): number {
  const inicioMes = `${anio}-${String(mes).padStart(2, "0")}-01`;
  return asientos.filter(a => a.fecha < inicioMes).reduce((s, a) => s + efectoEnSaldo(a), 0);
}
