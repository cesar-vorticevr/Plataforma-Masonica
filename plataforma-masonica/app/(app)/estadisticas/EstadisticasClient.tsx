"use client";
import { Card, PageTitle, Empty } from "@/components/ui";
import { CapitaLogiaAgg } from "@/lib/data/tesoreria";
import { AsistenciaLogiaAgg } from "@/lib/data/tenidas";

const mxn = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

// Estadísticas agregadas por logia (cápitas y asistencia). El módulo de Salud está desactivado por
// ahora; cuando se reactive, aquí vuelve el agregado anonimizado de salud.
export default function EstadisticasClient({ capitas = [], asistencia = [] }:
  { capitas?: CapitaLogiaAgg[]; asistencia?: AsistenciaLogiaAgg[] }) {
  const vacio = capitas.length === 0 && asistencia.length === 0;

  return (
    <div>
      <PageTitle title="Estadísticas" subtitle="Agregado por logia de cápitas y asistencia." />

      {vacio && <Card><Empty>Aún no hay datos agregados para mostrar.</Empty></Card>}

      {capitas.length > 0 && (
        <Card className="mb-6 p-0 overflow-hidden">
          <div className="p-4 border-b font-semibold text-navy">Cápitas por logia (agregado)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b">
                <th className="p-3">Logia</th><th>Recaudado</th><th>Cumplimiento</th><th>Pagos</th></tr></thead>
              <tbody>
                {capitas.map(c => (
                  <tr key={c.logia_id} className="border-b last:border-0">
                    <td className="p-3 text-slate-700">{c.nombre} <span className="text-slate-400">N.°{c.numero}</span></td>
                    <td className="text-navy font-medium">{mxn(c.recaudado)}</td>
                    <td className="text-slate-600">{c.cumplimiento_pct}%</td>
                    <td className="text-slate-500 text-xs">{c.pagos_cubiertos}/{c.pagos_registrados}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="p-3 text-xs text-slate-400">Cifras agregadas por logia. No se muestran pagos individuales.</p>
        </Card>
      )}

      {asistencia.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="p-4 border-b font-semibold text-navy">Asistencia por logia (agregado)</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500 border-b">
                <th className="p-3">Logia</th><th>Asistencia</th><th>Tenidas</th><th>Registros</th></tr></thead>
              <tbody>
                {asistencia.map(a => (
                  <tr key={a.logia_id} className="border-b last:border-0">
                    <td className="p-3 text-slate-700">{a.nombre} <span className="text-slate-400">N.°{a.numero}</span></td>
                    <td className="text-navy font-medium">{a.asistencia_pct}%</td>
                    <td className="text-slate-600">{a.tenidas}</td>
                    <td className="text-slate-500 text-xs">{a.presentes}/{a.registros}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="p-3 text-xs text-slate-400">Cifras agregadas por logia. No se muestran asistencias individuales.</p>
        </Card>
      )}
    </div>
  );
}
