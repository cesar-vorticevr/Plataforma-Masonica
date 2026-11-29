import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Iniciar sesión · Plataforma Masónica" };

// Server Component (shell): la interactividad vive en la isla LoginForm.
// Suspense: LoginForm usa useSearchParams (lee ?error del callback de Google).
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
