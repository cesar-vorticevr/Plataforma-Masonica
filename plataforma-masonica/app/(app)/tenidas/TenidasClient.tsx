"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Stat, Button, Input, Select, Empty, Modal } from "@/components/ui";
import { addTenida, setAsistencia, MiembroTenida, AsistenciaRow } from "@/lib/data/tenidas";
import { Tenida, ClaseTenida, Camara, MESES, CLASE_LABEL, CAMARA_ORDINAL_LABEL } from "@/lib/types";
import { fecha } from "@/lib/format";
import { documentoReporte } from "@/lib/reporte";

const MESES_LARGOS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS_SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]; // semana inicia lunes

// Fecha del <input type=date> (YYYY-MM-DD) → ISO en mediodía LOCAL. Almacenar mediodía (y no
// medianoche UTC) evita que la tenida "salte" al día anterior al releerla en zonas horarias con
// offset negativo (MX), de modo que cae siempre en la misma celda del calendario que se eligió.
function fechaInputAISO(f: string): string {
  const [y, m, d] = f.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}
// Día local (año/mes/día) de una tenida, en la misma base que usa lib/format.fecha para mostrarla.
function diaLocal(iso: string) {
  const dt = new Date(iso);
  return { anio: dt.getFullYear(), mes: dt.getMonth(), dia: dt.getDate() };
}
const dosDigitos = (n: number) => String(n).padStart(2, "0");

// Isla de tenidas: renderiza directo desde los props del servidor (fuente única de verdad). La logia
// sobre la que opera un admin global la fija el selector del header (logia activa); tras cambiar de
// logia o tras una mutación, router.refresh() recarga los datos desde el servidor.
export default function TenidasClient({ global, logiaId, logia, tenidas, miembros, asistencias }:
  { global: boolean; logiaId: string;
    logia: { nombre: string; numero: number; oriente: string; logo_url?: string | null } | null;
    tenidas: Tenida[]; miembros: MiembroTenida[]; asistencias: AsistenciaRow[] }) {
  const { user } = useAuth();
  const router = useRouter();
  const hoy = new Date();
  const [sel, setSel] = useState<string | null>(null);
  const [mesSel, setMesSel] = useState(hoy.getMonth());
  const [anioSel, setAnioSel] = useState(hoy.getFullYear());
  const [nueva, setNueva] = useState<{ titulo: string; fecha: string; clase: ClaseTenida; camara: Camara }>(
    { titulo: "", fecha: "", clase: "ordinaria", camara: "aprendiz" });
  const [modalNueva, setModalNueva] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  // Recarga desde el servidor (RLS) y limpia la selección. Se usa SOLO tras el alta de una tenida:
  // al crear no hay una tenida "en curso", así que deseleccionar es lo correcto.
  function refrescar() {
    setSel(null);
    router.refresh();
  }

  // Admin global sin ninguna logia creada: estado vacío claro, no un formulario que no puede operar.
  if (global && !logiaId) {
    return (
      <div>
        <PageTitle title="Tenidas y asistencia" subtitle="Calendario de tenidas y registro de asistencia." />
        <Card><div className="p-6 text-center text-slate-400 text-sm">Aún no hay logias creadas.</div></Card>
      </div>
    );
  }

  const total = tenidas.length;

  // Clave comparable AAAAMMDD para fechas (tenida ISO en base local; fecha_inicio/registro 'YYYY-MM-DD').
  const claveTenida = (iso: string) => { const { anio, mes, dia } = diaLocal(iso); return anio * 10000 + (mes + 1) * 100 + dia; };
  const inicioDe = (h: MiembroTenida) => (h.fecha_inicio ?? h.fecha_registro).slice(0, 10);
  const claveInicio = (h: MiembroTenida) => { const [y, m, d] = inicioDe(h).split("-").map(Number); return y * 10000 + m * 100 + d; };
  const elegible = (t: Tenida, h: MiembroTenida) => claveTenida(t.fecha) >= claveInicio(h);
  const presente = (tenidaId: string, id: string) => asistencias.find(a => a.tenida_id === tenidaId && a.usuario_id === id)?.presente ?? false;

  // Asistencia REAL del hermano: solo cuentan las tenidas desde su fecha de ingreso.
  function statsDe(h: MiembroTenida) {
    const elegibles = tenidas.filter(t => elegible(t, h));
    const presentes = elegibles.filter(t => presente(t.id, h.id)).length;
    return { elegibles: elegibles.length, presentes, ausencias: elegibles.length - presentes, pct: elegibles.length ? Math.round((presentes / elegibles.length) * 100) : 0 };
  }
  const pctLogia = miembros.length ? Math.round(miembros.reduce((s, h) => s + statsDe(h).pct, 0) / miembros.length) : 0;
  const tenida = tenidas.find(t => t.id === sel);
  const tenidasAsc = [...tenidas].sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

  // ---- Cuadrícula del mes en foco ----
  const porDia = new Map<number, Tenida>();
  for (const t of tenidas) {
    const { anio, mes, dia } = diaLocal(t.fecha);
    if (anio === anioSel && mes === mesSel && !porDia.has(dia)) porDia.set(dia, t);
  }
  const diasEnMes = new Date(anioSel, mesSel + 1, 0).getDate();
  const offset = (new Date(anioSel, mesSel, 1).getDay() + 6) % 7; // lunes = 0
  const celdas: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: diasEnMes }, (_, i) => i + 1),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  const esHoy = (dia: number) =>
    anioSel === hoy.getFullYear() && mesSel === hoy.getMonth() && dia === hoy.getDate();

  // Selector de año: actual-3…actual+1, ampliado para incluir siempre el año navegado.
  const anioBase = hoy.getFullYear();
  const anioMin = Math.min(anioBase - 3, anioSel);
  const anioMax = Math.max(anioBase + 1, anioSel);
  const anios = Array.from({ length: anioMax - anioMin + 1 }, (_, i) => anioMin + i);

  function cambiarMes(delta: number) {
    let m = mesSel + delta, y = anioSel;
    if (m < 0) { m = 11; y -= 1; } else if (m > 11) { m = 0; y += 1; }
    setMesSel(m); setAnioSel(y);
  }
  function clicDia(dia: number | null) {
    if (dia == null) return;
    const t = porDia.get(dia);
    if (t) { setSel(t.id); return; }
    // Día vacío → abrir el modal de alta con esa fecha precargada (alta rápida desde el calendario).
    setError(null);
    setNueva(s => ({ ...s, fecha: `${anioSel}-${dosDigitos(mesSel + 1)}-${dosDigitos(dia)}` }));
    setModalNueva(true);
  }

  // Tendencia de asistencia por mes del año en curso (presentes / registros de ese mes).
  const anioActual = hoy.getFullYear();
  const tenidasAnio = tenidas.filter(t => new Date(t.fecha).getFullYear() === anioActual);
  const porMes = MESES.map((m, i) => {
    const ids = new Set(tenidasAnio.filter(t => new Date(t.fecha).getMonth() === i).map(t => t.id));
    const regs = asistencias.filter(a => ids.has(a.tenida_id));
    const presentes = regs.filter(a => a.presente).length;
    return { mes: m, tenidas: ids.size, pct: regs.length ? Math.round((presentes / regs.length) * 100) : 0 };
  });

  async function crear() {
    setError(null);
    if (!logiaId) { setError("Selecciona una logia en el encabezado antes de crear una tenida."); return; }
    if (!nueva.fecha) { setError("Indica la fecha de la tenida."); return; }
    setEnviando(true);
    // Título opcional: si se omite, se autogenera desde el catálogo (clase + cámara).
    const titulo = nueva.titulo.trim() || `${CLASE_LABEL[nueva.clase]} de ${CAMARA_ORDINAL_LABEL[nueva.camara]}`;
    const { error } = await addTenida(
      createClient(), logiaId, nueva.clase, nueva.camara, fechaInputAISO(nueva.fecha), titulo);
    setEnviando(false);
    if (error) { setError("No se pudo crear la tenida. Inténtalo de nuevo."); return; }
    setNueva({ titulo: "", fecha: "", clase: "ordinaria", camara: "aprendiz" });
    setModalNueva(false);
    refrescar();
  }
  async function marcar(usuarioId: string, presente: boolean) {
    if (!tenida) return;
    setError(null);
    const { error } = await setAsistencia(createClient(), tenida.id, usuarioId, presente);
    if (error) { setError("No se pudo registrar la asistencia. Inténtalo de nuevo."); return; }
    // Conserva la tenida seleccionada para poder marcar a varios hermanos seguidos.
    router.refresh();
  }

  // ---- Reportes de asistencia (vista imprimible → Guardar como PDF) ----
  const fechaCorta = (iso: string) => { const { mes, dia } = diaLocal(iso); return `${dosDigitos(dia)}/${dosDigitos(mes + 1)}`; };
  const nombreH = (h: MiembroTenida) => h.nombre.split("(")[0].trim();
  function imprimir(subtitulo: string, cuerpo: string) {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    const hoyISO = hoy.toISOString().slice(0, 10);
    win.document.write(documentoReporte({
      logia, subtitulo, derecha: `Asistencia logia: ${pctLogia}%`, cuerpo, hoyISO,
      pie: `Generado el ${fecha(hoyISO)} · ${total} tenida(s) registradas · Plataforma Masónica`,
    }));
    win.document.close(); win.focus(); win.print();
  }
  function descargarReporteGeneral() {
    const filas = miembros.map(h => { const s = statsDe(h); return `<tr><td>${nombreH(h)}</td><td class="num">${s.elegibles}</td><td class="num">${s.presentes}</td><td class="num">${s.ausencias}</td><td class="num">${s.pct}%</td></tr>`; }).join("");
    const cuerpo = `<table><thead><tr><th>Hermano</th><th class="num">Tenidas (desde su ingreso)</th><th class="num">Asistencias</th><th class="num">Ausencias</th><th class="num">%</th></tr></thead>
      <tbody>${filas || `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:16px">Sin hermanos.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="4">Asistencia promedio de la logia</td><td class="num">${pctLogia}%</td></tr></tfoot></table>`;
    imprimir("Reporte general de asistencia", cuerpo);
  }
  function descargarReporteHermano(h: MiembroTenida) {
    const s = statsDe(h);
    const elegibles = tenidasAsc.filter(t => elegible(t, h));
    const filas = elegibles.map(t => `<tr><td>${fecha(t.fecha)}</td><td>${t.titulo}</td><td>${CLASE_LABEL[t.clase]} · ${CAMARA_ORDINAL_LABEL[t.camara]}</td><td>${presente(t.id, h.id) ? "Presente" : "Ausente"}</td></tr>`).join("");
    const cuerpo = `<h2 style="font-size:13px;margin:0 0 8px">Hermano: ${nombreH(h)} · Ingreso: ${fecha(inicioDe(h))}</h2>
      <table><thead><tr><th>Fecha</th><th>Tenida</th><th>Tipo</th><th>Asistencia</th></tr></thead>
      <tbody>${filas || `<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:16px">Sin tenidas desde su ingreso.</td></tr>`}</tbody>
      <tfoot><tr><td colspan="2">Asistencias / tenidas</td><td>${s.presentes} de ${s.elegibles}</td><td>${s.pct}%</td></tr></tfoot></table>`;
    imprimir(`Asistencia de ${nombreH(h)}`, cuerpo);
  }

  // Etiqueta legible de la fecha seleccionada (sin desfase de zona horaria: se parsea el texto).
  const [ey, em, ed] = (nueva.fecha || "").split("-");
  const etiquetaFecha = nueva.fecha ? `${Number(ed)} de ${MESES_LARGOS[Number(em) - 1]} ${ey}` : "";

  // Campos de alta de tenida, reutilizados en el modal (calendario) y en la tarjeta lateral.
  const camposAlta = (
    <div className="space-y-2">
      <Select label="Clase" value={nueva.clase}
        onChange={e => setNueva(s => ({ ...s, clase: e.target.value as ClaseTenida }))}>
        <option value="ordinaria">Ordinaria</option>
        <option value="extraordinaria">Extraordinaria</option>
      </Select>
      <Select label="Cámara" value={nueva.camara}
        onChange={e => setNueva(s => ({ ...s, camara: e.target.value as Camara }))}>
        <option value="aprendiz">Primera Cámara</option>
        <option value="companero">Segunda Cámara</option>
        <option value="maestro">Tercera Cámara</option>
      </Select>
      <Input label="Título (opcional)" placeholder="Se genera del tipo si lo dejas vacío"
        value={nueva.titulo} onChange={e => setNueva(s => ({ ...s, titulo: e.target.value }))} />
    </div>
  );

  return (
    <div>
      <PageTitle title="Tenidas y asistencia" subtitle="Calendario de tenidas y registro de asistencia." />
      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <Stat label="Tenidas registradas" value={total} />
        <Stat label="Asistencia promedio (logia)" value={`${pctLogia}%`} />
        <Stat label="Hermanos activos" value={miembros.length} />
      </div>

      {/* Calendario del mes (ancho completo) */}
      <Card className="mb-4">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="font-semibold text-navy">Calendario</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => cambiarMes(-1)} aria-label="Mes anterior"
              className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600">‹</button>
            <Select aria-label="Mes" value={mesSel} onChange={e => setMesSel(Number(e.target.value))}>
              {MESES_LARGOS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </Select>
            <Select aria-label="Año" value={anioSel} onChange={e => setAnioSel(Number(e.target.value))}>
              {anios.map(a => <option key={a} value={a}>{a}</option>)}
            </Select>
            <button onClick={() => cambiarMes(1)} aria-label="Mes siguiente"
              className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600">›</button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {DIAS_SEMANA.map(d => (
            <div key={d} className="text-center text-xs font-medium text-slate-400 py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {celdas.map((dia, i) => {
            if (dia == null) return <div key={`x${i}`} className="min-h-[64px]" />;
            const t = porDia.get(dia);
            const activa = t && sel === t.id;
            const base = "min-h-[64px] rounded-lg p-1.5 text-left flex flex-col transition-colors";
            const estado = activa
              ? "bg-navy text-white"
              : t
                ? "bg-royal/10 hover:bg-royal/20 text-navy"
                : "bg-slate-50 hover:bg-slate-100 text-slate-500";
            return (
              <button key={dia} onClick={() => clicDia(dia)} className={`${base} ${estado}`}
                title={t ? t.titulo : "Crear tenida este día"}>
                <span className={`text-xs font-semibold ${esHoy(dia) && !activa ? "text-royal" : ""}`}>
                  {dia}{esHoy(dia) && <span className="ml-0.5 align-top text-[9px]">•</span>}
                </span>
                {t && (
                  <span className={`mt-auto text-[11px] leading-tight line-clamp-2 ${activa ? "text-white/90" : "text-navy/80"}`}>
                    {t.titulo}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-400 mt-3">Haz clic en un día {total === 0 ? "para crear la primera tenida" : "vacío para agregar una tenida"}; en un día con tenida, para pasar lista.</p>
      </Card>

      {/* Alta rápida desde el calendario */}
      <Modal open={modalNueva} onClose={() => setModalNueva(false)} title="Agregar tenida">
        <div className="space-y-3">
          <p className="text-sm text-slate-500">Fecha: <span className="font-medium text-navy">{etiquetaFecha || "—"}</span></p>
          {camposAlta}
          <Button className="w-full" onClick={crear} disabled={enviando}>{enviando ? "Agregando…" : "Agregar tenida"}</Button>
          {error && <p className="text-rose-600 text-sm" role="alert">{error}</p>}
        </div>
      </Modal>

      {/* Alta de tenida + pasar lista */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="md:col-span-1">
          <h3 className="font-semibold text-navy mb-1">Nueva tenida</h3>
          <p className="text-xs text-slate-400 mb-3">También puedes hacer clic en un día del calendario para agregarla más rápido.</p>
          <div className="space-y-2">
            {camposAlta}
            <Input label="Fecha" type="date" value={nueva.fecha}
              onChange={e => setNueva(s => ({ ...s, fecha: e.target.value }))} />
            <Button className="w-full" onClick={crear} disabled={enviando}>{enviando ? "Agregando…" : "Agregar tenida"}</Button>
            {error && !modalNueva && <p className="text-rose-600 text-sm" role="alert">{error}</p>}
          </div>
        </Card>

        <Card className="md:col-span-2">
          {!tenida ? <Empty>Selecciona una tenida en el calendario para pasar lista.</Empty> : (
            <>
              <h3 className="font-semibold text-navy mb-1">{tenida.titulo}</h3>
              <p className="text-xs text-slate-400 mb-4">
                {fecha(tenida.fecha)} · {CLASE_LABEL[tenida.clase]} · {CAMARA_ORDINAL_LABEL[tenida.camara]} · Marca la asistencia
              </p>
              <div className="space-y-2">
                {miembros.map(h => {
                  const presente = asistencias.find(a => a.tenida_id === tenida.id && a.usuario_id === h.id)?.presente ?? false;
                  return (
                    <label key={h.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50">
                      <span className="text-sm text-slate-700">{h.nombre.split("(")[0].trim()}</span>
                      <input type="checkbox" checked={presente}
                        onChange={e => marcar(h.id, e.target.checked)}
                        className="w-5 h-5 accent-emerald-500" />
                    </label>
                  );
                })}
                {miembros.length === 0 && <Empty>No hay hermanos validados en la logia.</Empty>}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-6 p-0">
        <div className="flex items-center justify-between gap-3 p-4 pb-2">
          <h3 className="font-semibold text-navy">Matriz de asistencia</h3>
          <Button variant="gold" onClick={descargarReporteGeneral} disabled={miembros.length === 0}>Reporte general (PDF)</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-slate-500 border-b">
              <th className="text-left p-3 sticky left-0 bg-white">Hermano</th>
              {tenidasAsc.map(t => <th key={t.id} className="p-2 text-center font-medium whitespace-nowrap" title={t.titulo}>{fechaCorta(t.fecha)}</th>)}
              <th className="p-2 text-center">%</th>
              <th className="p-2"></th>
            </tr></thead>
            <tbody>
              {miembros.map(h => {
                const s = statsDe(h);
                return (
                  <tr key={h.id} className="border-b last:border-0">
                    <td className="p-3 font-medium text-slate-700 sticky left-0 bg-white whitespace-nowrap">{nombreH(h)}</td>
                    {tenidasAsc.map(t => {
                      if (!elegible(t, h)) {
                        return <td key={t.id} className="p-1 text-center"><div title="Antes de su ingreso" className="w-7 h-7 mx-auto rounded-md bg-slate-50 text-slate-300 grid place-items-center text-[10px]">–</div></td>;
                      }
                      const ok = presente(t.id, h.id);
                      return <td key={t.id} className="p-1 text-center"><div title={`${fecha(t.fecha)} · ${ok ? "Presente" : "Ausente"}`} className={`w-7 h-7 mx-auto rounded-md grid place-items-center text-xs ${ok ? "bg-emerald-500 text-white" : "bg-rose-50 text-rose-300 border border-rose-200"}`}>{ok ? "✓" : ""}</div></td>;
                    })}
                    <td className="p-2 text-center font-semibold text-navy">{s.pct}%</td>
                    <td className="p-2 text-right"><button onClick={() => descargarReporteHermano(h)} className="text-royal hover:underline text-xs">PDF</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {miembros.length === 0
          ? <p className="p-4 text-xs text-slate-400">No hay hermanos validados en la logia.</p>
          : tenidasAsc.length === 0
            ? <p className="p-4 text-xs text-slate-400">Aún no hay tenidas registradas.</p>
            : null}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 p-4 pt-2 border-t border-slate-100">
          <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-emerald-500 inline-block" /> Asistió</span>
          <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-rose-50 border border-rose-200 inline-block" /> Ausente</span>
          <span className="flex items-center gap-1"><span className="w-4 h-4 rounded bg-slate-50 inline-block" /> Antes de su ingreso</span>
          <span className="ml-auto">Columnas = tenidas (día/mes). El % cuenta solo desde el ingreso de cada hermano.</span>
        </div>
      </Card>

      <Card className="mt-6">
        <h3 className="font-semibold text-navy mb-3">Tendencia de asistencia por mes · {anioActual}</h3>
        <div className="flex items-end gap-1 h-32">
          {porMes.map(x => (
            <div key={x.mes} className="flex-1 flex flex-col items-center justify-end gap-1" title={`${x.tenidas} tenida(s) · ${x.pct}%`}>
              <div className="w-full rounded-t bg-royal/80" style={{ height: `${x.pct}%`, minHeight: x.tenidas ? 2 : 0 }} />
              <span className="text-[10px] text-slate-400">{x.mes}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-2">Porcentaje de asistencia por mes (sobre los registros de las tenidas del mes). Los meses sin tenidas aparecen vacíos.</p>
      </Card>
    </div>
  );
}
