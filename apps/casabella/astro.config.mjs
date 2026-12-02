import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://restaurantcasabella.com",
  // Fotos de R2: se optimizan al compilar (lib/images.ts).
  image: { remotePatterns: [{ protocol: 'https', hostname: '**.r2.dev' }] },
  vite: {
    plugins: [tailwindcss()],
    ssr: { noExternal: [/^@hosteleria\//] },
  },
});
