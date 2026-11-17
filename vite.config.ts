/// <reference types="vitest/config" />
import { readFileSync } from "node:fs";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { legalDocs, legalPageHtml, type LegalConfig } from "./src/legal/content";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

const BOOK_TYPES = {
  "application/pdf": [".pdf"],
  "application/epub+zip": [".epub"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "text/plain": [".txt"],
  "text/markdown": [".md"],
  "text/html": [".html", ".htm"],
  "application/x-fictionbook+xml": [".fb2"],
  "application/vnd.comicbook+zip": [".cbz"],
  "application/x-mobipocket-ebook": [".mobi", ".azw", ".azw3", ".prc"],
};

/** Publica los textos legales como páginas sueltas (las que pide Google Play). */
function legalPages(cfg: LegalConfig): Plugin {
  return {
    name: "lectia-legal-pages",
    apply: "build",
    generateBundle() {
      for (const doc of Object.values(legalDocs(cfg))) {
        this.emitFile({ type: "asset", fileName: `${doc.id}.html`, source: legalPageHtml(doc, cfg) });
      }
    },
  };
}

// En producción se publica en GitHub Pages bajo /<repositorio>/ (p. ej. /Lectia/).
const repo = process.env.GITHUB_REPOSITORY ?? "888Dracz/Lectia";
const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "lectia";
export default defineConfig(({ command, isPreview, mode }) => {
  const base = command === "build" || isPreview ? `/${repoName}/` : "/";
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Datos de contacto de los textos legales (ver .env.example).
  const legal: LegalConfig = {
    developer: env.VITE_DEVELOPER_NAME?.trim() || "el equipo de Lectia",
    email: env.VITE_CONTACT_EMAIL?.trim() || "",
    contactUrl: env.VITE_CONTACT_URL?.trim() || `https://github.com/${repo}/issues`,
    siteUrl: (env.VITE_SITE_URL?.trim() || `https://${repo.split("/")[0].toLowerCase()}.github.io/${repo.split("/")[1]}/`).replace(/\/?$/, "/"),
  };
  return {
    base,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __LEGAL__: JSON.stringify(legal),
    },
    plugins: [
      react(),
      legalPages(legal),
      VitePWA({
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.ts",
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: ["favicon-v2.png", "apple-touch-icon-v2.png"],
        manifest: {
          id: base,
          name: "Lectia · Lector",
          short_name: "Lectia",
          description: "Lee PDF, EPUB, Word y más en tu celular. Biblioteca, lectura rápida, minijuegos y respaldo.",
          lang: "es",
          dir: "ltr",
          start_url: base,
          scope: base,
          display: "standalone",
          display_override: ["standalone", "minimal-ui"],
          orientation: "any",
          prefer_related_applications: false,
          // Compartir o abrir un archivo usa la ventana ya abierta de la app.
          launch_handler: { client_mode: "navigate-existing" },
          background_color: "#0d0f15",
          theme_color: "#0d0f15",
          categories: ["books", "education", "productivity"],
          // Al cambiar el ícono, sube el sufijo (-v2, -v3…) de los archivos: con
          // otra URL el navegador y Android lo vuelven a descargar.
          icons: [
            { src: "icon-192-v2.png", sizes: "192x192", type: "image/png", purpose: "any" },
            { src: "icon-512-v2.png", sizes: "512x512", type: "image/png", purpose: "any" },
            { src: "icon-maskable-512-v2.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
          // Accesos directos al mantener pulsado el ícono de la app.
          shortcuts: [
            { name: "Continuar leyendo", short_name: "Continuar", description: "Abre el último libro donde lo dejaste", url: `${base}#/continuar`, icons: [{ src: "icon-192-v2.png", sizes: "192x192", type: "image/png" }] },
            { name: "Entrenar lectura", short_name: "Entrenar", url: `${base}#/entrenar`, icons: [{ src: "icon-192-v2.png", sizes: "192x192", type: "image/png" }] },
            { name: "Mis cuadernos", short_name: "Cuadernos", url: `${base}#/cuadernos`, icons: [{ src: "icon-192-v2.png", sizes: "192x192", type: "image/png" }] },
            { name: "Lista por leer", short_name: "Por leer", url: `${base}#/por-leer`, icons: [{ src: "icon-192-v2.png", sizes: "192x192", type: "image/png" }] },
          ],
          // Capturas para la ficha de instalación (y para la de Google Play).
          screenshots: [1, 2, 3, 4, 5, 6].map((n) => ({
            src: `screenshots/telefono-${n}.png`,
            sizes: "1080x2340",
            type: "image/png",
            form_factor: "narrow" as const,
          })),
          share_target: {
            action: `${base}compartir`,
            method: "POST",
            enctype: "multipart/form-data",
            params: {
              files: [
                {
                  name: "libros",
                  accept: [...Object.keys(BOOK_TYPES), "application/octet-stream", "application/zip", "text/*", ...Object.values(BOOK_TYPES).flat()],
                },
              ],
            },
          },
          file_handlers: [{ action: base, accept: BOOK_TYPES }],
        },
        injectManifest: {
          // Solo se guardan sin conexión las fuentes latinas (las demás, al usarse).
          globPatterns: ["**/*.{js,mjs,css,html,svg,png}", "**/*-latin-*.woff2"],
          // Las capturas de la tienda no hacen falta sin conexión.
          globIgnores: ["pdfjs/**", "screenshots/**", "store/**"],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
    build: {
      target: "es2022",
      chunkSizeWarningLimit: 2500,
    },
    test: {
      globals: true,
      environment: "node",
      include: ["src/**/*.test.ts"],
    },
  };
});
