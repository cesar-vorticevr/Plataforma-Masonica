// Lógica pura de cápitas (sin dependencia de datos): qué meses aplican y cumplimiento.
// El inicio es fecha_inicio; si no hay, fecha_registro.

export interface RangoCapitas { iniMes: number; finMes: number; count: number }

// Extrae año y mes (1-12) de una fecha ISO ('YYYY-MM-DD' o 'YYYY-MM-DDTHH:...') SIN desplazamiento por
// zona horaria. `new Date('2026-06-01')` se interpreta como UTC y, en husos negativos (p. ej. México
// UTC-6), retrocede al mes anterior; por eso se parsea el texto directamente.
export function anioMesDe(iso: string): { anio: number; mes: number } {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  if (m) return { anio: Number(m[1]), mes: Number(m[2]) };
  const d = new Date(iso);
  return { anio: d.getFullYear(), mes: d.getMonth() + 1 };
}

export function rangoCapitas(
  fechaInicio: string | null | undefined,
  fechaRegistro: string,
  anio: number,
  hoy: Date = new Date(),
): RangoCapitas {
  const finMes = anio === hoy.getFullYear() ? hoy.getMonth() + 1 : 12;
  const { anio: yIni, mes: mIni } = anioMesDe(fechaInicio ?? fechaRegistro);
  if (yIni > anio) return { iniMes: 0, finMes, count: 0 }; // aún no iniciaba
  const iniMes = yIni === anio ? mIni : 1;
  if (iniMes > finMes) return { iniMes, finMes, count: 0 };
  return { iniMes, finMes, count: finMes - iniMes + 1 };
}

export function mesAplica(r: RangoCapitas, mes: number): boolean {
  return r.count > 0 && mes >= r.iniMes && mes <= r.finMes;
}

export interface CumplimientoPago { mes: number; pagado: boolean }
export interface Cumplimiento extends RangoCapitas { pagados: number; pendientes: number; pct: number }

export function cumplimiento(r: RangoCapitas, pagos: CumplimientoPago[]): Cumplimiento {
  if (r.count === 0) return { ...r, pagados: 0, pendientes: 0, pct: 0 };
  const pagados = pagos.filter(p => p.pagado && p.mes >= r.iniMes && p.mes <= r.finMes).length;
  return { ...r, pagados, pendientes: r.count - pagados, pct: Math.round((pagados / r.count) * 100) };
}

// ---- Meses de cápita como código anio*100 + mes (p. ej. 202608 = Ago 2026) ----
// Modelo de cápitas por cargo: el pago cubre meses concretos; estos helpers dicen qué meses se
// esperan (desde el inicio del hermano hasta el mes actual) para ofrecerlos/adeudarlos.

export const MES_LABELS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

export function codigoMes(anio: number, mes: number): number { return anio * 100 + mes; }
export function anioDeCodigo(codigo: number): number { return Math.floor(codigo / 100); }
export function mesDeCodigo(codigo: number): number { return codigo % 100; }
export function etiquetaMes(codigo: number): string {
  return `${MES_LABELS[mesDeCodigo(codigo) - 1]} ${anioDeCodigo(codigo)}`;
}

// Meses exigibles de un hermano DENTRO DEL AÑO EN CURSO: desde su inicio (fecha_inicio o, si null,
// fecha_registro) hasta el mes actual inclusive. Solo cuenta el año de `hoy`: si el hermano inició un
// año anterior, se empieza en enero del año en curso; no se arrastran meses de años previos. Devuelve
// códigos ascendentes; vacío si el inicio es de un año futuro.
export function mesesEsperados(
  fechaInicio: string | null | undefined,
  fechaRegistro: string,
  hoy: Date = new Date(),
): number[] {
  const anio = hoy.getFullYear(), mFin = hoy.getMonth() + 1;
  const { anio: yIni, mes: mIni0 } = anioMesDe(fechaInicio ?? fechaRegistro);
  let mIni: number;
  if (yIni < anio) mIni = 1;                                 // inició en un año anterior → desde enero
  else if (yIni === anio) mIni = mIni0;
  else return [];                                            // inicio futuro → nada exigible aún
  const out: number[] = [];
  for (let m = mIni; m <= mFin; m++) out.push(codigoMes(anio, m));
  return out;
}
