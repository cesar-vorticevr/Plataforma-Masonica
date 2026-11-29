import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Config minima del adaptador OpenNext para Cloudflare Workers.
// Sin cache incremental en R2 por ahora (se puede anadir despues con
// r2IncrementalCache si se crea un bucket R2 para el cache de Next).
export default defineCloudflareConfig();
