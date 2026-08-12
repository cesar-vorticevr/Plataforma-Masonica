"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Stat, Button, Input, Select, Badge, Empty } from "@/components/ui";
import {
  setCapita, setInicioCapita,
  crearMovimiento, eliminarMovimiento, crearCargo, pagarCargo, reabrirCargo, eliminarCargo,
  MiembroTesoreria,
} from "@/lib/data/tesoreria";
import { mesesEsperados, etiquetaMes, rangoCapitas, mesAplica, codigoMes } from "@/lib/capitas";
import { construirEstado, saldoActual, totales, filtrarPorMes, folioLabel, remanenteAntesDe, AsientoEstado } from "@/lib/tesoreria-estado";
import {
  MESES, Movimiento, Cargo, TipoMovimiento, CategoriaCargo,
  TIPO_MOVIMIENTO_LABEL, CATEGORIA_CARGO_LABEL, ESTADO_CARGO_LABEL,
} from "@/lib/types";
import { money, fecha as fmtFecha } from "@/lib/format";
import { documentoReporte } from "@/lib/reporte";
import { can } from "@/lib/roles";

type Tab = "resumen" | "caja" | "capitas" | "cargos" | "estado";
const TABS: { id: Tab; label: string }[] = [
  { id: "resumen", label: "Resumen" },
  { id: "caja", label: "Libro de caja" },
  { id: "capitas", label: "Cápitas" },
  { id: "cargos", label: "Cargos" },
  { id: "estado", label: "Estado de cuenta" },
];
// Categorías que se capturan a mano (la cápita se maneja con selección de meses).
const CATEGORIAS_MANUALES: CategoriaCargo[] = ["aumento_salario", "exaltacion", "documento", "otro"];

const hoyISO = () => new Date().toISOString().slice(0, 10);
const nombreCorto = (n: string) => n.split("(")[0].trim();

interface Props {
  anio: number;
  logiaId: string;
  logia: { nombre: string; numero: number; oriente: string; logo_url?: string | null } | null;
  miembros: MiembroTesoreria[];
  capita: number;
  periodicidad?: string;
  movimientos: Movimiento[];
  cargos: Cargo[];
}

export default function TesoreriaClient(props: Props) {
  const { anio, logiaId, logia, miembros: miembrosRaw, capita, periodicidad = "mensual", movimientos, cargos } = props;
  const { user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("resumen");
  const [montoEdit, setMontoEdit] = useState(String(capita));

  const [mov, setMov] = useState({ tipo: "ingreso" as TipoMovimiento, fecha: hoyISO(), concepto: "", monto: "", folio: "" });
  const [cargo, setCargo] = useState({ usuario_id: "", categoria: "capita" as CategoriaCargo, concepto: "", monto: "", fecha: hoyISO(), folio: "" });
  const [capSel, setCapSel] = useState<number[]>([]);   // meses seleccionados para un cargo de cápita
  const [vistaEstado, setVistaEstado] = useState<"fecha" | "mes">("fecha");
  const [mesEstado, setMesEstado] = useState(new Date().getMonth() + 1);

  if (!user) return null;

  // El secretario ve la tesorería y descarga reportes, pero NO edita (tesorero/master editan).
  // Esto es solo UX: el bloqueo real lo impone la RLS del servidor.
  const puedeEditar = can.editarTesoreria(user);

  const miembros = miembrosRaw.filter(m => m.rol === "hermano" || m.rol === "tesorero" || m.rol === "secretario" || m.rol === "hospitalario");
  const miembroPorId = (id: string) => miembros.find(m => m.id === id);
  const nombrePorId = (id: string) => nombreCorto(miembroPorId(id)?.nombre ?? "Hermano");
  const sinLogia = !logiaId;

  // ---- Cápitas por hermano (derivadas de los cargos de categoría 'capita') ----
  const capitaCargosDe = (id: string) => cargos.filter(c => c.usuario_id === id && c.categoria === "capita");
  const cubiertosDe = (id: string) => new Set(capitaCargosDe(id).flatMap(c => c.capita_meses ?? []));
  const pagadosDe = (id: string) => new Set(capitaCargosDe(id).filter(c => c.estado === "pagado").flatMap(c => c.capita_meses ?? []));
  const esperadosDe = (m: MiembroTesoreria) => mesesEsperados(m.fecha_inicio, m.fecha_registro);
  function capitaResumen(m: MiembroTesoreria) {
    const esperados = esperadosDe(m);
    const pag = pagadosDe(m.id);
    const pagadas = esperados.filter(c => pag.has(c));
    const debe = esperados.filter(c => !pag.has(c));
    return { esperados: esperados.length, pagadas: pagadas.length, debe, montoDebe: debe.length * capita };
  }

  // ---- Estado de cuenta general (libro de caja + cargos pagados) ----
  const asientos = construirEstado({ movimientos, cargos, nombrePorId });
  const saldo = saldoActual(asientos);
  const mesActual = new Date().getMonth() + 1;
  const totMes = totales(filtrarPorMes(asientos, anio, mesActual));
  const asientosEstado = vistaEstado === "mes" ? filtrarPorMes(asientos, anio, mesEstado) : asientos;
  const totEstado = totales(asientosEstado);
  // Remanente del mes anterior (saldo inicial del mes) y saldo de cierre del periodo mostrado.
  const remanente = vistaEstado === "mes" ? remanenteAntesDe(asientos, anio, mesEstado) : 0;
  const saldoCierre = vistaEstado === "mes" ? remanente + totEstado.ingresos - totEstado.egresos : saldo;

  // Totales de cápitas de la logia (para el resumen).
  let totEsperadas = 0, totPagadas = 0, totAdeudo = 0;
  for (const m of miembros) { const r = capitaResumen(m); totEsperadas += r.esperados; totPagadas += r.pagadas; totAdeudo += r.montoDebe; }
  const cumpl = totEsperadas ? Math.round((totPagadas / totEsperadas) * 100) : 0;

  const sb = () => createClient();
  const refrescar = () => router.refresh();

  // ---- Acciones ----
  async function guardarMonto() { if (!puedeEditar) return; await setCapita(sb(), logiaId, Number(montoEdit) || 0); refrescar(); }
  async function cambiarInicio(id: string, value: string) {
    if (!puedeEditar) return;
    if (value) { await setInicioCapita(sb(), id, value + "-01"); refrescar(); }
  }
  async function agregarMovimiento() {
    if (!puedeEditar) return;
    const monto = Number(mov.monto);
    if (sinLogia || !mov.concepto.trim() || !(monto > 0) || !mov.fecha) return;
    await crearMovimiento(sb(), { logia_id: logiaId, tipo: mov.tipo, fecha: mov.fecha, concepto: mov.concepto.trim(), monto, folio: mov.folio.trim() || null }, user!.id);
    setMov({ tipo: "ingreso", fecha: hoyISO(), concepto: "", monto: "", folio: "" });
    refrescar();
  }
  async function borrarMovimiento(id: string) { if (!puedeEditar) return; await eliminarMovimiento(sb(), id); refrescar(); }

  // Meses ofrecibles para el hermano seleccionado (esperados menos los ya cubiertos por un cargo).
  const ofrecidos = cargo.usuario_id
    ? (() => { const m = miembroPorId(cargo.usuario_id); if (!m) return []; const cub = cubiertosDe(m.id); return esperadosDe(m).filter(c => !cub.has(c)); })()
    : [];
  const montoCapita = capita * capSel.length;

  function seleccionarHermano(id: string) { setCargo({ ...cargo, usuario_id: id }); setCapSel([]); }
  function cambiarCategoria(cat: CategoriaCargo) { setCargo({ ...cargo, categoria: cat }); setCapSel([]); }
  function toggleMes(cod: number) { setCapSel(s => s.includes(cod) ? s.filter(x => x !== cod) : [...s, cod].sort((a, b) => a - b)); }

  async function agregarCargo() {
    if (!puedeEditar) return;
    if (sinLogia || !cargo.usuario_id || !cargo.fecha) return;
    if (cargo.categoria === "capita") {
      if (!(capita > 0) || capSel.length === 0) return;
      const etiquetas = capSel.map(etiquetaMes).join(", ");
      const concepto = `${capSel.length > 1 ? "Cápitas" : "Cápita"}: ${etiquetas}`;
      await crearCargo(sb(), { logia_id: logiaId, usuario_id: cargo.usuario_id, categoria: "capita", concepto, monto: montoCapita, fecha: cargo.fecha, folio: cargo.folio.trim() || null, capita_meses: capSel }, user!.id);
    } else {
      const monto = Number(cargo.monto);
      if (!cargo.concepto.trim() || !(monto > 0)) return;
      await crearCargo(sb(), { logia_id: logiaId, usuario_id: cargo.usuario_id, categoria: cargo.categoria, concepto: cargo.concepto.trim(), monto, fecha: cargo.fecha, folio: cargo.folio.trim() || null }, user!.id);
    }
    setCargo({ usuario_id: "", categoria: "capita", concepto: "", monto: "", fecha: hoyISO(), folio: "" });
    setCapSel([]);
    refrescar();
  }
  async function marcarPagado(c: Cargo) { if (!puedeEditar) return; await pagarCargo(sb(), c, hoyISO(), user!.id); refrescar(); }
  async function reabrir(c: Cargo) { if (!puedeEditar) return; await reabrirCargo(sb(), c, user!.id); refrescar(); }
  async function borrarCargo(c: Cargo) { if (!puedeEditar) return; await eliminarCargo(sb(), c, user!.id); refrescar(); }

  // ---- Impresión / PDF (ventana imprimible → Guardar como PDF) ----
  function imprimir(subtitulo: string, cuerpo: string) {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(documentoReporte({ logia, subtitulo, derecha: `Saldo de la logia: ${money(saldo)}`, cuerpo, hoyISO: hoyISO() }));
    win.document.close(); win.focus(); win.print();
  }
  function filasAsientos(items: AsientoEstado[]): string {
    return items.map(a => `<tr><td>${fmtFecha(a.fecha)}</td><td>${a.concepto}${a.hermano ? ` — ${a.hermano}` : ""}</td><td>${folioLabel(a.folio)}</td>
      <td class="num">${a.tipo === "ingreso" ? money(a.monto) : ""}</td><td class="num">${a.tipo === "egreso" ? money(a.monto) : ""}</td><td class="num">${money(a.saldo)}</td></tr>`).join("");
  }
  function descargarEstadoGeneral() {
    const rango = vistaEstado === "mes" ? `${MESES[mesEstado - 1]} ${anio}` : `Al ${fmtFecha(hoyISO())}`;
    const filaRemanente = vistaEstado === "mes"
      ? `<tr><td>—</td><td><em>Remanente del mes anterior</em></td><td>—</td><td class="num"></td><td class="num"></td><td class="num">${money(remanente)}</td></tr>`
      : "";
    const cuerpo = `<table><thead><tr><th>Fecha</th><th>Concepto</th><th>Folio</th><th class="num">Ingreso</th><th class="num">Egreso</th><th class="num">Saldo</th></tr></thead>
      <tbody>${filaRemanente}${filasAsientos(asientosEstado) || (filaRemanente ? "" : `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:24px">Sin movimientos.</td></tr>`)}</tbody>
      <tfoot><tr><td colspan="3">Totales del periodo</td><td class="num">${money(totEstado.ingresos)}</td><td class="num">${money(totEstado.egresos)}</td><td class="num">${money(saldoCierre)}</td></tr></tfoot></table>`;
    imprimir(`Estado de cuenta · ${rango}`, cuerpo);
  }
  function descargarEstadoHermano(m: MiembroTesoreria) {
    const r = capitaResumen(m);
    const susCargos = cargos.filter(c => c.usuario_id === m.id);
    const pagados = susCargos.filter(c => c.estado === "pagado").reduce((s, c) => s + Number(c.monto), 0);
    const pendientes = susCargos.filter(c => c.estado === "pendiente").reduce((s, c) => s + Number(c.monto), 0);
    const filas = susCargos.map(c => `<tr><td>${fmtFecha(c.estado === "pagado" ? (c.fecha_pago ?? c.fecha) : c.fecha)}</td>
      <td>${CATEGORIA_CARGO_LABEL[c.categoria]} · ${c.concepto}</td><td>${folioLabel(c.folio)}</td>
      <td class="num">${money(c.monto)}</td><td>${ESTADO_CARGO_LABEL[c.estado]}</td></tr>`).join("");
    const cuerpo = `<h2>Hermano: ${nombreCorto(m.nombre)}</h2>
      <table><tbody>
        <tr><td>Cápita mensual</td><td class="num">${money(capita)}</td></tr>
        <tr><td>Cápitas esperadas / pagadas</td><td class="num">${r.pagadas} de ${r.esperados}</td></tr>
        <tr><td>Meses de cápita adeudados</td><td class="num">${r.debe.length ? r.debe.map(etiquetaMes).join(", ") : "—"}</td></tr>
        <tr><td>Adeudo de cápitas</td><td class="num">${money(r.montoDebe)}</td></tr>
      </tbody></table>
      <h2>Cargos</h2>
      <table><thead><tr><th>Fecha</th><th>Concepto</th><th>Folio</th><th class="num">Monto</th><th>Estado</th></tr></thead>
        <tbody>${filas || `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:16px">Sin cargos.</td></tr>`}</tbody>
        <tfoot><tr><td colspan="3">Pagado / Pendiente</td><td class="num">${money(pagados)}</td><td>${money(pendientes)}</td></tr></tfoot></table>`;
    imprimir(`Estado de cuenta de ${nombreCorto(m.nombre)}`, cuerpo);
  }
  function descargarInformeCapitas() {
    const filas = miembros.map(m => { const r = capitaResumen(m); return `<tr><td>${nombreCorto(m.nombre)}</td>
      <td class="num">${money(capita)}</td><td class="num">${r.esperados}</td><td class="num">${r.pagadas}</td>
      <td class="num">${r.debe.length}</td><td class="num">${money(r.montoDebe)}</td></tr>`; }).join("");
    const cuerpo = `<h2>Informe general de cápitas · ${anio}</h2>
      <table><thead><tr><th>Hermano</th><th class="num">Cápita</th><th class="num">Esperadas</th><th class="num">Pagadas</th><th class="num">Debe (meses)</th><th class="num">Adeudo</th></tr></thead>
        <tbody>${filas || `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:16px">Sin hermanos.</td></tr>`}</tbody>
        <tfoot><tr><td colspan="5">Adeudo total de la logia</td><td class="num">${money(totAdeudo)}</td></tr></tfoot></table>`;
    imprimir("Informe general de cápitas", cuerpo);
  }

  return (
    <div>
      <PageTitle
        title="Tesorería"
        subtitle={logia ? `${logia.nombre} Nº ${logia.numero} · Oriente de ${logia.oriente}` : "Control financiero de la logia"}
        action={<div className="text-right"><div className="text-xs text-slate-500">Saldo actual</div><div className={`text-xl font-bold ${saldo < 0 ? "text-rose-600" : "text-navy"}`}>{money(saldo)}</div></div>}
      />

      {sinLogia && <Card className="mb-6"><p className="text-sm text-amber-700">Selecciona una logia activa en el encabezado para operar la tesorería.</p></Card>}
      {!puedeEditar && !sinLogia && <Card className="mb-6"><p className="text-sm text-slate-500">Vista de <b>solo lectura</b>: puedes consultar la tesorería y descargar reportes, pero no registrar movimientos, cargos ni cápitas (eso lo hace el tesorero).</p></Card>}

      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-sm -mb-px border-b-2 ${tab === t.id ? "border-gold text-navy font-semibold" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ---------------- RESUMEN ---------------- */}
      {tab === "resumen" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Saldo actual" value={money(saldo)} sub="Ingresos − egresos (a la fecha)" />
          <Stat label={`Ingresos de ${MESES[mesActual - 1]}`} value={money(totMes.ingresos)} sub="Caja + cápitas + cargos pagados" />
          <Stat label={`Egresos de ${MESES[mesActual - 1]}`} value={money(totMes.egresos)} />
          <Stat label="Cumplimiento de cápitas" value={`${cumpl}%`} sub={`${totPagadas} de ${totEsperadas} · adeudo ${money(totAdeudo)}`} />
        </div>
      )}

      {/* ---------------- LIBRO DE CAJA ---------------- */}
      {tab === "caja" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {puedeEditar && (
          <Card>
            <h3 className="font-semibold text-navy mb-3">Registrar movimiento</h3>
            <div className="space-y-3">
              <Select label="Tipo" value={mov.tipo} onChange={e => setMov({ ...mov, tipo: e.target.value as TipoMovimiento })}>
                <option value="ingreso">Ingreso</option>
                <option value="egreso">Egreso</option>
              </Select>
              <Input label="Fecha" type="date" value={mov.fecha} onChange={e => setMov({ ...mov, fecha: e.target.value })} />
              <Input label="Concepto" value={mov.concepto} onChange={e => setMov({ ...mov, concepto: e.target.value })} placeholder="Ej. Donativo, renta del local…" />
              <Input label="Monto" type="number" min="0" step="0.01" value={mov.monto} onChange={e => setMov({ ...mov, monto: e.target.value })} />
              <Input label="Folio (opcional)" value={mov.folio} onChange={e => setMov({ ...mov, folio: e.target.value })} placeholder="Se muestra “---” si se deja vacío" />
              <Button onClick={agregarMovimiento} className="w-full" disabled={sinLogia}>Agregar</Button>
            </div>
          </Card>
          )}

          <Card className={`${puedeEditar ? "lg:col-span-2" : "lg:col-span-3"} p-0 overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Concepto</th>
                <th className="text-left p-3">Folio</th><th className="text-center p-3">Tipo</th>
                <th className="text-right p-3">Monto</th><th className="p-3"></th>
              </tr></thead>
              <tbody>
                {movimientos.map(m => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap text-slate-600">{fmtFecha(m.fecha)}</td>
                    <td className="p-3 text-slate-700">{m.concepto}</td>
                    <td className="p-3 text-slate-500">{folioLabel(m.folio)}</td>
                    <td className="p-3 text-center"><Badge color={m.tipo === "ingreso" ? "green" : "red"}>{TIPO_MOVIMIENTO_LABEL[m.tipo]}</Badge></td>
                    <td className={`p-3 text-right font-medium whitespace-nowrap ${m.tipo === "ingreso" ? "text-emerald-700" : "text-rose-600"}`}>{m.tipo === "egreso" ? "−" : ""}{money(m.monto)}</td>
                    <td className="p-3 text-right">{puedeEditar && <button onClick={() => borrarMovimiento(m.id)} className="text-slate-400 hover:text-rose-600 text-xs">Eliminar</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {movimientos.length === 0 && <Empty>Aún no hay movimientos en el libro de caja.</Empty>}
          </Card>
        </div>
      )}

      {/* ---------------- CÁPITAS ---------------- */}
      {tab === "capitas" && (
        <div>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
            {puedeEditar ? (
              <Card className="flex-1 min-w-[260px]">
                <label className="label">Monto de cápita ({periodicidad})</label>
                <div className="flex gap-2 max-w-xs">
                  <Input value={montoEdit} onChange={e => setMontoEdit(e.target.value)} type="number" min="0" step="0.01" />
                  <Button onClick={guardarMonto} disabled={sinLogia}>Guardar</Button>
                </div>
                <p className="text-xs text-slate-400 mt-2">El cobro de cápitas se hace desde la pestaña <b>Cargos</b>, seleccionando los meses adeudados.</p>
              </Card>
            ) : (
              <Card className="flex-1 min-w-[260px]">
                <label className="label">Monto de cápita ({periodicidad})</label>
                <div className="text-xl font-bold text-navy">{money(capita)}</div>
              </Card>
            )}
            <Button variant="gold" onClick={descargarInformeCapitas} disabled={sinLogia || miembros.length === 0}>Informe general de cápitas (PDF)</Button>
          </div>

          <Card className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3 sticky left-0 bg-white">Hermano</th>
                <th className="p-2 text-center">Cobrar desde</th>
                {MESES.map(m => <th key={m} className="p-2 text-center font-medium">{m}</th>)}
                <th className="p-2 text-right">Adeudo</th><th className="p-2"></th>
              </tr></thead>
              <tbody>
                {miembros.map(h => {
                  const r = capitaResumen(h);
                  const rango = rangoCapitas(h.fecha_inicio, h.fecha_registro, anio);
                  const pag = pagadosDe(h.id), cub = cubiertosDe(h.id);
                  const desde = (h.fecha_inicio ?? h.fecha_registro).slice(0, 7);
                  return (
                    <tr key={h.id} className="border-b last:border-0">
                      <td className="p-3 font-medium text-slate-700 sticky left-0 bg-white whitespace-nowrap">{nombreCorto(h.nombre)}</td>
                      <td className="p-1 text-center">
                        {puedeEditar
                          ? <input type="month" value={desde} onChange={e => cambiarInicio(h.id, e.target.value)}
                              className="border border-slate-200 rounded px-1 py-0.5 text-xs w-28" />
                          : <span className="text-xs text-slate-500">{desde}</span>}
                      </td>
                      {MESES.map((m, i) => {
                        const mes = i + 1, code = codigoMes(anio, mes);
                        if (!mesAplica(rango, mes)) {
                          return <td key={m} className="p-1 text-center"><div className="w-7 h-7 mx-auto rounded-md bg-slate-50 text-slate-300 grid place-items-center text-[10px]">–</div></td>;
                        }
                        const pagado = pag.has(code), pendiente = cub.has(code) && !pagado;
                        const cls = pagado ? "bg-emerald-500 text-white" : pendiente ? "bg-amber-100 text-amber-700 border border-amber-300" : "bg-rose-50 text-rose-400 border border-rose-200";
                        const txt = pagado ? "✓" : pendiente ? "$" : "";
                        const title = pagado ? "Pagado" : pendiente ? "Cargado, por pagar" : "Adeudado";
                        return <td key={m} className="p-1 text-center"><div title={title} className={`w-7 h-7 mx-auto rounded-md grid place-items-center text-xs ${cls}`}>{txt}</div></td>;
                      })}
                      <td className="p-2 text-right whitespace-nowrap font-medium text-rose-600">{r.montoDebe > 0 ? money(r.montoDebe) : "—"}</td>
                      <td className="p-2 text-right"><button onClick={() => descargarEstadoHermano(h)} className="text-royal hover:underline text-xs whitespace-nowrap">Estado (PDF)</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {miembros.length === 0 && <Empty>No hay hermanos en esta logia.</Empty>}
          </Card>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-3">
            <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-emerald-500 inline-block"></span> Pagado</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-amber-100 border border-amber-300 inline-block"></span> Cargado, por pagar</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-rose-50 border border-rose-200 inline-block"></span> Adeudado</span>
            <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-slate-50 inline-block text-slate-300 text-center leading-4">–</span> No aplica</span>
          </div>
          <p className="text-xs text-slate-400 mt-2">Los cuadros se marcan automáticamente al pagar el cargo de cápita del mes (en la pestaña <b>Cargos</b>). “Cobrar desde” fija el mes a partir del cual se le exige cápita a cada hermano.</p>
        </div>
      )}

      {/* ---------------- CARGOS ---------------- */}
      {tab === "cargos" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {puedeEditar && (
          <Card>
            <h3 className="font-semibold text-navy mb-3">Cargar a un hermano</h3>
            <div className="space-y-3">
              <Select label="Hermano" value={cargo.usuario_id} onChange={e => seleccionarHermano(e.target.value)}>
                <option value="">Selecciona…</option>
                {miembros.map(m => <option key={m.id} value={m.id}>{nombreCorto(m.nombre)}</option>)}
              </Select>
              <Select label="Concepto" value={cargo.categoria} onChange={e => cambiarCategoria(e.target.value as CategoriaCargo)}>
                <option value="capita">Cápita</option>
                {CATEGORIAS_MANUALES.map(k => <option key={k} value={k}>{CATEGORIA_CARGO_LABEL[k]}</option>)}
              </Select>

              {cargo.categoria === "capita" ? (
                <div>
                  <label className="label">Meses adeudados</label>
                  {!cargo.usuario_id && <p className="text-xs text-slate-400">Selecciona un hermano para ver sus meses pendientes.</p>}
                  {cargo.usuario_id && capita <= 0 && <p className="text-xs text-amber-700">Configura primero el monto de la cápita en la pestaña Cápitas.</p>}
                  {cargo.usuario_id && capita > 0 && ofrecidos.length === 0 && <p className="text-xs text-emerald-700">Este hermano no tiene meses de cápita pendientes.</p>}
                  {cargo.usuario_id && capita > 0 && ofrecidos.length > 0 && (
                    <div className="grid grid-cols-2 gap-1 mt-1">
                      {ofrecidos.map(cod => (
                        <label key={cod} className={`flex items-center gap-2 rounded-md border px-2 py-1 text-xs cursor-pointer ${capSel.includes(cod) ? "border-gold bg-amber-50 text-navy" : "border-slate-200 text-slate-600"}`}>
                          <input type="checkbox" checked={capSel.includes(cod)} onChange={() => toggleMes(cod)} />
                          {etiquetaMes(cod)}
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="flex justify-between text-sm mt-2">
                    <span className="text-slate-500">{capSel.length} mes(es) × {money(capita)}</span>
                    <span className="font-semibold text-navy">{money(montoCapita)}</span>
                  </div>
                </div>
              ) : (
                <>
                  <Input label="Detalle del concepto" value={cargo.concepto} onChange={e => setCargo({ ...cargo, concepto: e.target.value })} placeholder="Ej. Exaltación al grado de Maestro" />
                  <Input label="Monto" type="number" min="0" step="0.01" value={cargo.monto} onChange={e => setCargo({ ...cargo, monto: e.target.value })} />
                </>
              )}

              <Input label="Fecha del cargo" type="date" value={cargo.fecha} onChange={e => setCargo({ ...cargo, fecha: e.target.value })} />
              <Input label="Folio (opcional)" value={cargo.folio} onChange={e => setCargo({ ...cargo, folio: e.target.value })} placeholder="Se muestra “---” si se deja vacío" />
              <Button onClick={agregarCargo} className="w-full" disabled={sinLogia || (cargo.categoria === "capita" && capSel.length === 0)}>Cargar</Button>
            </div>
          </Card>
          )}

          <Card className={`${puedeEditar ? "lg:col-span-2" : "lg:col-span-3"} p-0 overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Hermano</th><th className="text-left p-3">Concepto</th>
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Folio</th>
                <th className="text-right p-3">Monto</th><th className="text-center p-3">Estado</th><th className="p-3"></th>
              </tr></thead>
              <tbody>
                {cargos.map(c => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="p-3 text-slate-700 whitespace-nowrap">{nombrePorId(c.usuario_id)}</td>
                    <td className="p-3 text-slate-700">{CATEGORIA_CARGO_LABEL[c.categoria]}<span className="text-slate-400"> · {c.concepto}</span></td>
                    <td className="p-3 text-slate-500 whitespace-nowrap">{fmtFecha(c.estado === "pagado" ? (c.fecha_pago ?? c.fecha) : c.fecha)}</td>
                    <td className="p-3 text-slate-500">{folioLabel(c.folio)}</td>
                    <td className="p-3 text-right font-medium whitespace-nowrap">{money(c.monto)}</td>
                    <td className="p-3 text-center"><Badge color={c.estado === "pagado" ? "green" : "yellow"}>{ESTADO_CARGO_LABEL[c.estado]}</Badge></td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {puedeEditar ? (
                        <>
                          {c.estado === "pendiente"
                            ? <button onClick={() => marcarPagado(c)} className="text-emerald-700 hover:underline text-xs mr-3">Pagar</button>
                            : <button onClick={() => reabrir(c)} className="text-slate-400 hover:text-slate-700 text-xs mr-3">Reabrir</button>}
                          <button onClick={() => borrarCargo(c)} className="text-slate-400 hover:text-rose-600 text-xs">Eliminar</button>
                        </>
                      ) : <span className="text-slate-300 text-xs">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {cargos.length === 0 && <Empty>No hay cargos registrados. Usa el formulario para cobrar cápitas u otros conceptos (Aumento de Salario, Exaltación…).</Empty>}
          </Card>
        </div>
      )}

      {/* ---------------- ESTADO DE CUENTA ---------------- */}
      {tab === "estado" && (
        <div>
          <Card className="mb-4">
            <div className="flex flex-wrap items-end gap-3 justify-between">
              <div className="flex flex-wrap items-end gap-3">
                <Select label="Periodo" value={vistaEstado} onChange={e => setVistaEstado(e.target.value as "fecha" | "mes")}>
                  <option value="fecha">A la fecha</option>
                  <option value="mes">Por mes</option>
                </Select>
                {vistaEstado === "mes" && (
                  <Select label="Mes" value={String(mesEstado)} onChange={e => setMesEstado(Number(e.target.value))}>
                    {MESES.map((m, i) => <option key={m} value={i + 1}>{m} {anio}</option>)}
                  </Select>
                )}
              </div>
              <div className="flex items-end gap-4">
                <div className="text-right">
                  <div className="text-xs text-slate-500">Saldo a la fecha</div>
                  <div className={`text-lg font-bold ${saldo < 0 ? "text-rose-600" : "text-navy"}`}>{money(saldo)}</div>
                </div>
                <Button variant="gold" onClick={descargarEstadoGeneral} disabled={sinLogia}>Descargar PDF</Button>
              </div>
            </div>
          </Card>

          <Card className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Concepto</th>
                <th className="text-left p-3">Folio</th><th className="text-right p-3">Ingreso</th>
                <th className="text-right p-3">Egreso</th><th className="text-right p-3">Saldo</th>
              </tr></thead>
              <tbody>
                {vistaEstado === "mes" && (
                  <tr className="border-b bg-slate-50/60">
                    <td className="p-3 text-slate-400">—</td>
                    <td className="p-3 italic text-slate-500">Remanente del mes anterior</td>
                    <td className="p-3 text-slate-400">—</td>
                    <td className="p-3"></td><td className="p-3"></td>
                    <td className="p-3 text-right font-medium text-navy whitespace-nowrap">{money(remanente)}</td>
                  </tr>
                )}
                {asientosEstado.map((a, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap text-slate-600">{fmtFecha(a.fecha)}</td>
                    <td className="p-3 text-slate-700">{a.concepto}{a.hermano ? <span className="text-slate-400"> — {a.hermano}</span> : ""}</td>
                    <td className="p-3 text-slate-500">{folioLabel(a.folio)}</td>
                    <td className="p-3 text-right text-emerald-700 whitespace-nowrap">{a.tipo === "ingreso" ? money(a.monto) : ""}</td>
                    <td className="p-3 text-right text-rose-600 whitespace-nowrap">{a.tipo === "egreso" ? money(a.monto) : ""}</td>
                    <td className="p-3 text-right font-medium text-navy whitespace-nowrap">{money(a.saldo)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-slate-300 font-semibold text-navy">
                <td className="p-3" colSpan={3}>Totales del periodo</td>
                <td className="p-3 text-right text-emerald-700">{money(totEstado.ingresos)}</td>
                <td className="p-3 text-right text-rose-600">{money(totEstado.egresos)}</td>
                <td className="p-3 text-right">{money(saldoCierre)}</td>
              </tr></tfoot>
            </table>
            {asientosEstado.length === 0 && <Empty>Sin movimientos en el periodo seleccionado.</Empty>}
          </Card>
        </div>
      )}
    </div>
  );
}
