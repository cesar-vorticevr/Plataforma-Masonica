"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { nivelCamara } from "@/lib/roles";
import { Card, PageTitle, Button, Input, Textarea, Select, Badge, Empty, Modal } from "@/components/ui";
import {
  subir, urlDescarga, editarTrabajo, eliminarTrabajo, agregarComentario, eliminarComentario, calificar,
} from "@/lib/data/trabajos";
import { Camara, CAMARA_LABEL, TRABAJO_LABEL, Trabajo, Usuario, TrabajoComentario, TrabajoCalificacion } from "@/lib/types";
import { fecha, fechaHora } from "@/lib/format";

const corto = (n: string) => n.split("(")[0].trim();
const esPdf = (nombre?: string | null) => /\.pdf$/i.test(nombre ?? "");

function Estrellas({ valor }: { valor: number }) {
  return (
    <span className="text-amber-400 tracking-tight" aria-label={`${valor} de 5`}>
      {[1, 2, 3, 4, 5].map(i => <span key={i} className={i <= Math.round(valor) ? "" : "text-slate-300"}>★</span>)}
    </span>
  );
}

export default function TrabajosClient({ trabajos, comentarios, calificaciones }:
  { trabajos: Trabajo[]; comentarios: TrabajoComentario[]; calificaciones: TrabajoCalificacion[] }) {
  const { user } = useAuth();
  if (!user || !user.grado) return null;
  return <Inner user={user} trabajos={trabajos} comentarios={comentarios} calificaciones={calificaciones} />;
}

function Inner({ user, trabajos, comentarios, calificaciones }:
  { user: Usuario; trabajos: Trabajo[]; comentarios: TrabajoComentario[]; calificaciones: TrabajoCalificacion[] }) {
  const router = useRouter();
  const [openSubir, setOpenSubir] = useState(false);
  const [editar, setEditar] = useState<Trabajo | null>(null);
  const [filtro, setFiltro] = useState<string>("todos");
  const [selId, setSelId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);

  const camarasDisponibles: Camara[] = (["aprendiz", "companero", "maestro"] as Camara[])
    .filter(c => nivelCamara(c) <= nivelCamara(user.grado as Camara));
  const visibles = trabajos.filter(t => filtro === "todos" || t.camara === filtro);
  const sel = selId ? trabajos.find(t => t.id === selId) ?? null : null;

  // Resumen de calificaciones de un trabajo.
  const califDe = (id: string) => {
    const cals = calificaciones.filter(c => c.trabajo_id === id);
    const n = cals.length;
    const prom = n ? cals.reduce((s, c) => s + c.estrellas, 0) / n : 0;
    const mia = cals.find(c => c.usuario_id === user.id)?.estrellas ?? 0;
    return { n, prom, mia };
  };
  const comentariosDe = (id: string) => comentarios.filter(c => c.trabajo_id === id);

  const sb = () => createClient();

  // Cargar URL firmada para previsualizar al abrir un trabajo (se fija solo dentro del callback async).
  useEffect(() => {
    let on = true;
    const t = sel;
    if (t?.archivo_url) urlDescarga(sb(), t.archivo_url).then(u => { if (on && u) setPreview({ id: t.id, url: u }); });
    return () => { on = false; };
  }, [selId]); // eslint-disable-line react-hooks/exhaustive-deps
  const previewUrl = sel && preview?.id === sel.id ? preview.url : null;

  async function descargar(ruta?: string) {
    if (!ruta) return;
    const url = await urlDescarga(sb(), ruta);
    if (url) window.open(url, "_blank", "noopener");
  }
  async function enviarComentario() {
    if (!sel || !comentario.trim()) return;
    setEnviando(true);
    const { error } = await agregarComentario(sb(), sel.id, user.id, corto(user.nombre), comentario.trim());
    setEnviando(false);
    if (!error) { setComentario(""); router.refresh(); }
  }
  async function borrarComentario(id: string) { await eliminarComentario(sb(), id); router.refresh(); }
  async function poner(estrellas: number) { if (sel) { await calificar(sb(), sel.id, user.id, estrellas); router.refresh(); } }
  async function borrarTrabajo(t: Trabajo) {
    await eliminarTrabajo(sb(), t.id, t.archivo_url);
    setSelId(null); router.refresh();
  }

  // ---------- DETALLE ----------
  if (sel) {
    const r = califDe(sel.id);
    const coms = comentariosDe(sel.id);
    const autor = sel.usuario_id === user.id;
    return (
      <div>
        <button onClick={() => setSelId(null)} className="text-sm text-royal hover:underline mb-3">← Volver a trabajos</button>
        <Card className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy">{sel.titulo}</h2>
              <div className="text-xs text-slate-400 mt-1">{sel.autor_nombre ?? "—"} · {fecha(sel.fecha)}</div>
              {sel.descripcion && <p className="text-sm text-slate-600 mt-2">{sel.descripcion}</p>}
            </div>
            <Badge color={sel.camara === "aprendiz" ? "blue" : sel.camara === "companero" ? "gold" : "green"}>
              {TRABAJO_LABEL[sel.camara]} · {CAMARA_LABEL[sel.camara]}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-3 pt-3 border-t">
            <div className="flex items-center gap-2">
              <Estrellas valor={r.prom} />
              <span className="text-sm text-slate-600">{r.n ? `${r.prom.toFixed(1)} · ${r.n} calificación(es)` : "Sin calificaciones"}</span>
            </div>
            {autor && (
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" className="text-xs" onClick={() => setEditar(sel)}>Editar</Button>
                <button onClick={() => borrarTrabajo(sel)} className="text-xs text-rose-600 hover:underline">Eliminar</button>
              </div>
            )}
          </div>
        </Card>

        {/* Previsualización */}
        <Card className="mb-4">
          {esPdf(sel.archivo_nombre)
            ? (previewUrl
                ? <iframe src={previewUrl} title={sel.titulo} className="w-full h-[600px] rounded-lg border border-slate-200" />
                : <Empty>Cargando previsualización…</Empty>)
            : (
              <div className="text-center py-8">
                <p className="text-sm text-slate-500 mb-3">La previsualización dentro de la plataforma solo está disponible para PDF. Este archivo es Word.</p>
                <Button onClick={() => descargar(sel.archivo_url)}>📎 Descargar {sel.archivo_nombre ?? "archivo"}</Button>
              </div>
            )}
          <div className="mt-3 text-right">
            <Button variant="ghost" className="text-xs" onClick={() => descargar(sel.archivo_url)}>Descargar archivo</Button>
          </div>
        </Card>

        {/* Mi calificación */}
        <Card className="mb-4">
          <label className="label">Tu calificación</label>
          <div className="flex items-center gap-1 text-2xl">
            {[1, 2, 3, 4, 5].map(i => (
              <button key={i} onClick={() => poner(i)} title={`${i} estrella(s)`}
                className={`${i <= r.mia ? "text-amber-400" : "text-slate-300 hover:text-amber-300"}`}>★</button>
            ))}
            {r.mia > 0 && <span className="text-xs text-slate-400 ml-2">Calificaste con {r.mia}. Puedes cambiarla.</span>}
          </div>
        </Card>

        {/* Comentarios */}
        <Card>
          <h3 className="font-semibold text-navy mb-3">Comentarios ({coms.length})</h3>
          <div className="space-y-3 mb-4">
            {coms.length === 0 && <Empty>Sé el primero en comentar.</Empty>}
            {coms.map(c => (
              <div key={c.id} className="border-b last:border-0 pb-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700">{c.autor_nombre ?? "Hermano"}</span>
                  <span className="text-xs text-slate-400">{fechaHora(c.fecha)}</span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5 whitespace-pre-wrap">{c.cuerpo}</p>
                {c.usuario_id === user.id && (
                  <button onClick={() => borrarComentario(c.id)} className="text-xs text-slate-400 hover:text-rose-600 mt-1">Eliminar</button>
                )}
              </div>
            ))}
          </div>
          <Textarea value={comentario} onChange={e => setComentario(e.target.value)} placeholder="Escribe un comentario…" />
          <div className="text-right mt-2">
            <Button onClick={enviarComentario} disabled={enviando || !comentario.trim()}>{enviando ? "Enviando…" : "Comentar"}</Button>
          </div>
        </Card>

        {editar && <EditarTrabajo trabajo={editar} camaras={camarasDisponibles}
          onClose={() => setEditar(null)} onSaved={() => { setEditar(null); router.refresh(); }} />}
      </div>
    );
  }

  // ---------- LISTA ----------
  return (
    <div>
      <PageTitle title="Trabajos, Burilados y Trazados"
        subtitle="Solo ves trabajos de tu cámara y de las inferiores. Ábrelos para leerlos, comentarlos y calificarlos."
        action={<Button onClick={() => setOpenSubir(true)}>Subir trabajo</Button>} />

      <div className="flex gap-2 mb-4 flex-wrap">
        {["todos", ...camarasDisponibles].map(c => (
          <button key={c} onClick={() => setFiltro(c)}
            className={`btn text-xs ${filtro === c ? "btn-primary" : "btn-ghost"}`}>
            {c === "todos" ? "Todos" : TRABAJO_LABEL[c as Camara] + "s"}
          </button>
        ))}
      </div>

      {visibles.length === 0 ? <Card><Empty>No hay trabajos visibles para tu grado con este filtro.</Empty></Card> : (
        <div className="grid sm:grid-cols-2 gap-4">
          {visibles.map(t => {
            const color = t.camara === "aprendiz" ? "blue" : t.camara === "companero" ? "gold" : "green";
            const r = califDe(t.id);
            const nc = comentariosDe(t.id).length;
            return (
              <button key={t.id} onClick={() => setSelId(t.id)} className="text-left card p-5 hover:bg-slate-50">
                <div className="flex items-start justify-between">
                  <span className="text-2xl">📜</span>
                  <Badge color={color}>{TRABAJO_LABEL[t.camara]} · {CAMARA_LABEL[t.camara]}</Badge>
                </div>
                <h3 className="font-semibold text-navy mt-2">{t.titulo}</h3>
                {t.descripcion && <p className="text-sm text-slate-600 mt-1 line-clamp-2">{t.descripcion}</p>}
                <div className="text-xs text-slate-400 mt-2">{t.autor_nombre ?? "—"} · {fecha(t.fecha)}</div>
                <div className="flex items-center gap-2 mt-2 text-sm">
                  <Estrellas valor={r.prom} />
                  <span className="text-xs text-slate-500">{r.n ? `${r.prom.toFixed(1)} (${r.n})` : "Sin calificar"} · 💬 {nc}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {openSubir && <Subir user={user} camaras={camarasDisponibles}
        onClose={() => setOpenSubir(false)} onSaved={() => { setOpenSubir(false); router.refresh(); }} />}
    </div>
  );
}

function Subir({ user, camaras, onClose, onSaved }:
  { user: Usuario; camaras: Camara[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ titulo: "", descripcion: "", camara: camaras[camaras.length - 1] });
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [subiendo, setSubiendo] = useState(false);

  async function guardar() {
    if (!f.titulo || !archivo) { setError("Indica un título y selecciona un archivo."); return; }
    setSubiendo(true); setError("");
    const autor = corto(user.nombre);
    const { error } = await subir(createClient(), user.id, user.logia_id, f.titulo, f.descripcion, f.camara, archivo, autor);
    setSubiendo(false);
    if (error) { setError("No se pudo subir el trabajo."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="Subir trabajo">
      <div className="space-y-3">
        <Input label="Título" value={f.titulo} onChange={e => setF(s => ({ ...s, titulo: e.target.value }))} />
        <Textarea label="Descripción (opcional)" value={f.descripcion} onChange={e => setF(s => ({ ...s, descripcion: e.target.value }))} />
        <Select label="Cámara del trabajo" value={f.camara} onChange={e => setF(s => ({ ...s, camara: e.target.value as Camara }))}>
          {camaras.map(c => <option key={c} value={c}>{TRABAJO_LABEL[c]} ({CAMARA_LABEL[c]})</option>)}
        </Select>
        <div>
          <label className="label">Archivo (PDF / Word)</label>
          <input type="file" accept=".pdf,.doc,.docx" className="input"
            onChange={e => setArchivo(e.target.files?.[0] ?? null)} />
          <p className="text-xs text-slate-400 mt-1">Los PDF se pueden previsualizar dentro de la plataforma; Word se descarga.</p>
        </div>
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={subiendo}>{subiendo ? "Subiendo…" : "Subir"}</Button>
        </div>
      </div>
    </Modal>
  );
}

function EditarTrabajo({ trabajo, camaras, onClose, onSaved }:
  { trabajo: Trabajo; camaras: Camara[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ titulo: trabajo.titulo, descripcion: trabajo.descripcion ?? "", camara: trabajo.camara });
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    if (!f.titulo.trim()) { setError("Indica un título."); return; }
    setGuardando(true); setError("");
    const { error } = await editarTrabajo(createClient(), trabajo.id, { titulo: f.titulo.trim(), descripcion: f.descripcion, camara: f.camara });
    setGuardando(false);
    if (error) { setError("No se pudo guardar el cambio."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="Editar trabajo">
      <div className="space-y-3">
        <Input label="Título" value={f.titulo} onChange={e => setF(s => ({ ...s, titulo: e.target.value }))} />
        <Textarea label="Descripción (opcional)" value={f.descripcion} onChange={e => setF(s => ({ ...s, descripcion: e.target.value }))} />
        <Select label="Cámara del trabajo" value={f.camara} onChange={e => setF(s => ({ ...s, camara: e.target.value as Camara }))}>
          {camaras.map(c => <option key={c} value={c}>{TRABAJO_LABEL[c]} ({CAMARA_LABEL[c]})</option>)}
        </Select>
        <p className="text-xs text-slate-400">El archivo no se cambia aquí; para reemplazarlo, elimina el trabajo y súbelo de nuevo.</p>
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
        </div>
      </div>
    </Modal>
  );
}
