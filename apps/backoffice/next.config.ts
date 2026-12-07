import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Permite compilar a otra carpeta (`NEXT_DIST_DIR=.next-verify`) para verificar el
  // build de producción sin pisar el `.next` de un `next dev` que esté abierto.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  reactStrictMode: true,
  transpilePackages: [],
  // Sin empaquetar: su logger carga `node:process` con un import dinámico que webpack no sabe seguir.
  serverExternalPackages: ['hono'],
  // Volver a una página visitada hace poco (o precargada) la enseña al momento, sin esqueleto.
  // Los datos vivos son los de TanStack Query: lo que trae la página guardada no pisa nada más nuevo.
  experimental: { staleTimes: { dynamic: 60, static: 300 } }
};

export default nextConfig;
