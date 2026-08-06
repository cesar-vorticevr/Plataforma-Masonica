// Aprovisiona una logia y sus usuarios en el entorno local/prod (Supabase Admin API).
// Uso local:  node --env-file=.env.local scripts/crear-usuarios.mjs
//
// Idempotente: si la logia ya existe (por nombre+numero) la reutiliza; si un usuario ya
// existe (por email) actualiza su perfil sin recrearlo ni cambiar su contraseña.
//
// Las contraseñas se generan con crypto (18 bytes) y se entregan a Supabase Auth, que las
// almacena con hash bcrypt (NUNCA se pre-hashean ni se versionan). Se imprimen UNA vez.
//
// Variables de entorno requeridas:
//   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("✗ Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el entorno.");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Datos a aprovisionar. Ajusta emails/oriente/grados según lo real.
// ---------------------------------------------------------------------------
const LOGIA = { nombre: "VITRIOL", numero: 45, oriente: "Villahermosa" };

const USUARIOS = [
  { nombre: "César Adrián García Martínez", email: "cesar.garcia@vitriol45.mx",    rol: "secretario", grado: "maestro"  },
  { nombre: "Jorge Alberto Campos Sánchez", email: "jorge.campos@vitriol45.mx",    rol: "tesorero",   grado: "maestro"  },
  { nombre: "Salvador Toraya Jiménez",      email: "salvador.toraya@vitriol45.mx", rol: "hermano",    grado: "aprendiz" },
];

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function buscarUsuarioPorEmail(correo) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => (u.email || "").toLowerCase() === correo.toLowerCase()) || null;
}

async function asegurarLogia() {
  const { data: existente, error: eBuscar } = await admin
    .from("logias").select("id,nombre,numero,oriente,estado")
    .eq("nombre", LOGIA.nombre).eq("numero", LOGIA.numero).maybeSingle();
  if (eBuscar) throw eBuscar;
  if (existente) {
    console.log(`• Logia ${LOGIA.nombre} Nº ${LOGIA.numero} ya existía (${existente.id}).`);
    return existente.id;
  }
  const { data: creada, error: eCrear } = await admin
    .from("logias").insert({ nombre: LOGIA.nombre, numero: LOGIA.numero, oriente: LOGIA.oriente, estado: "activa" })
    .select("id").single();
  if (eCrear) throw eCrear;
  console.log(`✓ Logia ${LOGIA.nombre} Nº ${LOGIA.numero} creada (${creada.id}) · oriente ${LOGIA.oriente}.`);
  return creada.id;
}

async function asegurarUsuario(u, logiaId) {
  const email = u.email.toLowerCase();
  let userId, password = randomBytes(18).toString("base64url");

  const { data: creado, error: eCrear } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { nombre: u.nombre },
  });

  if (eCrear) {
    const existente = await buscarUsuarioPorEmail(email);
    if (!existente) throw new Error(`No se pudo crear ni encontrar ${email}: ${eCrear.message}`);
    userId = existente.id;
    password = null; // ya existía: no se toca su contraseña
    console.log(`• Usuario ${email} ya existía; se actualiza su perfil.`);
  } else {
    userId = creado.user.id;
  }

  // El trigger handle_new_user ya creó el perfil base; fijamos rol/grado/estado/logia/nombre.
  const { error: ePerfil } = await admin.from("perfiles")
    .update({ nombre: u.nombre, rol: u.rol, grado: u.grado, estado: "validado", logia_id: logiaId })
    .eq("id", userId);
  if (ePerfil) throw new Error(`No se pudo fijar el perfil de ${email}: ${ePerfil.message}`);

  return { ...u, email, password };
}

async function main() {
  const logiaId = await asegurarLogia();
  const resultados = [];
  for (const u of USUARIOS) resultados.push(await asegurarUsuario(u, logiaId));

  console.log("\n✓ Usuarios listos en la logia " + LOGIA.nombre + " Nº " + LOGIA.numero + ":\n");
  for (const r of resultados) {
    console.log(`  ${r.rol.toUpperCase().padEnd(11)} ${r.nombre}`);
    console.log(`    email:      ${r.email}`);
    console.log(`    contraseña: ${r.password ?? "(sin cambios; el usuario ya existía)"}`);
    console.log("");
  }
  console.log("Guarda estas contraseñas: no se vuelven a mostrar. Los usuarios pueden cambiarlas al iniciar sesión.");
}

main().catch((e) => { console.error("✗ Error:", e.message); process.exit(1); });
