"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { Card, Button, Empty } from "@/components/ui";
import NetworkingTabs from "@/components/layout/NetworkingTabs";
import { listMensajes, enviar, marcarLeidos } from "@/lib/data/mensajes";
import { MensajeProfesional, Usuario } from "@/lib/types";
import { initials, fechaHora } from "@/lib/format";

// Isla de mensajería: recibe el buzón inicial del servidor y refresca local con el cliente de
// navegador en cada interacción (abrir conversación, enviar) para mantener la UX del chat.
export default function MensajesClient({ inicial }: { inicial: MensajeProfesional[] }) {
  const { user } = useAuth();
  if (!user) return null;
  return <MensajesInner user={user} inicial={inicial} />;
}

interface Contacto { id: string; nombre: string }

function MensajesInner({ user, inicial }: { user: Usuario; inicial: MensajeProfesional[] }) {
  const [msgs, setMsgs] = useState<MensajeProfesional[]>(inicial);
  const [activo, setActivo] = useState<string | null>(null);
  const [txt, setTxt] = useState("");

  async function refrescar() {
    const m = await listMensajes(createClient());
    setMsgs(m);
  }

  // El "otro" de cada mensaje y su nombre denormalizado.
  const otroDe = (m: MensajeProfesional): Contacto =>
    m.de_usuario_id === user.id
      ? { id: m.a_usuario_id, nombre: m.a_nombre ?? "Hermano" }
      : { id: m.de_usuario_id, nombre: m.de_nombre ?? "Hermano" };

  const contactos: Contacto[] = [];
  for (const m of msgs) {
    const o = otroDe(m);
    if (!contactos.some(c => c.id === o.id)) contactos.push(o);
  }
  // Mensajes sin leer que me envió cada contacto (para saber de quién es el pendiente).
  const noLeidosDe = (cid: string) => msgs.filter(m => m.de_usuario_id === cid && m.a_usuario_id === user.id && !m.leido).length;
  // Las conversaciones con mensajes sin leer se muestran primero.
  contactos.sort((a, b) => noLeidosDe(b.id) - noLeidosDe(a.id));
  const activoNombre = contactos.find(c => c.id === activo)?.nombre ?? "";
  const conv = activo ? msgs.filter(m => m.de_usuario_id === activo || m.a_usuario_id === activo) : [];

  async function abrir(cid: string) {
    setActivo(cid);
    await marcarLeidos(createClient(), cid);
    window.dispatchEvent(new Event("notif"));
    await refrescar();
  }
  async function enviarMsg() {
    if (!activo || !txt.trim()) return;
    const cuerpo = txt.trim();
    setTxt("");
    await enviar(createClient(), user.id, user.nombre, activo, activoNombre, cuerpo);
    await refrescar();
  }

  return (
    <div>
      <NetworkingTabs active="mensajes" />
      <div className="grid md:grid-cols-3 gap-4">
        <Card className="md:col-span-1 p-0 overflow-hidden">
          <div className="p-4 border-b font-semibold text-navy text-sm">Conversaciones</div>
          {contactos.length === 0 ? <Empty>Sin mensajes aún.</Empty> :
            contactos.map(c => {
              const nl = noLeidosDe(c.id);
              return (
                <button key={c.id} onClick={() => abrir(c.id)}
                  className={`w-full flex items-center gap-3 p-3 text-left hover:bg-slate-50 ${activo === c.id ? "bg-slate-100" : ""}`}>
                  <div className="w-9 h-9 rounded-full bg-navy text-white grid place-items-center text-xs font-semibold shrink-0">{initials(c.nombre)}</div>
                  <div className={`flex-1 min-w-0 text-sm truncate ${nl ? "font-semibold text-navy" : "font-medium text-slate-700"}`}>{c.nombre.split("(")[0].trim()}</div>
                  {nl > 0 && (
                    <span className="shrink-0 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px]" title={`${nl} sin leer`}>{nl}</span>
                  )}
                </button>
              );
            })}
        </Card>

        <Card className="md:col-span-2 flex flex-col p-0 min-h-[420px]">
          {!activo ? <div className="flex-1 grid place-items-center text-slate-400 text-sm">Selecciona una conversación</div> : (
            <>
              <div className="p-4 border-b font-semibold text-navy text-sm">{activoNombre.split("(")[0].trim()}</div>
              <div className="flex-1 p-4 space-y-3 overflow-y-auto">
                {conv.map(m => (
                  <div key={m.id} className={`flex ${m.de_usuario_id === user.id ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${m.de_usuario_id === user.id ? "bg-navy text-white" : "bg-slate-100 text-slate-700"}`}>
                      {m.cuerpo}
                      <div className={`text-[10px] mt-1 ${m.de_usuario_id === user.id ? "text-white/60" : "text-slate-400"}`}>{fechaHora(m.fecha)}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-3 border-t flex gap-2">
                <input className="input flex-1" value={txt} onChange={e => setTxt(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && enviarMsg()} placeholder="Escribe un mensaje…" />
                <Button onClick={enviarMsg}>Enviar</Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
