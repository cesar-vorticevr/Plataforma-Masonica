"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { can, esGlobal, esAdminLogia } from "@/lib/roles";
import { Card, PageTitle, Button, Input, Textarea, Select, Badge, Empty, Modal } from "@/components/ui";
import { addEvento, editarEvento, eliminarEvento, marcarEventosVistos, urlDescargaEvento } from "@/lib/data/eventos";
import { Evento, Usuario } from "@/lib/types";
import { fecha } from "@/lib/format";

export default function EventosClient({ eventos }: { eventos: Evento[] }) {
  const { user } = useAuth();
  const router = useRouter();
  const [componer, setComponer] = useState(false);
  const [editar, setEditar] = useState<Evento | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [imgs, setImgs] = useState<Record<string, string>>({});

  // Al abrir Eventos, marca todo como visto y avisa a AppShell para que el badge baje a 0.
  useEffect(() => {
    marcarEventosVistos(createClient()).then(() => window.dispatchEvent(new Event("notif")));
  }, []);

  // Cargar URLs firmadas de las imágenes (se fija solo dentro del callback async).
  useEffect(() => {
    let on = true;
    const conImg = eventos.filter(e => e.imagen_url);
    if (conImg.length === 0) return;
    Promise.all(conImg.map(async e => [e.id, await urlDescargaEvento(createClient(), e.imagen_url!)] as const))
      .then(pairs => { if (on) setImgs(Object.fromEntries(pairs.filter(([, u]) => u) as [string, string][])); });
    return () => { on = false; };
  }, [eventos]);

  if (!user) return null;
  const puede = can.publicarEventos(user);
  const puedeGestionar = (e: Evento) =>
    esGlobal(user.rol) || (esAdminLogia(user.rol) && (e.autor_id === user.id || e.logia_id === user.logia_id));

  const hoy0 = new Date(); hoy0.setHours(0, 0, 0, 0);
  const esPasado = (e: Evento) => new Date(e.fecha_evento) < hoy0;
  const proximos = eventos.filter(e => !esPasado(e)).sort((a, b) => (a.fecha_evento < b.fecha_evento ? -1 : 1));
  const pasados = eventos.filter(esPasado).sort((a, b) => (a.fecha_evento > b.fecha_evento ? -1 : 1));

  const sel = selId ? eventos.find(e => e.id === selId) ?? null : null;

  async function abrirAdjunto(ruta: string) {
    const u = await urlDescargaEvento(createClient(), ruta);
    if (u) window.open(u, "_blank", "noopener");
  }
  async function borrar(e: Evento) {
    await eliminarEvento(createClient(), e.id);
    setSelId(null); router.refresh();
  }

  // ---------- DETALLE ----------
  if (sel) {
    const img = imgs[sel.id];
    return (
      <div>
        <button onClick={() => setSelId(null)} className="text-sm text-royal hover:underline mb-3">← Volver a eventos</button>
        <Card>
          {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de bucket privado */}
          {img && <img src={img} alt={sel.titulo} className="w-full max-h-[75vh] object-contain rounded-lg mb-4 bg-slate-50" />}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-navy">{sel.titulo}</h2>
                <Badge color={esPasado(sel) ? "slate" : "green"}>{esPasado(sel) ? "Ya pasó" : "Próximo"}</Badge>
                <Badge color={sel.alcance === "global" ? "gold" : "blue"}>{sel.alcance === "global" ? "Todas las logias" : "Mi logia"}</Badge>
              </div>
              <p className="text-sm text-slate-500 mt-1">📅 {fecha(sel.fecha_evento)}</p>
            </div>
            {puedeGestionar(sel) && (
              <div className="flex gap-2">
                <Button variant="ghost" className="text-xs" onClick={() => setEditar(sel)}>Editar</Button>
                <button onClick={() => borrar(sel)} className="text-xs text-rose-600 hover:underline">Eliminar</button>
              </div>
            )}
          </div>
          {sel.descripcion && <p className="text-sm text-slate-700 mt-3 whitespace-pre-wrap">{sel.descripcion}</p>}
          {sel.adjuntos?.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {sel.adjuntos.map((a, i) => (
                <button key={i} type="button" onClick={() => abrirAdjunto(a.ruta)}
                  className="badge bg-slate-100 text-slate-700 hover:bg-slate-200">📎 {a.nombre}</button>
              ))}
            </div>
          )}
        </Card>
        {editar && <FormEvento evento={editar} user={user} onClose={() => setEditar(null)} onSaved={() => { setEditar(null); router.refresh(); }} />}
      </div>
    );
  }

  // ---------- LISTA ----------
  const tarjeta = (e: Evento) => (
    <button key={e.id} onClick={() => setSelId(e.id)} className="text-left card p-0 overflow-hidden hover:shadow-md transition-shadow">
      {imgs[e.id]
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal de bucket privado
        ? <img src={imgs[e.id]} alt={e.titulo} className="w-full h-36 object-cover" />
        : <div className="w-full h-36 bg-navy/5 grid place-items-center text-4xl">📅</div>}
      <div className="p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-semibold text-navy">{e.titulo}</h3>
          <Badge color={esPasado(e) ? "slate" : "green"}>{esPasado(e) ? "Ya pasó" : "Próximo"}</Badge>
          <Badge color={e.alcance === "global" ? "gold" : "blue"}>{e.alcance === "global" ? "Todas" : "Mi logia"}</Badge>
        </div>
        <p className="text-xs text-slate-500 mt-1">📅 {fecha(e.fecha_evento)}</p>
        {e.descripcion && <p className="text-sm text-slate-600 mt-1 line-clamp-2">{e.descripcion}</p>}
      </div>
    </button>
  );

  return (
    <div>
      <PageTitle title="Eventos y anuncios" subtitle="Próximos eventos de tu logia y de toda la Gran Logia."
        action={puede ? <Button onClick={() => setComponer(true)}>Publicar evento</Button> : undefined} />

      {eventos.length === 0 ? <Card><Empty>No hay eventos publicados.</Empty></Card> : (
        <div className="space-y-6">
          <section>
            <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Próximos eventos</h2>
            {proximos.length === 0 ? <Card><Empty>No hay eventos próximos.</Empty></Card> : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{proximos.map(tarjeta)}</div>
            )}
          </section>
          {pasados.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Eventos pasados</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 opacity-80">{pasados.map(tarjeta)}</div>
            </section>
          )}
        </div>
      )}
      {componer && <FormEvento user={user} onClose={() => setComponer(false)} onSaved={() => { setComponer(false); router.refresh(); }} />}
    </div>
  );
}

// Formulario de alta/edición de evento.
function FormEvento({ evento, user, onClose, onSaved }:
  { evento?: Evento; user: Usuario; onClose: () => void; onSaved: () => void }) {
  const editando = !!evento;
  const [f, setF] = useState({
    titulo: evento?.titulo ?? "",
    descripcion: evento?.descripcion ?? "",
    fecha_evento: evento ? evento.fecha_evento.slice(0, 10) : "",
    alcance: (evento?.alcance ?? "logia") as "logia" | "global",
  });
  const [imagen, setImagen] = useState<File | null>(null);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const set = (k: string, v: string) => setF(s => ({ ...s, [k]: v }));

  async function guardar() {
    if (!f.titulo.trim() || !f.fecha_evento) { setError("Indica un título y la fecha del evento."); return; }
    setGuardando(true); setError("");
    const logia_id = f.alcance === "global" ? null : user.logia_id;
    const fechaISO = new Date(f.fecha_evento + "T12:00:00").toISOString();
    const sb = createClient();
    const res = editando
      ? await editarEvento(sb, evento!.id, { titulo: f.titulo.trim(), descripcion: f.descripcion, fecha_evento: fechaISO, alcance: f.alcance, logia_id }, imagen)
      : await addEvento(sb, { titulo: f.titulo.trim(), descripcion: f.descripcion, fecha_evento: fechaISO, alcance: f.alcance, logia_id, autor_id: user.id }, archivos, imagen);
    setGuardando(false);
    if (res.error) { setError("No se pudo guardar el evento."); return; }
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={editando ? "Editar evento" : "Publicar evento"}>
      <div className="space-y-3">
        <Input label="Título" value={f.titulo} onChange={e => set("titulo", e.target.value)} />
        <Textarea label="Descripción" value={f.descripcion} onChange={e => set("descripcion", e.target.value)} />
        <Input label="Fecha del evento" type="date" value={f.fecha_evento} onChange={e => set("fecha_evento", e.target.value)} />
        <Select label="Alcance" value={f.alcance} onChange={e => set("alcance", e.target.value)}>
          <option value="logia">Solo mi logia</option>
          <option value="global">Todas las logias</option>
        </Select>
        <div>
          <label className="label">Foto del evento (opcional)</label>
          <input type="file" accept=".png,.jpg,.jpeg,.webp" className="input"
            onChange={e => setImagen(e.target.files?.[0] ?? null)} />
          {editando && evento?.imagen_url && <p className="text-xs text-slate-400 mt-1">Ya tiene foto; sube una nueva para reemplazarla.</p>}
        </div>
        {!editando && (
          <div>
            <label className="label">Adjuntos (PDF, Word, PNG, JPG)</label>
            <input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="input"
              onChange={e => setArchivos(Array.from(e.target.files ?? []))} />
          </div>
        )}
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar" : "Publicar"}</Button>
        </div>
      </div>
    </Modal>
  );
}
