import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cargarPerfil } from "@/lib/data/perfil";

// Callback de OAuth (Google). Intercambia el `code` por una sesion de Supabase y aplica el
// MISMO gate que el area privada: Google solo AUTENTICA, no otorga acceso. Si el usuario no
// tiene perfil (no pertenece a ninguna logia), se cierra la sesion y se le pide registrarse
// con la palabra clave de su logia. Asi el login con Google nunca salta el control por logia.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");

  // Base de redireccion correcta detras del proxy de Cloudflare (dominio publico real).
  const forwardedHost = request.headers.get("x-forwarded-host");
  const base =
    process.env.NODE_ENV !== "development" && forwardedHost
      ? `https://${forwardedHost}`
      : origin;

  // El proveedor devolvio error o no hay code (p.ej. el usuario cancelo).
  if (oauthError || !code) {
    return NextResponse.redirect(`${base}/login?error=oauth`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${base}/login?error=oauth`);
  }

  const { data: { user } } = await supabase.auth.getUser();
  const perfil = user ? await cargarPerfil(supabase, user.id) : null;

  // Sin perfil = no pertenece a ninguna logia. No se permite el acceso.
  if (!perfil) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${base}/login?error=no-registrado`);
  }
  if (perfil.estado === "bloqueado") {
    return NextResponse.redirect(`${base}/cuenta-bloqueada`);
  }

  return NextResponse.redirect(`${base}/dashboard`);
}
