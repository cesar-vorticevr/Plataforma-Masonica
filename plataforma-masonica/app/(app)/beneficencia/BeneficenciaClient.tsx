"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Stat, Button, Input, Select, Empty } from "@/components/ui";
import { crearIngresoTenida, crearEgreso, eliminarBeneficencia } from "@/lib/data/beneficencia";
import { construirEstado, saldoActual, totales, filtrarPorMes, folioLabel, remanenteAntesDe } from "@/lib/tesoreria-estado";
import { MESES, BeneficenciaMovimiento, Movimiento } from "@/lib/types";
import { money, fecha as fmtFecha } from "@/lib/format";
import { documentoReporte } from "@/lib/reporte";

type Tab = "resumen" | "ingresos" | "egresos" | "informe";
const hoyISO = () => new Date().toISOString().slice(0, 10);

interface TenidaOpt { id: string; titulo: string; fecha: string }
interface Props {
  logiaId: string;
  logia: { nombre: string; numero: number; oriente: string; logo_url?: string | null } | null;
  movimientos: BeneficenciaMovimiento[];
  tenidas: TenidaOpt[];
}

export default function BeneficenciaClient({ logiaId, logia, movimientos, tenidas }: Props) {
  const { user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("resumen");
  const [ing, setIng] = useState({ tenida_id: "", concepto: "Saco de beneficencia", monto: "", folio: "" });
  const [egr, setEgr] = useState({ fecha: hoyISO(), concepto: "", monto: "", folio: "" });
  const [mesInforme, setMesInforme] = useState(new Date().getMonth() + 1);

  if (!user) return null;
  const puedeEditar = user.rol === "hospitalario" || user.rol === "master";
  const sinLogia = !logiaId;
  const anio = new Date().getFullYear();
  const mesActual = new Date().getMonth() + 1;

  const tenidaPorId = (id: string | null) => tenidas.find(t => t.id === id);
  const tenidaLabel = (id: string | null) => { const t = tenidaPorId(id); return t ? `${t.titulo} · ${fmtFecha(t.fecha)}` : "—"; };

  // Asientos con saldo acumulado, reutilizando la lógica del estado de cuenta (fuente = movimientos).
  const comoMov: Movimiento[] = movimientos.map(b => ({
    id: b.id, logia_id: b.logia_id, tipo: b.tipo, fecha: b.fecha,
    concepto: b.tipo === "ingreso" ? `${b.concepto} · ${tenidaLabel(b.tenida_id)}` : b.concepto,
    monto: b.monto, folio: b.folio,
  }));
  const asientos = construirEstado({ movimientos: comoMov, cargos: [], nombrePorId: () => "" });
  const saldo = saldoActual(asientos);
  const totMes = totales(filtrarPorMes(asientos, anio, mesActual));
  const asientosInforme = filtrarPorMes(asientos, anio, mesInforme);
  const totInforme = totales(asientosInforme);
  // Remanente del mes anterior (saldo inicial) y saldo de cierre del mes del informe.
  const remanente = remanenteAntesDe(asientos, anio, mesInforme);
  const saldoCierre = remanente + totInforme.ingresos - totInforme.egresos;

  const ingresos = movimientos.filter(m => m.tipo === "ingreso");
  const egresos = movimientos.filter(m => m.tipo === "egreso");

  const sb = () => createClient();
  const refrescar = () => router.refresh();

  async function agregarIngreso() {
    const monto = Number(ing.monto);
    const t = tenidaPorId(ing.tenida_id);
    if (sinLogia || !t || !(monto > 0)) return;
    await crearIngresoTenida(sb(), { logia_id: logiaId, tenida_id: t.id, fecha: t.fecha.slice(0, 10), concepto: ing.concepto, monto, folio: ing.folio.trim() || null }, user!.id);
    setIng({ tenida_id: "", concepto: "Saco de beneficencia", monto: "", folio: "" });
    refrescar();
  }
  async function agregarEgreso() {
    const monto = Number(egr.monto);
    if (sinLogia || !egr.concepto.trim() || !(monto > 0) || !egr.fecha) return;
    await crearEgreso(sb(), { logia_id: logiaId, fecha: egr.fecha, concepto: egr.concepto.trim(), monto, folio: egr.folio.trim() || null }, user!.id);
    setEgr({ fecha: hoyISO(), concepto: "", monto: "", folio: "" });
    refrescar();
  }
  async function borrar(id: string) { await eliminarBeneficencia(sb(), id); refrescar(); }

  function descargarInforme() {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    const filaRemanente = `<tr><td>—</td><td><em>Remanente del mes anterior</em></td><td>—</td><td class="num"></td><td class="num"></td><td class="num">${money(remanente)}</td></tr>`;
    const filas = filaRemanente + asientosInforme.map(a => `<tr><td>${fmtFecha(a.fecha)}</td><td>${a.concepto}</td><td>${folioLabel(a.folio)}</td>
      <td class="num">${a.tipo === "ingreso" ? money(a.monto) : ""}</td><td class="num">${a.tipo === "egreso" ? money(a.monto) : ""}</td><td class="num">${money(a.saldo)}</td></tr>`).join("");
    const cuerpo = `<table><thead><tr><th>Fecha</th><th>Concepto</th><th>Folio</th><th class="num">Ingreso</th><th class="num">Egreso</th><th class="num">Saldo</th></tr></thead>
      <tbody>${filas}</tbody>
      <tfoot><tr><td colspan="3">Totales del mes</td><td class="num">${money(totInforme.ingresos)}</td><td class="num">${money(totInforme.egresos)}</td><td class="num">${money(saldoCierre)}</td></tr></tfoot></table>`;
    win.document.write(documentoReporte({
      logia, subtitulo: `Fondo de beneficencia · Informe de ${MESES[mesInforme - 1]} ${anio}`,
      derecha: `Saldo del fondo: ${money(saldo)}`, cuerpo, hoyISO: hoyISO(),
    }));
    win.document.close(); win.focus(); win.print();
  }

  const TABS: { id: Tab; label: string }[] = [
    { id: "resumen", label: "Resumen" },
    { id: "ingresos", label: "Ingresos (Saco)" },
    { id: "egresos", label: "Egresos" },
    { id: "informe", label: "Informe mensual" },
  ];

  return (
    <div>
      <PageTitle
        title="Hospitalería"
        subtitle={logia ? `${logia.nombre} Nº ${logia.numero} · Fondo del Saco de beneficencia` : "Fondo de beneficencia"}
        action={<div className="text-right"><div className="text-xs text-slate-500">Saldo del fondo</div><div className={`text-xl font-bold ${saldo < 0 ? "text-rose-600" : "text-navy"}`}>{money(saldo)}</div></div>}
      />

      {!puedeEditar && <Card className="mb-6"><p className="text-sm text-slate-500">Vista de <b>solo lectura</b>: puedes consultar el fondo de beneficencia y descargar reportes, pero no editarlo.</p></Card>}
      {sinLogia && <Card className="mb-6"><p className="text-sm text-amber-700">Selecciona una logia activa en el encabezado.</p></Card>}

      <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-sm -mb-px border-b-2 ${tab === t.id ? "border-gold text-navy font-semibold" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* RESUMEN */}
      {tab === "resumen" && (
        <div className="grid sm:grid-cols-3 gap-4">
          <Stat label="Saldo del fondo" value={money(saldo)} sub="Ingresos − egresos (a la fecha)" />
          <Stat label={`Ingresos de ${MESES[mesActual - 1]}`} value={money(totMes.ingresos)} sub="Saco de beneficencia" />
          <Stat label={`Egresos de ${MESES[mesActual - 1]}`} value={money(totMes.egresos)} />
        </div>
      )}

      {/* INGRESOS */}
      {tab === "ingresos" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {puedeEditar && (
            <Card>
              <h3 className="font-semibold text-navy mb-3">Registrar Saco de beneficencia</h3>
              {tenidas.length === 0
                ? <p className="text-sm text-amber-700">No hay tenidas. El ingreso se liga a una tenida creada por el secretario.</p>
                : (
                  <div className="space-y-3">
                    <Select label="Tenida" value={ing.tenida_id} onChange={e => setIng({ ...ing, tenida_id: e.target.value })}>
                      <option value="">Selecciona la tenida…</option>
                      {tenidas.map(t => <option key={t.id} value={t.id}>{fmtFecha(t.fecha)} · {t.titulo}</option>)}
                    </Select>
                    <Input label="Concepto" value={ing.concepto} onChange={e => setIng({ ...ing, concepto: e.target.value })} />
                    <Input label="Monto" type="number" min="0" step="0.01" value={ing.monto} onChange={e => setIng({ ...ing, monto: e.target.value })} />
                    <Input label="Folio (opcional)" value={ing.folio} onChange={e => setIng({ ...ing, folio: e.target.value })} placeholder="Se muestra “---” si se deja vacío" />
                    <Button onClick={agregarIngreso} className="w-full" disabled={sinLogia || !ing.tenida_id}>Agregar ingreso</Button>
                  </div>
                )}
            </Card>
          )}
          <Card className={`${puedeEditar ? "lg:col-span-2" : "lg:col-span-3"} p-0 overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Tenida</th>
                <th className="text-left p-3">Folio</th><th className="text-right p-3">Monto</th>{puedeEditar && <th className="p-3"></th>}
              </tr></thead>
              <tbody>
                {ingresos.map(m => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap text-slate-600">{fmtFecha(m.fecha)}</td>
                    <td className="p-3 text-slate-700">{m.concepto}<span className="text-slate-400"> · {tenidaLabel(m.tenida_id)}</span></td>
                    <td className="p-3 text-slate-500">{folioLabel(m.folio)}</td>
                    <td className="p-3 text-right font-medium text-emerald-700 whitespace-nowrap">{money(m.monto)}</td>
                    {puedeEditar && <td className="p-3 text-right"><button onClick={() => borrar(m.id)} className="text-slate-400 hover:text-rose-600 text-xs">Eliminar</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {ingresos.length === 0 && <Empty>Aún no hay ingresos del Saco de beneficencia.</Empty>}
          </Card>
        </div>
      )}

      {/* EGRESOS */}
      {tab === "egresos" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {puedeEditar && (
            <Card>
              <h3 className="font-semibold text-navy mb-3">Registrar egreso</h3>
              <div className="space-y-3">
                <Input label="Fecha" type="date" value={egr.fecha} onChange={e => setEgr({ ...egr, fecha: e.target.value })} />
                <Input label="Concepto" value={egr.concepto} onChange={e => setEgr({ ...egr, concepto: e.target.value })} placeholder="Ej. Apoyo a hermano, despensa…" />
                <Input label="Monto" type="number" min="0" step="0.01" value={egr.monto} onChange={e => setEgr({ ...egr, monto: e.target.value })} />
                <Input label="Folio (opcional)" value={egr.folio} onChange={e => setEgr({ ...egr, folio: e.target.value })} placeholder="Se muestra “---” si se deja vacío" />
                <Button onClick={agregarEgreso} className="w-full" disabled={sinLogia}>Agregar egreso</Button>
              </div>
            </Card>
          )}
          <Card className={`${puedeEditar ? "lg:col-span-2" : "lg:col-span-3"} p-0 overflow-x-auto`}>
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Concepto</th>
                <th className="text-left p-3">Folio</th><th className="text-right p-3">Monto</th>{puedeEditar && <th className="p-3"></th>}
              </tr></thead>
              <tbody>
                {egresos.map(m => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap text-slate-600">{fmtFecha(m.fecha)}</td>
                    <td className="p-3 text-slate-700">{m.concepto}</td>
                    <td className="p-3 text-slate-500">{folioLabel(m.folio)}</td>
                    <td className="p-3 text-right font-medium text-rose-600 whitespace-nowrap">−{money(m.monto)}</td>
                    {puedeEditar && <td className="p-3 text-right"><button onClick={() => borrar(m.id)} className="text-slate-400 hover:text-rose-600 text-xs">Eliminar</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {egresos.length === 0 && <Empty>Aún no hay egresos registrados.</Empty>}
          </Card>
        </div>
      )}

      {/* INFORME MENSUAL */}
      {tab === "informe" && (
        <div>
          <Card className="mb-4">
            <div className="flex flex-wrap items-end gap-3 justify-between">
              <Select label="Mes" value={String(mesInforme)} onChange={e => setMesInforme(Number(e.target.value))}>
                {MESES.map((m, i) => <option key={m} value={i + 1}>{m} {anio}</option>)}
              </Select>
              <div className="flex items-end gap-4">
                <div className="text-right"><div className="text-xs text-slate-500">Saldo del fondo</div><div className={`text-lg font-bold ${saldo < 0 ? "text-rose-600" : "text-navy"}`}>{money(saldo)}</div></div>
                <Button variant="gold" onClick={descargarInforme} disabled={sinLogia}>Descargar PDF</Button>
              </div>
            </div>
          </Card>
          <Card className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-slate-500 border-b">
                <th className="text-left p-3">Fecha</th><th className="text-left p-3">Concepto</th><th className="text-left p-3">Folio</th>
                <th className="text-right p-3">Ingreso</th><th className="text-right p-3">Egreso</th><th className="text-right p-3">Saldo</th>
              </tr></thead>
              <tbody>
                <tr className="border-b bg-slate-50/60">
                  <td className="p-3 text-slate-400">—</td>
                  <td className="p-3 italic text-slate-500">Remanente del mes anterior</td>
                  <td className="p-3 text-slate-400">—</td>
                  <td className="p-3"></td><td className="p-3"></td>
                  <td className="p-3 text-right font-medium text-navy whitespace-nowrap">{money(remanente)}</td>
                </tr>
                {asientosInforme.map((a, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="p-3 whitespace-nowrap text-slate-600">{fmtFecha(a.fecha)}</td>
                    <td className="p-3 text-slate-700">{a.concepto}</td>
                    <td className="p-3 text-slate-500">{folioLabel(a.folio)}</td>
                    <td className="p-3 text-right text-emerald-700 whitespace-nowrap">{a.tipo === "ingreso" ? money(a.monto) : ""}</td>
                    <td className="p-3 text-right text-rose-600 whitespace-nowrap">{a.tipo === "egreso" ? money(a.monto) : ""}</td>
                    <td className="p-3 text-right font-medium text-navy whitespace-nowrap">{money(a.saldo)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-slate-300 font-semibold text-navy">
                <td className="p-3" colSpan={3}>Totales de {MESES[mesInforme - 1]}</td>
                <td className="p-3 text-right text-emerald-700">{money(totInforme.ingresos)}</td>
                <td className="p-3 text-right text-rose-600">{money(totInforme.egresos)}</td>
                <td className="p-3 text-right">{money(saldoCierre)}</td>
              </tr></tfoot>
            </table>
            {asientosInforme.length === 0 && <Empty>Sin movimientos en {MESES[mesInforme - 1]} {anio}.</Empty>}
          </Card>
        </div>
      )}
    </div>
  );
}
