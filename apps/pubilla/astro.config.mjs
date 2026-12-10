import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import vercel from "@astrojs/vercel";

export default defineConfig({
  site: "https://www.lapubilladeltaulat.es",
  // Todo estático salvo `/preview/…` (borrador, renderizado en servidor).
  adapter: vercel(),
  // Imagen para redes de R2: se genera al compilar (@hosteleria/seo/socialImage).
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
