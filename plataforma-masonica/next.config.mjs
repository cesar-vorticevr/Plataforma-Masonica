import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/** @type {import('next').NextConfig} */
const nextConfig = { reactStrictMode: true };

export default nextConfig;

// Expone los bindings de Cloudflare durante `next dev` (solo desarrollo local).
// No afecta el build de produccion ni el runtime en Workers.
initOpenNextCloudflareForDev();
