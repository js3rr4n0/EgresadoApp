import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // La caché en disco de Turbopack (activa por defecto desde Next 16.1) llegó a 31 GB en .next/dev/cache sin
    // limpiarse y dejaba el servidor de desarrollo sin responder. Cada arranque compila desde cero.
    turbopackFileSystemCacheForDev: false,
    serverActions: {
      bodySizeLimit: '15mb',
    },
  },
};

export default nextConfig;
