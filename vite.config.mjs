import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Strict CSP for the packaged app only (the dev server needs inline scripts for hot reload).
const csp = {
  name: "bloom-csp",
  apply: "build",
  transformIndexHtml: (html) =>
    html.replace(
      "<head>",
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; media-src 'self'" />`
    ),
};

export default defineConfig({
  plugins: [react(), csp],
  base: "./",
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: { outDir: "out/renderer", emptyOutDir: true },
});
