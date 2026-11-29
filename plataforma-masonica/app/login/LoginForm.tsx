"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import AuthCard from "@/components/layout/AuthCard";
import { Button, Input } from "@/components/ui";

// Mensaje inicial segun el motivo de rechazo que devuelve /auth/callback (login con Google).
function mensajeError(code: string | null): string {
  if (code === "no-registrado")
    return "Tu correo de Google no está vinculado a ninguna logia. Regístrate primero con la palabra clave de tu logia.";
  if (code === "oauth")
    return "No se pudo iniciar sesión con Google. Intenta de nuevo.";
  return "";
}

export default function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Se inicializa con el posible error del callback de Google; luego el formulario lo sobrescribe.
  const [error, setError] = useState(() => mensajeError(searchParams.get("error")));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try { await login(email, password); router.push("/dashboard"); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  }

  // Inicia el flujo OAuth con Google. El intercambio de código y el gate de logia ocurren
  // en /auth/callback (servidor). Google solo autentica; no crea acceso por sí mismo.
  async function loginGoogle() {
    setError("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setError("No se pudo iniciar con Google. Intenta de nuevo.");
  }

  return (
    <AuthCard>
      <h2 className="text-2xl font-bold text-navy">Iniciar sesión</h2>
      <p className="text-slate-500 text-sm mt-1">Accede a la plataforma de tu logia.</p>
      <form onSubmit={submit} className="space-y-4 mt-6">
        <Input label="Correo" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="tucorreo@ejemplo.mx" />
        <Input label="Contraseña" type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" />
        {error && <p className="text-rose-600 text-sm">{error}</p>}
        <Button type="submit" className="w-full">Entrar</Button>
      </form>
      <button type="button" onClick={loginGoogle}
        className="btn btn-ghost w-full mt-3">
        <span className="text-base">🔵</span> Continuar con Google
      </button>
      <p className="text-sm text-slate-500 mt-6 text-center">
        ¿Aún no tienes cuenta? <Link href="/register" className="text-royal font-medium">Regístrate</Link>
      </p>
    </AuthCard>
  );
}
