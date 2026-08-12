// ZIP mínimo (método "store", sin compresión) para empaquetar archivos en el navegador SIN dependencias
// externas. Suficiente para actas en PDF/Word (ya vienen comprimidas). Devuelve un Blob descargable.

function crc32Tabla(): Uint32Array {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
}
const CRC_TABLA = crc32Tabla();

function crc32(bytes: Uint8Array): number {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLA[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export interface ArchivoZip { nombre: string; datos: Uint8Array }

export function crearZip(archivos: ArchivoZip[]): Blob {
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  const centrales: Uint8Array[] = [];
  let offset = 0;

  for (const a of archivos) {
    const nombreBytes = enc.encode(a.nombre);
    const crc = crc32(a.datos);
    const tam = a.datos.length;

    // Encabezado local (30 bytes) + nombre + datos
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);            // firma PK\03\04
    local.setUint16(4, 20, true);                    // versión necesaria
    local.setUint16(6, 0, true);                     // flags
    local.setUint16(8, 0, true);                     // método = 0 (store)
    local.setUint16(10, 0, true);                    // hora
    local.setUint16(12, 0, true);                    // fecha
    local.setUint32(14, crc, true);
    local.setUint32(18, tam, true);                  // tamaño comprimido
    local.setUint32(22, tam, true);                  // tamaño sin comprimir
    local.setUint16(26, nombreBytes.length, true);
    local.setUint16(28, 0, true);                    // extra len
    partes.push(new Uint8Array(local.buffer), nombreBytes, a.datos);

    // Encabezado central (46 bytes) + nombre
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);          // firma PK\01\02
    central.setUint16(4, 20, true);                  // versión creador
    central.setUint16(6, 20, true);                  // versión necesaria
    central.setUint16(8, 0, true);
    central.setUint16(10, 0, true);                  // método
    central.setUint16(12, 0, true);
    central.setUint16(14, 0, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, tam, true);
    central.setUint32(24, tam, true);
    central.setUint16(28, nombreBytes.length, true);
    central.setUint16(30, 0, true);                  // extra
    central.setUint16(32, 0, true);                  // comentario
    central.setUint16(34, 0, true);                  // disco
    central.setUint16(36, 0, true);                  // atrib. internos
    central.setUint32(38, 0, true);                  // atrib. externos
    central.setUint32(42, offset, true);             // offset del encabezado local
    centrales.push(new Uint8Array(central.buffer), nombreBytes);

    offset += 30 + nombreBytes.length + tam;
  }

  const centralSize = centrales.reduce((s, x) => s + x.length, 0);

  // Fin del directorio central (EOCD, 22 bytes)
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);                // firma PK\05\06
  fin.setUint16(4, 0, true);
  fin.setUint16(6, 0, true);
  fin.setUint16(8, archivos.length, true);
  fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, centralSize, true);
  fin.setUint32(16, offset, true);
  fin.setUint16(20, 0, true);

  return new Blob([...partes, ...centrales, new Uint8Array(fin.buffer)], { type: "application/zip" });
}
