"use client";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { contarNoLeidos } from "@/lib/data/mensajes";

// Cabecera compartida del área "Networking": título + pestañas Directorio / Mensajes.
// El contador de mensajes no leídos se recalcula al montar y cuando algún cliente dispara el evento
// global "notif" (p. ej. al abrir una conversación en Mensajes), reutilizando el mismo mecanismo
// que ya usa AppShell para los badges del menú lateral.
export default function NetworkingTabs({ active, action }:
  { active: "directorio" | "mensajes"; action?: React.ReactNode }) {
  const { user } = useAuth();
  const [noLeidos, setNoLeidos] = useState(0);

  useEffect(() => {
    if (!user) return;
    let vivo = true;
    const cargar = () => contarNoLeidos(createClient(), user.id).then(n => { if (vivo) setNoLeidos(n); });
    cargar();
    const onNotif = () => cargar();
    window.addEventListener("notif", onNotif);
    return () => { vivo = false; window.removeEventListener("notif", onNotif); };
  }, [user]);

  function tab(href: string, key: "directorio" | "mensajes", label: string, badge?: number) {
    const activo = active === key;
    return (
      <Link href={href}
        className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
          activo ? "border-navy text-navy" : "border-transparent text-slate-500 hover:text-navy"}`}>
        {label}
        {badge ? (
          <span className="ml-2 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px]">
            {badge}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <div className="mb-6">
      <div className="flex items-start justify-between gap-4 mb-3">
        <h1 className="text-2xl font-bold text-navy">Networking</h1>
        {action}
      </div>
      <div className="flex gap-1 border-b border-slate-200">
        {tab("/directorio", "directorio", "Directorio")}
        {tab("/mensajes", "mensajes", "Mensajes", noLeidos)}
      </div>
    </div>
  );
}
