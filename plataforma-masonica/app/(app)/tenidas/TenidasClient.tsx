"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Stat, Button, Input, Select, Empty, Modal } from "@/components/ui";
import { addTenida, updateTenida, deleteTenida, setAsistencia, subirActa, urlActa, eliminarActa, MiembroTenida, AsistenciaRow } from "@/lib/data/tenidas";
import { Tenida, ClaseTenida, Camara, MESES, CLASE_LABEL, CAMARA_ORDINAL_LABEL } from "@/lib/types";
import { fecha } from "@/lib/format";
import { documentoReporte } from "@/lib/reporte";
import { crearZip, ArchivoZip } from "@/lib/zip";
import { can } from "@/lib/roles";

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
  // Edición / borrado de la tenida seleccionada.
  const [modalEditar, setModalEditar] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [edita, setEdita] = useState<{ titulo: string; fecha: string; clase: ClaseTenida; camara: Camara }>(
    { titulo: "", fecha: "", clase: "ordinaria", camara: "aprendiz" });
  const [procesando, setProcesando] = useState(false);
  const [errAccion, setErrAccion] = useState<string | null>(null);
  // Actas de las sesiones.
  const [actaSubiendo, setActaSubiendo] = useState<string | null>(null);
  const [actaBorrar, setActaBorrar] = useState<Tenida | null>(null);
  const [zipCargando, setZipCargando] = useState(false);
  const [errActa, setErrActa] = useState<string | null>(null);
  const [vista, setVista] = useState<"tenidas" | "asistencia">("tenidas");
  const [actaUrl, setActaUrl] = useState<string | null>(null);
  const [filtroMes, setFiltroMes] = useState<number | "todos">("todos");
  const [filtroCamara, setFiltroCamara] = useState<Camara | "todas">("todas");

  // URL firmada del acta de la tenida seleccionada, para el preview embebido (solo PDF se ve inline).
  useEffect(() => {
    const path = tenidas.find(x => x.id === sel)?.acta_path ?? null;
    let vivo = true;
    Promise.resolve(path ? urlActa(createClient(), path) : null).then(u => { if (vivo) setActaUrl(u); });
    return () => { vivo = false; };
  }, [sel, tenidas]);

  if (!user) return null;
  const esPdf = (nombre?: string | null) => /\.pdf$/i.test(nombre ?? "");
  // El Venerable Maestro (y cualquier no-editor) ve todo y descarga, pero NO edita. RLS lo respalda.
  const puedeEditar = can.editarTenidas(user);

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

  // Lista del apartado TENIDAS: filtrada (mes/cámara) y agrupada por "Mes Año" (más recientes primero).
  const tenidasLista = [...tenidas]
    .filter(t => (filtroMes === "todos" || diaLocal(t.fecha).mes === filtroMes) && (filtroCamara === "todas" || t.camara === filtroCamara))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  const gruposTenidas: { clave: string; label: string; items: Tenida[] }[] = [];
  for (const t of tenidasLista) {
    const { anio, mes } = diaLocal(t.fecha);
    const clave = `${anio}-${mes}`;
    let g = gruposTenidas.find(x => x.clave === clave);
    if (!g) { g = { clave, label: `${MESES_LARGOS[mes]} ${anio}`, items: [] }; gruposTenidas.push(g); }
    g.items.push(t);
  }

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
    if (!puedeEditar) return; // solo editores crean tenidas desde el calendario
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
    if (!puedeEditar) return;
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
    if (!puedeEditar || !tenida) return;
    setError(null);
    const { error } = await setAsistencia(createClient(), tenida.id, usuarioId, presente);
    if (error) { setError("No se pudo registrar la asistencia. Inténtalo de nuevo."); return; }
    // Conserva la tenida seleccionada para poder marcar a varios hermanos seguidos.
    router.refresh();
  }

  // Abre el modal de edición sembrado con los datos de la tenida seleccionada.
  function abrirEditar() {
    if (!tenida) return;
    setErrAccion(null);
    const { anio, mes, dia } = diaLocal(tenida.fecha);
    setEdita({ titulo: tenida.titulo, fecha: `${anio}-${dosDigitos(mes + 1)}-${dosDigitos(dia)}`, clase: tenida.clase, camara: tenida.camara });
    setModalEditar(true);
  }
  async function guardarEdicion() {
    if (!puedeEditar || !tenida) return;
    setErrAccion(null);
    if (!edita.fecha) { setErrAccion("Indica la fecha de la tenida."); return; }
    setProcesando(true);
    const titulo = edita.titulo.trim() || `${CLASE_LABEL[edita.clase]} de ${CAMARA_ORDINAL_LABEL[edita.camara]}`;
    const { error } = await updateTenida(createClient(), tenida.id, edita.clase, edita.camara, fechaInputAISO(edita.fecha), titulo);
    setProcesando(false);
    if (error) { setErrAccion("No se pudo guardar la tenida. Inténtalo de nuevo."); return; }
    setModalEditar(false);
    router.refresh(); // conserva la selección (la tenida sigue existiendo)
  }
  async function borrar() {
    if (!puedeEditar || !tenida) return;
    setErrAccion(null);
    setProcesando(true);
    const { error } = await deleteTenida(createClient(), tenida.id);
    setProcesando(false);
    if (error) { setErrAccion("No se pudo eliminar la tenida. Inténtalo de nuevo."); return; }
    setConfirmarBorrar(false);
    refrescar(); // limpia la selección: la tenida ya no existe
  }

  // ---- Actas ----
  const isoDia = (iso: string) => { const { anio, mes, dia } = diaLocal(iso); return `${anio}-${dosDigitos(mes + 1)}-${dosDigitos(dia)}`; };
  async function subirActaDe(t: Tenida, file: File | null) {
    if (!puedeEditar || !file) return;
    setErrActa(null);
    if (!/\.(pdf|doc|docx)$/i.test(file.name)) {
      setErrActa("El acta debe ser un archivo PDF o Word (.pdf, .doc, .docx)."); return;
    }
    setActaSubiendo(t.id);
    const { error } = await subirActa(createClient(), t, file);
    setActaSubiendo(null);
    if (error) { setErrActa("No se pudo subir el acta. Revisa el formato (PDF o Word) y que no exceda 15 MB."); return; }
    router.refresh();
  }
  async function descargarActaDe(t: Tenida) {
    if (!t.acta_path) return;
    setErrActa(null);
    const url = await urlActa(createClient(), t.acta_path, t.acta_nombre ?? "acta");
    if (!url) { setErrActa("No se pudo generar el enlace de descarga."); return; }
    window.open(url, "_blank");
  }
  async function confirmarEliminarActa() {
    if (!puedeEditar || !actaBorrar) return;
    setErrActa(null);
    setProcesando(true);
    const { error } = await eliminarActa(createClient(), actaBorrar);
    setProcesando(false);
    if (error) { setErrActa("No se pudo eliminar el acta."); return; }
    setActaBorrar(null);
    router.refresh();
  }
  async function descargarTodasLasActas() {
    const conActa = tenidasAsc.filter(t => t.acta_path);
    if (conActa.length === 0) { setErrActa("Aún no hay actas para descargar."); return; }
    setErrActa(null);
    setZipCargando(true);
    try {
      const sbc = createClient();
      const archivos: ArchivoZip[] = [];
      const usados = new Set<string>();
      for (const t of conActa) {
        const url = await urlActa(sbc, t.acta_path!);
        if (!url) continue;
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const datos = new Uint8Array(await resp.arrayBuffer());
        const ext = t.acta_nombre?.match(/\.[^.]+$/)?.[0] ?? "";
        const base = `${isoDia(t.fecha)}_${(t.titulo || "acta").replace(/[^\w.\-]+/g, "_")}`;
        let nombre = base + ext, i = 2;
        while (usados.has(nombre)) nombre = `${base}_${i++}${ext}`;
        usados.add(nombre);
        archivos.push({ nombre, datos });
      }
      if (archivos.length === 0) { setErrActa("No se pudieron obtener las actas."); return; }
      const blob = crearZip(archivos);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `actas-${(logia?.nombre ?? "logia").replace(/[^\w.\-]+/g, "_")}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch { setErrActa("No se pudo generar el ZIP de actas."); }
    finally { setZipCargando(false); }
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

  // Campos de alta de tenida, reutilizados en el modal (desde el calendario o el botón "+ Nueva").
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

      {/* Pestañas */}
      <div className="flex gap-1 border-b border-slate-200 mb-6">
        {([["tenidas", "Tenidas"], ["asistencia", "Asistencia"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setVista(id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${vista === id ? "border-navy text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ---------------- TENIDAS: calendario + lista ---------------- */}
      {vista === "tenidas" && !tenida && (
      <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h3 className="font-semibold text-navy">Calendario</h3>
            {puedeEditar && <Button variant="gold" onClick={() => { setError(null); setNueva({ titulo: "", fecha: "", clase: "ordinaria", camara: "aprendiz" }); setModalNueva(true); }}>+ Nueva tenida</Button>}
          </div>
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
        <p className="text-xs text-slate-400 mt-3">Haz clic en un día {total === 0 ? "para crear la primera tenida" : "vacío para agregar una tenida"}; en un día con tenida, para abrir su detalle.</p>
      </Card>

      {/* Filtros + descarga de actas */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <Select label="Filtrar por mes" value={String(filtroMes)} onChange={e => setFiltroMes(e.target.value === "todos" ? "todos" : Number(e.target.value))}>
            <option value="todos">Todos los meses</option>
            {MESES_LARGOS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </Select>
          <Select label="Filtrar por cámara" value={filtroCamara} onChange={e => setFiltroCamara(e.target.value === "todas" ? "todas" : e.target.value as Camara)}>
            <option value="todas">Todas las cámaras</option>
            <option value="aprendiz">Primera Cámara</option>
            <option value="companero">Segunda Cámara</option>
            <option value="maestro">Tercera Cámara</option>
          </Select>
        </div>
        <Button variant="gold" onClick={descargarTodasLasActas} disabled={zipCargando || tenidas.filter(t => t.acta_path).length === 0}>
          {zipCargando ? "Generando…" : "Descargar todas las actas (ZIP)"}
        </Button>
      </div>
      {errActa && <p className="text-rose-600 text-sm" role="alert">{errActa}</p>}

      {/* Lista de tenidas agrupada por mes/año */}
      <Card className="p-0 overflow-hidden">
        {gruposTenidas.length === 0 ? <div className="p-6"><Empty>No hay tenidas con esos filtros.</Empty></div> : gruposTenidas.map(g => (
          <div key={g.clave}>
            <div className="px-4 py-2 bg-slate-50 border-y border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wide">{g.label}</div>
            {g.items.map(t => (
              <button key={t.id} onClick={() => setSel(t.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left border-b border-slate-50 last:border-0 hover:bg-slate-50">
                <div className="text-center shrink-0 w-9">
                  <div className="text-lg font-bold text-navy leading-none">{diaLocal(t.fecha).dia}</div>
                  <div className="text-[10px] text-slate-400 uppercase">{MESES[diaLocal(t.fecha).mes]}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-navy truncate">{t.titulo}</div>
                  <div className="text-xs text-slate-400">{CLASE_LABEL[t.clase]} · {CAMARA_ORDINAL_LABEL[t.camara]}</div>
                </div>
                {t.acta_path
                  ? <span className="shrink-0 text-xs text-emerald-700">✓ Acta</span>
                  : <span className="shrink-0 text-xs text-slate-300">Sin acta</span>}
                <span className="shrink-0 text-slate-300 text-lg leading-none">›</span>
              </button>
            ))}
          </div>
        ))}
      </Card>
      </div>
      )}

      {/* Alta rápida desde el calendario */}
      <Modal open={modalNueva} onClose={() => setModalNueva(false)} title="Agregar tenida">
        <div className="space-y-3">
          {camposAlta}
          <Input label="Fecha" type="date" value={nueva.fecha}
            onChange={e => setNueva(s => ({ ...s, fecha: e.target.value }))} />
          <Button className="w-full" onClick={crear} disabled={enviando}>{enviando ? "Agregando…" : "Agregar tenida"}</Button>
          {error && <p className="text-rose-600 text-sm" role="alert">{error}</p>}
        </div>
      </Modal>

      {/* Editar tenida seleccionada */}
      <Modal open={modalEditar} onClose={() => setModalEditar(false)} title="Editar tenida">
        <div className="space-y-3">
          <Select label="Clase" value={edita.clase}
            onChange={e => setEdita(s => ({ ...s, clase: e.target.value as ClaseTenida }))}>
            <option value="ordinaria">Ordinaria</option>
            <option value="extraordinaria">Extraordinaria</option>
          </Select>
          <Select label="Cámara" value={edita.camara}
            onChange={e => setEdita(s => ({ ...s, camara: e.target.value as Camara }))}>
            <option value="aprendiz">Primera Cámara</option>
            <option value="companero">Segunda Cámara</option>
            <option value="maestro">Tercera Cámara</option>
          </Select>
          <Input label="Título (opcional)" placeholder="Se genera del tipo si lo dejas vacío"
            value={edita.titulo} onChange={e => setEdita(s => ({ ...s, titulo: e.target.value }))} />
          <Input label="Fecha" type="date" value={edita.fecha}
            onChange={e => setEdita(s => ({ ...s, fecha: e.target.value }))} />
          <Button className="w-full" onClick={guardarEdicion} disabled={procesando}>{procesando ? "Guardando…" : "Guardar cambios"}</Button>
          {errAccion && <p className="text-rose-600 text-sm" role="alert">{errAccion}</p>}
        </div>
      </Modal>

      {/* Confirmar eliminación de la tenida seleccionada */}
      <Modal open={confirmarBorrar} onClose={() => setConfirmarBorrar(false)} title="Eliminar tenida">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            ¿Eliminar <span className="font-medium text-navy">{tenida?.titulo}</span> ({tenida ? fecha(tenida.fecha) : ""})?
            Se borrará también su registro de asistencia. Esta acción no se puede deshacer.
          </p>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setConfirmarBorrar(false)} disabled={procesando}>Cancelar</Button>
            <Button className="bg-rose-600 hover:bg-rose-700" onClick={borrar} disabled={procesando}>{procesando ? "Eliminando…" : "Eliminar"}</Button>
          </div>
          {errAccion && <p className="text-rose-600 text-sm" role="alert">{errAccion}</p>}
        </div>
      </Modal>

      {/* Confirmar eliminación del acta */}
      <Modal open={!!actaBorrar} onClose={() => setActaBorrar(null)} title="Eliminar acta">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            ¿Eliminar el acta de <span className="font-medium text-navy">{actaBorrar?.titulo}</span>?
            El archivo se borrará y no se puede deshacer.
          </p>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setActaBorrar(null)} disabled={procesando}>Cancelar</Button>
            <Button className="bg-rose-600 hover:bg-rose-700" onClick={confirmarEliminarActa} disabled={procesando}>{procesando ? "Eliminando…" : "Eliminar"}</Button>
          </div>
          {errActa && <p className="text-rose-600 text-sm" role="alert">{errActa}</p>}
        </div>
      </Modal>

      {/* ---------------- TENIDAS: detalle de una tenida ---------------- */}
      {vista === "tenidas" && tenida && (
        <div className="space-y-4">
          <button onClick={() => setSel(null)} className="text-sm text-royal hover:underline">‹ Volver a la lista de tenidas</button>
          <p className="text-xs text-slate-400">{puedeEditar ? "Los cambios de asistencia y el acta se guardan automáticamente." : "Vista de solo lectura: puedes consultar la asistencia y descargar el acta."}</p>
          <Card>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="font-semibold text-navy truncate">{tenida.titulo}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{fecha(tenida.fecha)} · {CLASE_LABEL[tenida.clase]} · {CAMARA_ORDINAL_LABEL[tenida.camara]}</p>
            </div>
            {puedeEditar && (
              <div className="flex gap-2 shrink-0">
                <Button variant="ghost" onClick={abrirEditar}>Editar</Button>
                <Button variant="ghost" className="text-rose-600" onClick={() => { setErrAccion(null); setConfirmarBorrar(true); }}>Eliminar</Button>
              </div>
            )}
          </div>
          {errAccion && <p className="text-rose-600 text-sm mb-3" role="alert">{errAccion}</p>}

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Asistencia de esta tenida */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-semibold text-navy">Asistencia</h4>
                <span className="text-xs text-slate-400">{miembros.filter(h => presente(tenida.id, h.id)).length} de {miembros.length}</span>
              </div>
              <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1">
                {miembros.map(h => {
                  const p = presente(tenida.id, h.id);
                  return (
                    <label key={h.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50">
                      <span className="text-sm text-slate-700">{nombreH(h)}</span>
                      <input type="checkbox" checked={p} disabled={!puedeEditar} onChange={e => marcar(h.id, e.target.checked)} className="w-5 h-5 accent-emerald-500 disabled:opacity-60" />
                    </label>
                  );
                })}
                {miembros.length === 0 && <Empty>No hay hermanos validados en la logia.</Empty>}
              </div>
            </div>

            {/* Acta de esta tenida (preview + acciones) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h4 className="text-sm font-semibold text-navy truncate">
                  Acta{tenida.acta_nombre ? <span className="font-normal text-slate-400"> · {tenida.acta_nombre}</span> : null}
                </h4>
                {tenida.acta_path && (
                  <div className="flex items-center gap-3 shrink-0">
                    <button onClick={() => descargarActaDe(tenida)} className="text-royal hover:underline text-xs">Descargar</button>
                    {puedeEditar && (
                      <label className={`text-xs cursor-pointer text-slate-500 hover:text-navy ${actaSubiendo === tenida.id ? "opacity-50 pointer-events-none" : ""}`}>
                        {actaSubiendo === tenida.id ? "Subiendo…" : "Reemplazar"}
                        <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={e => { subirActaDe(tenida, e.target.files?.[0] ?? null); e.target.value = ""; }} />
                      </label>
                    )}
                    {puedeEditar && <button onClick={() => { setErrActa(null); setActaBorrar(tenida); }} className="text-rose-600 hover:underline text-xs">Eliminar</button>}
                  </div>
                )}
              </div>
              {errActa && <p className="text-rose-600 text-sm mb-2" role="alert">{errActa}</p>}
              {tenida.acta_path ? (
                esPdf(tenida.acta_nombre)
                  ? (actaUrl
                      ? <iframe src={actaUrl} title="Acta" className="w-full h-[380px] rounded-lg border border-slate-200 bg-white" />
                      : <div className="h-[380px] rounded-lg border border-slate-200 grid place-items-center text-slate-400 text-sm">Cargando vista previa…</div>)
                  : (
                    <div className="h-[380px] rounded-lg border border-dashed border-slate-300 grid place-items-center text-center px-4">
                      <div>
                        <div className="text-4xl mb-2">📄</div>
                        <p className="text-sm text-slate-500">Vista previa no disponible para archivos Word.</p>
                        <button onClick={() => descargarActaDe(tenida)} className="text-royal text-sm underline mt-1">Descargar para verla</button>
                      </div>
                    </div>
                  )
              ) : (
                <div className="h-[380px] rounded-lg border border-dashed border-slate-300 grid place-items-center text-center px-4">
                  <div>
                    <div className="text-4xl mb-2">📎</div>
                    {puedeEditar ? (
                      <>
                        <p className="text-sm text-slate-500 mb-3">Esta tenida aún no tiene acta.</p>
                        <label className={`btn btn-primary text-sm cursor-pointer inline-flex ${actaSubiendo === tenida.id ? "opacity-50 pointer-events-none" : ""}`}>
                          {actaSubiendo === tenida.id ? "Subiendo…" : "Subir acta (PDF o Word)"}
                          <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={e => { subirActaDe(tenida, e.target.files?.[0] ?? null); e.target.value = ""; }} />
                        </label>
                      </>
                    ) : (
                      <p className="text-sm text-slate-400">Esta tenida aún no tiene acta.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          </Card>
        </div>
      )}

      {/* ---------------- ASISTENCIA (tabla general) ---------------- */}
      {vista === "asistencia" && (<>
      <Card className="p-0">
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
      </>)}
    </div>
  );
}
