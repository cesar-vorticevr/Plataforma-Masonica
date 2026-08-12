"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, PageTitle, Button, Input, Textarea, Badge, Empty, Modal } from "@/components/ui";
import { enviar, responder, urlDescarga, marcarLeida } from "@/lib/data/correspondencia";
import { Correspondencia, Logia, Usuario } from "@/lib/types";
import { fechaHora } from "@/lib/format";

// Isla de correspondencia: comunicación oficial ENTRE logias, agrupada por hilo, con respuestas.
export default function CorrespondenciaClient({ items, logias }: { items: Correspondencia[]; logias: Logia[] }) {
  const { user } = useAuth();
  if (!user) return null;
  return <CorrespondenciaInner user={user} items={items} logias={logias} />;
}

function CorrespondenciaInner({ user, items, logias }: { user: Usuario; items: Correspondencia[]; logias: Logia[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [responderA, setResponderA] = useState<Correspondencia | null>(null);

  const nombreLogia = (id: string) => logias.find(l => l.id === id)?.nombre ?? "—";
  const sb = () => createClient();

  // Agrupar por hilo (hilo_id, con respaldo al id para filas antiguas).
  const hilos = new Map<string, Correspondencia[]>();
  for (const c of items) { const k = c.hilo_id ?? c.id; if (!hilos.has(k)) hilos.set(k, []); hilos.get(k)!.push(c); }
  const listaHilos = [...hilos.values()].map(msgs => [...msgs].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)))
    .sort((a, b) => (a[a.length - 1].fecha > b[b.length - 1].fecha ? -1 : 1));

  async function descargar(ruta: string) {
    const url = await urlDescarga(sb(), ruta);
    if (url) window.open(url, "_blank", "noopener");
  }
  async function marcar(id: string) {
    await marcarLeida(sb(), id);
    window.dispatchEvent(new Event("notif")); // recalcula el badge del menú
    router.refresh();
  }

  return (
    <div>
      <PageTitle title="Correspondencia masónica" subtitle="Comunicación oficial fechada entre secretarías, con adjuntos e hilos de respuesta."
        action={<Button onClick={() => setOpen(true)}>Nueva correspondencia</Button>} />
      {listaHilos.length === 0 ? <Card><Empty>Sin correspondencia.</Empty></Card> : (
        <div className="space-y-4">
          {listaHilos.map(hilo => {
            const raiz = hilo[0];
            return (
              <Card key={raiz.hilo_id ?? raiz.id}>
                <h3 className="font-semibold text-navy">{raiz.asunto}</h3>
                <div className="mt-3 space-y-3">
                  {hilo.map(c => {
                    const enviado = c.de_logia_id === user.logia_id;
                    return (
                      <div key={c.id} className="border-t first:border-t-0 pt-3 first:pt-0">
                        <div className="flex items-center gap-2">
                          <Badge color={enviado ? "blue" : "green"}>{enviado ? "Enviada" : "Recibida"}</Badge>
                          <span className="text-xs text-slate-400">
                            De {nombreLogia(c.de_logia_id)} → {c.destinatarios_logia_ids.map(nombreLogia).join(", ")} · {fechaHora(c.fecha)}
                          </span>
                        </div>
                        {c.cuerpo && <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{c.cuerpo}</p>}
                        {c.adjuntos.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {c.adjuntos.map((a, i) => (
                              <button key={i} type="button" onClick={() => descargar(a.ruta)}
                                className="badge bg-slate-100 text-slate-700 hover:bg-slate-200">📎 {a.nombre}</button>
                            ))}
                          </div>
                        )}
                        {!enviado && !c.leido_por.includes(user.id) && (
                          <Button variant="ghost" className="text-xs mt-2" onClick={() => marcar(c.id)}>Marcar como leída</Button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 pt-3 border-t">
                  <Button variant="ghost" className="text-xs" onClick={() => setResponderA(raiz)}>Responder</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {open && <Redactar deLogia={user.logia_id} userId={user.id} logias={logias}
        onClose={() => setOpen(false)} onSaved={() => { setOpen(false); router.refresh(); }} />}
      {responderA && <Responder raiz={responderA} deLogia={user.logia_id} userId={user.id} nombreLogia={nombreLogia}
        onClose={() => setResponderA(null)} onSaved={() => { setResponderA(null); router.refresh(); }} />}
    </div>
  );
}

function Redactar({ deLogia, userId, logias, onClose, onSaved }:
  { deLogia: string; userId: string; logias: Logia[]; onClose: () => void; onSaved: () => void }) {
  const otras = logias.filter(l => l.id !== deLogia);
  const [f, setF] = useState({ asunto: "", cuerpo: "", destinos: [] as string[] });
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const toggle = (id: string) => setF(s => ({ ...s, destinos: s.destinos.includes(id) ? s.destinos.filter(x => x !== id) : [...s.destinos, id] }));

  async function enviarCorr() {
    if (!f.asunto || f.destinos.length === 0) { setError("Indica un asunto y al menos una logia destinataria."); return; }
    setEnviando(true); setError("");
    const { error } = await enviar(createClient(), deLogia, f.destinos, f.asunto, f.cuerpo, archivos, userId);
    setEnviando(false);
    if (error) { setError("No se pudo enviar la correspondencia."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title="Nueva correspondencia">
      <div className="space-y-3">
        <div>
          <label className="label">Logias destinatarias</label>
          <div className="flex flex-wrap gap-2">
            {otras.map(l => (
              <button key={l.id} type="button" onClick={() => toggle(l.id)}
                className={`btn text-xs ${f.destinos.includes(l.id) ? "btn-primary" : "btn-ghost"}`}>{l.nombre}</button>
            ))}
          </div>
        </div>
        <Input label="Asunto" value={f.asunto} onChange={e => setF(s => ({ ...s, asunto: e.target.value }))} />
        <Textarea label="Mensaje" value={f.cuerpo} onChange={e => setF(s => ({ ...s, cuerpo: e.target.value }))} />
        <div>
          <label className="label">Adjuntos (PDF, Word, PNG, JPG)</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="input"
            onChange={e => setArchivos(Array.from(e.target.files ?? []))} />
          <p className="text-xs text-slate-400 mt-1">Se almacenan de forma privada; la descarga usa un enlace temporal.</p>
        </div>
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={enviarCorr} disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</Button>
        </div>
      </div>
    </Modal>
  );
}

function Responder({ raiz, deLogia, userId, nombreLogia, onClose, onSaved }:
  { raiz: Correspondencia; deLogia: string; userId: string; nombreLogia: (id: string) => string; onClose: () => void; onSaved: () => void }) {
  const [cuerpo, setCuerpo] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  // La respuesta va a la logia que originó el hilo (y no a la propia).
  const destino = raiz.de_logia_id;

  async function enviarResp() {
    if (!cuerpo.trim()) { setError("Escribe una respuesta."); return; }
    if (destino === deLogia) { setError("No puedes responder a tu propia logia."); return; }
    setEnviando(true); setError("");
    const asunto = raiz.asunto.startsWith("Re:") ? raiz.asunto : `Re: ${raiz.asunto}`;
    const { error } = await responder(createClient(), raiz.hilo_id ?? raiz.id, deLogia, [destino], asunto, cuerpo.trim(), archivos, userId);
    setEnviando(false);
    if (error) { setError("No se pudo enviar la respuesta."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={`Responder a ${nombreLogia(destino)}`}>
      <div className="space-y-3">
        <p className="text-xs text-slate-400">Asunto: {raiz.asunto}</p>
        <Textarea label="Respuesta" value={cuerpo} onChange={e => setCuerpo(e.target.value)} />
        <div>
          <label className="label">Adjuntos (PDF, Word, PNG, JPG)</label>
          <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="input"
            onChange={e => setArchivos(Array.from(e.target.files ?? []))} />
        </div>
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={enviarResp} disabled={enviando}>{enviando ? "Enviando…" : "Responder"}</Button>
        </div>
      </div>
    </Modal>
  );
}
