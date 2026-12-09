import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { pages, render, sitemap } from "./scripts/showcase.mjs";

const home = fileURLToPath(new URL("./index.html", import.meta.url));
const publicAssets = ["woodland/atmosphere/golden-512.png", "woodland/atmosphere/golden-1024.png", "woodland/atmosphere/clear-512.png", "woodland/atmosphere/clear-1024.png", "woodland/atmosphere/mist-512.png", "woodland/atmosphere/mist-1024.png", "woodland/sky.jpg", "woodland/brush.jpg", "woodland/fox.glb", "woodland/fox-refined.glb", "woodland/CREDITS.txt", "woodland/architecture/landmarks.jpg", "woodland/architecture/landmarks-bump.jpg", "woodland/forest/bark.jpg", "woodland/forest/birch.jpg", "woodland/forest/broadleaf.png", "woodland/forest/needles.png", "showcase.css", "robots.txt", "resume.pdf", "resume.txt", "manifest.webmanifest", "offline.html", "sw.js", "media/ae-icon.png", "media/ae-icon-192.png", "media/ae-icon-512.png", "media/lost-light-lantern.jpg", "media/lost-light-gameplay.mp4", "media/curveshot.jpg", "media/social-card.png", "media/fox-adventure.jpg", "media/fox-adventure-2.jpg"];
const explore = fileURLToPath(new URL("./explore/index.html", import.meta.url));

function staticShowcase() {
  return {
    name: "static-showcase",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        return html.includes("<body></body>") ? render(html) : html;
      },
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url, "http://localhost").pathname;
        const route = pathname.endsWith("/") ? pathname : pathname + "/";
        if ((request.method !== "GET" && request.method !== "HEAD") || !route.startsWith("/projects/") || !pages.has(route)) return next();
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(render(readFileSync(home, "utf8"), pages.get(route)));
      });
    },
    generateBundle() {
      const template = readFileSync(home, "utf8");
      for (const [route, project] of pages) {
        if (project) this.emitFile({ type: "asset", fileName: route.slice(1) + "index.html", source: render(template, project) });
      }
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
      for (const file of publicAssets) {
        const source = readFileSync(new URL("./public/" + file, import.meta.url));
        this.emitFile({ type: "asset", fileName: file, source });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), staticShowcase()],
  appType: "mpa",
  build: { copyPublicDir: false, rollupOptions: { input: { home, explore } } },
  server: { host: "127.0.0.1", port: 5173 },
});
