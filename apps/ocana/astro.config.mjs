import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://ocana.vercel.app",
  // Las fotos del backoffice (R2) se optimizan en la compilación y se sirven desde la web.
  image: { remotePatterns: [{ protocol: "https", hostname: "**.r2.dev" }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
