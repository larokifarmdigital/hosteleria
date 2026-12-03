import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://www.lapubilladeltaulat.es",
  // Imagen para redes de R2: se genera al compilar (@hosteleria/seo/socialImage).
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
