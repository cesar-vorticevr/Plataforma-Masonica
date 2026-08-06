// Encabezado y armazón compartido de los reportes imprimibles (PDF vía ventana de impresión).
// Todo reporte lleva arriba la divisa "A∴L∴G∴D∴G∴A∴D∴U∴" y, a la izquierda, el logo de la logia.
import { fecha } from "./format";

export interface LogiaReporte {
  nombre: string; numero: number; oriente: string; logo_url?: string | null;
}

// Divisa masónica (A la Gloria del Gran Arquitecto del Universo), con el signo de abreviación ∴.
export const DIVISA = "A∴L∴G∴D∴G∴A∴D∴U∴";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Construye el documento HTML completo del reporte. `cuerpo` es HTML ya formado (tablas, etc.).
export function documentoReporte(opts: {
  logia: LogiaReporte | null;
  subtitulo: string;
  derecha?: string;   // texto destacado a la derecha (p. ej. "Saldo: $1,000")
  cuerpo: string;
  pie?: string;
  hoyISO: string;     // fecha de generación (se pasa desde el cliente para evitar Date en libs)
}): string {
  const { logia, subtitulo, derecha, cuerpo, pie, hoyISO } = opts;
  const titulo = logia ? `${esc(logia.nombre)} Nº ${logia.numero}` : "Logia";
  const logo = logia?.logo_url
    ? `<img class="logo" src="${esc(logia.logo_url)}" alt="Logo" />`
    : `<div class="logo ph">△</div>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${titulo} · ${esc(subtitulo)}</title>
    <style>
      *{font-family:Georgia,'Times New Roman',serif;color:#1e293b}
      body{margin:32px}
      .divisa{text-align:center;letter-spacing:.18em;font-size:12px;color:#334155;margin-bottom:10px}
      .head{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1e293b;padding-bottom:10px;margin-bottom:16px;gap:16px}
      .ident{display:flex;align-items:center;gap:14px}
      .logo{width:56px;height:56px;object-fit:contain}
      .logo.ph{border:1px solid #cbd5e1;border-radius:8px;display:grid;place-items:center;color:#94a3b8;font-size:24px}
      h1{font-size:18px;margin:0 0 2px} .sub{color:#64748b;font-size:12px;margin:0}
      .big{font-size:16px;font-weight:bold;text-align:right;white-space:nowrap}
      table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px}
      th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e2e8f0}
      th{color:#64748b;font-weight:normal;text-transform:uppercase;font-size:10px;letter-spacing:.04em}
      .num{text-align:right;white-space:nowrap} tfoot td{font-weight:bold;border-top:2px solid #1e293b;border-bottom:none}
      h2{font-size:13px;margin:18px 0 6px;color:#334155} .foot{color:#64748b;font-size:12px;margin-top:24px}
      @media print{body{margin:12mm}}
    </style></head><body>
    <div class="divisa">${DIVISA}</div>
    <div class="head">
      <div class="ident">${logo}<div><h1>${titulo}</h1><p class="sub">Oriente de ${esc(logia?.oriente ?? "—")} · ${esc(subtitulo)}</p></div></div>
      ${derecha ? `<div class="big">${derecha}</div>` : ""}
    </div>
    ${cuerpo}
    <p class="foot">${pie ?? `Generado el ${fecha(hoyISO)} · Plataforma Masónica`}</p>
    </body></html>`;
}
