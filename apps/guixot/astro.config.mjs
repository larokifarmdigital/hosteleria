import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Dominio productivo — URL temporal de Vercel hasta comprar `guixot.cat`.
  // Cuando se configure el dominio custom, actualizar aquí y re-desplegar.
  site: "https://guixot.vercel.app",
  // Imagen para redes de R2: se genera al compilar (@hosteleria/seo/socialImage).
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
