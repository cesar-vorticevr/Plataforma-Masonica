"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Button, Input, Textarea, Badge, Empty, Modal } from "@/components/ui";
import { enviarBuzon, marcarLeido, urlDescarga, HermanoLogia } from "@/lib/data/buzon";
import { BuzonMensaje } from "@/lib/types";
import { fechaHora } from "@/lib/format";

const corto = (n: string) => n.split("(")[0].trim();

export default function BuzonClient({ mensajes, hermanos }: { mensajes: BuzonMensaje[]; hermanos: HermanoLogia[] }) {
  const { user } = useAuth();
  const router = useRouter();
  const [componer, setComponer] = useState(false);
  const [hiloActivo, setHiloActivo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  if (!user) return null;
  const yo = user.id;

  const nombreDe = (id: string) => corto(hermanos.find(h => h.id === id)?.nombre ?? "Hermano");
  const sb = () => createClient();

  // Agrupar por hilo.
  const hilos = new Map<string, BuzonMensaje[]>();
  for (const m of mensajes) { const k = m.hilo_id; if (!hilos.has(k)) hilos.set(k, []); hilos.get(k)!.push(m); }
  const listaHilos = [...hilos.entries()].map(([hilo, msgs]) => {
    const orden = [...msgs].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const raiz = orden[0], ultimo = orden[orden.length - 1];
    const participantes = Array.from(new Set(orden.flatMap(m => [m.autor_id, ...m.destinatarios])));
    const noLeidos = orden.filter(m => m.destinatarios.includes(yo) && !m.leido_por.includes(yo)).length;
    return { hilo, orden, raiz, ultimo, participantes, noLeidos };
  }).sort((a, b) => (a.ultimo.fecha > b.ultimo.fecha ? -1 : 1));

  const activo = hiloActivo ? listaHilos.find(h => h.hilo === hiloActivo) : null;

  async function abrirHilo(hilo: string) {
    setHiloActivo(hilo); setReply(""); setReplyFiles([]);
    const h = listaHilos.find(x => x.hilo === hilo);
    const pendientes = (h?.orden ?? []).filter(m => m.destinatarios.includes(yo) && !m.leido_por.includes(yo));
    if (pendientes.length) {
      await Promise.all(pendientes.map(m => marcarLeido(sb(), m.id)));
      window.dispatchEvent(new Event("notif")); // recalcula el badge del menú
      router.refresh();
    }
  }
  async function descargar(ruta: string) {
    const url = await urlDescarga(sb(), ruta);
    if (url) window.open(url, "_blank", "noopener");
  }
  async function responder() {
    if (!activo || !reply.trim()) return;
    setEnviando(true);
    const destinatarios = activo.participantes.filter(id => id !== yo);
    const { error } = await enviarBuzon(sb(), { hilo: activo.hilo, destinatarios, asunto: activo.raiz.asunto, cuerpo: reply.trim() }, replyFiles);
    setEnviando(false);
    if (!error) { setReply(""); setReplyFiles([]); router.refresh(); }
  }

  return (
    <div>
      <PageTitle title="Buzón" subtitle="Mensajes y documentos entre hermanos de tu logia."
        action={!activo && <Button onClick={() => setComponer(true)}>Nuevo mensaje</Button>} />

      {activo ? (
        <div>
          <button onClick={() => setHiloActivo(null)} className="text-sm text-royal hover:underline mb-3">← Volver al buzón</button>
          <Card className="mb-4">
            <h3 className="font-semibold text-navy">{activo.raiz.asunto}</h3>
            <p className="text-xs text-slate-400 mt-1">Con: {activo.participantes.filter(id => id !== yo).map(nombreDe).join(", ") || "—"}</p>
          </Card>
          <div className="space-y-3">
            {activo.orden.map(m => {
              const mio = m.autor_id === yo;
              return (
                <Card key={m.id} className={mio ? "border-l-4 border-royal" : ""}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-navy">{mio ? "Tú" : nombreDe(m.autor_id)}</span>
                    <span className="text-xs text-slate-400">{fechaHora(m.fecha)}</span>
                  </div>
                  {m.cuerpo && <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{m.cuerpo}</p>}
                  {m.adjuntos.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {m.adjuntos.map((a, i) => (
                        <button key={i} type="button" onClick={() => descargar(a.ruta)}
                          className="badge bg-slate-100 text-slate-700 hover:bg-slate-200">📎 {a.nombre}</button>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
          <Card className="mt-4">
            <label className="label">Responder</label>
            <Textarea value={reply} onChange={e => setReply(e.target.value)} placeholder="Escribe tu respuesta…" />
            <div className="flex items-center justify-between gap-3 mt-2">
              <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="input max-w-xs"
                onChange={e => setReplyFiles(Array.from(e.target.files ?? []))} />
              <Button onClick={responder} disabled={enviando || !reply.trim()}>{enviando ? "Enviando…" : "Responder"}</Button>
            </div>
          </Card>
        </div>
      ) : listaHilos.length === 0 ? (
        <Card><Empty>No tienes mensajes. Usa “Nuevo mensaje” para escribir a un hermano de tu logia.</Empty></Card>
      ) : (
        <div className="space-y-2">
          {listaHilos.map(h => (
            <button key={h.hilo} onClick={() => abrirHilo(h.hilo)}
              className="w-full text-left card p-4 hover:bg-slate-50 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-800 truncate">{h.raiz.asunto}</span>
                  {h.noLeidos > 0 && <Badge color="red">{h.noLeidos} nuevo(s)</Badge>}
                </div>
                <div className="text-xs text-slate-400 mt-0.5 truncate">
                  {h.participantes.filter(id => id !== yo).map(nombreDe).join(", ")} · {h.ultimo.autor_id === yo ? "Tú: " : ""}{h.ultimo.cuerpo?.slice(0, 60) ?? (h.ultimo.adjuntos.length ? "📎 Adjunto" : "")}
                </div>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap">{fechaHora(h.ultimo.fecha)}</span>
            </button>
          ))}
        </div>
      )}

      {componer && <Componer hermanos={hermanos.filter(h => h.id !== yo)}
        onClose={() => setComponer(false)}
        onSaved={() => { setComponer(false); router.refresh(); }} />}
    </div>
  );
}

function Componer({ hermanos, onClose, onSaved }:
  { hermanos: HermanoLogia[]; onClose: () => void; onSaved: () => void }) {
  const [destinos, setDestinos] = useState<string[]>([]);
  const [asunto, setAsunto] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const toggle = (id: string) => setDestinos(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);

  async function enviar() {
    if (!asunto.trim() || destinos.length === 0) { setError("Indica un asunto y al menos un destinatario."); return; }
    setEnviando(true); setError("");
    const { error } = await enviarBuzon(createClient(), { hilo: null, destinatarios: destinos, asunto: asunto.trim(), cuerpo: cuerpo.trim() }, files);
    setEnviando(false);
    if (error) { setError("No se pudo enviar el mensaje."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="Nuevo mensaje">
      <div className="space-y-3">
        <div>
          <label className="label">Para (hermanos de tu logia)</label>
          {hermanos.length === 0 ? <p className="text-xs text-slate-400">No hay otros hermanos validados en tu logia.</p> : (
            <div className="flex flex-wrap gap-2">
              {hermanos.map(h => (
                <button key={h.id} type="button" onClick={() => toggle(h.id)}
                  className={`btn text-xs ${destinos.includes(h.id) ? "btn-primary" : "btn-ghost"}`}>{corto(h.nombre)}</button>
              ))}
            </div>
          )}
        </div>
        <Input label="Asunto" value={asunto} onChange={e => setAsunto(e.target.value)} />
        <Textarea label="Mensaje" value={cuerpo} onChange={e => setCuerpo(e.target.value)} />
        <div>
          <label className="label">Adjuntos (PDF, Word, PNG, JPG)</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="input"
            onChange={e => setFiles(Array.from(e.target.files ?? []))} />
          <p className="text-xs text-slate-400 mt-1">Se almacenan de forma privada; la descarga usa un enlace temporal.</p>
        </div>
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={enviar} disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</Button>
        </div>
      </div>
    </Modal>
  );
}
