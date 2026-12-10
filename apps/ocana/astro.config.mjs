import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import vercel from "@astrojs/vercel";

export default defineConfig({
  site: "https://ocana.vercel.app",
  // Todo estático salvo `/preview/…` (borrador, renderizado en servidor).
  adapter: vercel(),
  // Las fotos del backoffice (R2) se optimizan en la compilación y se sirven desde la web.
  image: { remotePatterns: [{ protocol: "https", hostname: "**.r2.dev" }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
