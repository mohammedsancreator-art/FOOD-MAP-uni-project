import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Static SPA build (no Node server): output goes to dist/client and is served by Netlify's CDN.
// Data/API calls go to the Netlify Function in netlify/functions/api.mts.
export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: "/index.html", crawlLinks: false } },
    }),
    viteReact(),
    tailwindcss(),
  ],
});
