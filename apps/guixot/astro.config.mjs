import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://guixot.cat",
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
