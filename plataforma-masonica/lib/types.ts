// ====================================================================
// Tipos centrales de la Plataforma Masónica
// ====================================================================

export type Rol =
  | "master"          // creadores - control total
  | "gran_secretario" // administra secretarios y todas las logias
  | "secretario"      // administra su logia
  | "tesorero"        // gestiona cápitas de su logia
  | "hospitalario"    // administra la beneficencia (Saco de beneficencia) de su logia
  | "venerable_maestro" // oficial de SOLO LECTURA: ve todo de su logia y descarga reportes, no edita
  | "hermano";        // miembro

export type Grado = "aprendiz" | "companero" | "maestro" | null;
export type Camara = "aprendiz" | "companero" | "maestro";
export type EstadoUsuario = "pendiente" | "validado" | "bloqueado";
export type Semaforo = "verde" | "amarillo" | "rojo";
export type AlcanceEvento = "logia" | "global";

export interface Logia {
  id: string;
  nombre: string;
  numero: number;
  oriente: string;
  palabra_clave: string;      // en producción: hash
  estado: "activa" | "inactiva";
  logo_url?: string | null;   // URL pública del logo (bucket 'logos'); se embebe en los reportes
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  grado: Grado;
  logia_id: string;
  estado: EstadoUsuario;
  foto?: string;
  fecha_registro: string;
  fecha_inicio?: string;   // cuando comenzó en la Orden / a pagar cápitas
}

export interface Generales {
  usuario_id: string;
  fecha_nacimiento?: string;
  telefono?: string;
  direccion?: string;
  contacto_emergencia_nombre?: string;
  contacto_emergencia_tel?: string;
  tipo_sangre?: string;
  notas?: string;
}

export interface PerfilProfesional {
  usuario_id: string;
  profesion?: string;
  sector?: string;
  negocio?: string;
  descripcion?: string;
  palabras_clave?: string[];
  mostrar_en_directorio: boolean;
  nombre?: string;
  logia_id?: string;
}

// Respuestas del cuestionario de salud: por cada pregunta, un valor si/no (boolean o "si"/"no"),
// numérico (opciones) o de texto.
export type RespuestaSalud = string | number | boolean;
export type RespuestasSalud = Record<string, RespuestaSalud>;

export interface EvaluacionSalud {
  id: string;
  usuario_id: string;
  fecha: string;
  respuestas: RespuestasSalud;
  puntaje_metabolico: number;
  puntaje_oncologico: number;
  semaforo_metabolico: Semaforo;
  semaforo_oncologico: Semaforo;
  etiquetas: string[];
  condiciones: string[];   // padecimientos detectados/registrados
}

export interface Evento {
  id: string;
  titulo: string;
  descripcion: string;
  fecha_evento: string;
  alcance: AlcanceEvento;
  logia_id: string | null;
  autor_id: string;
  adjuntos: { nombre: string; tipo: string; ruta: string }[];
  imagen_url?: string | null;   // ruta de la foto del evento en el bucket 'eventos'
  created_at: string;
}

// Buzón de la logia: mensajería dirigida entre hermanos de LA MISMA logia, con hilos y adjuntos.
export interface BuzonMensaje {
  id: string;
  logia_id: string;
  hilo_id: string;                 // id del mensaje raíz del hilo
  autor_id: string;
  destinatarios: string[];         // hermanos de la misma logia
  asunto: string;
  cuerpo: string | null;
  adjuntos: { nombre: string; tipo: string; ruta: string }[];
  fecha: string;
  leido_por: string[];
}

export interface Correspondencia {
  id: string;
  de_logia_id: string;
  destinatarios_logia_ids: string[];
  asunto: string;
  cuerpo: string;
  adjuntos: { nombre: string; tipo: string; ruta: string }[];
  autor_id: string;
  fecha: string;
  leido_por: string[];
  hilo_id?: string;                // id de la correspondencia raíz del hilo
}

export interface MensajeProfesional {
  id: string;
  de_usuario_id: string;
  a_usuario_id: string;
  cuerpo: string;
  fecha: string;
  leido: boolean;
  de_nombre?: string;
  a_nombre?: string;
}

export interface Trabajo {
  id: string;
  usuario_id: string;
  logia_id: string;
  titulo: string;
  descripcion?: string;
  archivo_nombre: string;
  archivo_url?: string;
  autor_nombre?: string;
  camara: Camara;
  fecha: string;
}

export interface TrabajoComentario {
  id: string;
  trabajo_id: string;
  usuario_id: string;
  autor_nombre: string | null;
  cuerpo: string;
  fecha: string;
}

export interface TrabajoCalificacion {
  trabajo_id: string;
  usuario_id: string;
  estrellas: number;   // 1-5
  fecha?: string;
}

export interface ConfigCapita {
  logia_id: string;
  monto: number;
  periodicidad: "mensual";
}

export interface Pago {
  id: string;
  usuario_id: string;
  anio: number;
  mes: number;       // 1-12
  monto: number;
  pagado: boolean;
  registrado_por?: string;
  fecha_registro?: string;
}

// ---- Tesorería · libro de caja y cargos ----
// Movimiento del libro de caja de la logia (flujo de efectivo). El folio es opcional; cuando es
// null/"" la UI lo muestra como "---". El saldo de la logia = Σ ingresos − Σ egresos.
export type TipoMovimiento = "ingreso" | "egreso";

export interface Movimiento {
  id: string;
  logia_id: string;
  tipo: TipoMovimiento;
  fecha: string;        // date (YYYY-MM-DD)
  concepto: string;
  monto: number;
  folio: string | null;
  registrado_por?: string;
  created_at?: string;
}

// Cargo por hermano (Aumento de Salario, Exaltación, documentos, etc.). Nace "pendiente"; al pagarse
// pasa a "pagado" con fecha_pago y cuenta como ingreso en el estado de cuenta y el saldo.
export type CategoriaCargo = "capita" | "aumento_salario" | "exaltacion" | "documento" | "otro";
export type EstadoCargo = "pendiente" | "pagado";

export interface Cargo {
  id: string;
  logia_id: string;
  usuario_id: string;
  categoria: CategoriaCargo;
  concepto: string;
  monto: number;
  fecha: string;            // date del cargo
  folio: string | null;
  estado: EstadoCargo;
  fecha_pago: string | null;
  // Solo para categoria "capita": meses que cubre, como códigos anio*100+mes (p. ej. 202608).
  capita_meses?: number[] | null;
  registrado_por?: string;
  created_at?: string;
}

// Movimiento del fondo de beneficencia (Hospitalario). Los ingresos SIEMPRE van ligados a una tenida
// (el Saco de beneficencia de ese día); los egresos son pagos sin tenida.
export interface BeneficenciaMovimiento {
  id: string;
  logia_id: string;
  tipo: TipoMovimiento;
  fecha: string;
  concepto: string;
  monto: number;
  folio: string | null;
  tenida_id: string | null;
  registrado_por?: string;
  created_at?: string;
}

// Tipo de tenida: dos ejes independientes. `clase` = ordinaria/extraordinaria;
// `camara` = grado del trabajo, reutilizando el tipo `Camara` del dominio (aprendiz/companero/
// maestro = 1ª/2ª/3ª cámara). Ambos obligatorios y validados en el servidor (CHECK). La cámara es
// etiqueta informativa: no filtra la asistencia (todos los hermanos validados aparecen al pasar lista).
export type ClaseTenida = "ordinaria" | "extraordinaria";

export interface Tenida {
  id: string;
  logia_id: string;
  fecha: string;
  titulo: string;
  clase: ClaseTenida;
  camara: Camara;
  acta_path?: string | null;    // ruta del acta en el bucket 'actas' (null si no tiene acta)
  acta_nombre?: string | null;  // nombre original del archivo del acta
}

export interface Asistencia {
  id: string;
  tenida_id: string;
  usuario_id: string;
  presente: boolean;
}

export const GRADO_LABEL: Record<string, string> = {
  aprendiz: "Aprendiz",
  companero: "Compañero",
  maestro: "Maestro",
};
export const CAMARA_LABEL = GRADO_LABEL;
export const TRABAJO_LABEL: Record<Camara, string> = {
  aprendiz: "Trabajo",
  companero: "Burilado",
  maestro: "Trazado",
};
export const ROL_LABEL: Record<Rol, string> = {
  master: "Administrador Master",
  gran_secretario: "Gran Secretario",
  secretario: "Secretario",
  tesorero: "Tesorero",
  hospitalario: "Hospitalario",
  venerable_maestro: "Venerable Maestro",
  hermano: "Hermano",
};
export const MESES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento, string> = {
  ingreso: "Ingreso",
  egreso: "Egreso",
};
export const CATEGORIA_CARGO_LABEL: Record<CategoriaCargo, string> = {
  capita: "Cápita",
  aumento_salario: "Aumento de Salario",
  exaltacion: "Exaltación",
  documento: "Documento",
  otro: "Otro",
};
export const ESTADO_CARGO_LABEL: Record<EstadoCargo, string> = {
  pendiente: "Pendiente",
  pagado: "Pagado",
};

export const CLASE_LABEL: Record<ClaseTenida, string> = {
  ordinaria: "Ordinaria",
  extraordinaria: "Extraordinaria",
};
// Nombre ordinal de la cámara para las tenidas (distinto de CAMARA_LABEL/GRADO_LABEL, que dan
// el nombre del grado). La cámara de la tenida se almacena como el grado (aprendiz/companero/maestro).
export const CAMARA_ORDINAL_LABEL: Record<Camara, string> = {
  aprendiz: "Primera Cámara",
  companero: "Segunda Cámara",
  maestro: "Tercera Cámara",
};

export const CONDICION_LABEL: Record<string, string> = {
  diabetes: "Diabetes",
  hipertension: "Hipertensión",
  obesidad: "Obesidad",
  sobrepeso: "Sobrepeso",
  colesterol: "Colesterol/triglicéridos altos",
  cardiopatia: "Enfermedad del corazón",
  tiroides: "Problemas de tiroides",
  renal: "Enfermedad renal",
  respiratoria: "Asma / EPOC",
};
