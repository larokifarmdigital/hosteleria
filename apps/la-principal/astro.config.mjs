import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import vercel from "@astrojs/vercel";

export default defineConfig({
  site: "https://barlaprincipal.com",
  // Todo estático salvo `/preview/…` (borrador, renderizado en servidor).
  adapter: vercel(),
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
