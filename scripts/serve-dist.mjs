import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const port = Number(process.env.PORT || 4173);
const host = process.env.PORTFOLIO_PREVIEW_HOST || "127.0.0.1";
const localAddresses = Object.values(networkInterfaces()).flat();
const privateAddress = /^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)/.test(host);
if (host !== "127.0.0.1" && !(privateAddress && localAddresses.some((adapter) => adapter.address === host && adapter.family === "IPv4"))) {
  throw new Error("Choose a private IPv4 address assigned to this computer for PORTFOLIO_PREVIEW_HOST.");
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".glb": "model/gltf-binary",
};

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const route = extname(pathname) ? pathname : pathname.replace(/\/$/, "") + "/index.html";
    const file = resolve(root, "." + route);
    if (!file.startsWith(root + sep)) {
      response.writeHead(404).end("Page not found");
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, {
      "Content-Type": mime[extname(file)] ?? "application/octet-stream",
      "Content-Length": body.length,
    }).end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    const status = error instanceof URIError ? 400 : error.code === "ENOENT" ? 404 : 500;
    response.writeHead(status, { "Content-Type": mime[".txt"] }).end({
      400: "Invalid request",
      404: "Page not found",
      500: "Preview unavailable",
    }[status]);
  }
}).listen(port, host, () => {
  console.log(`Portfolio preview running at http://${host}:${port}`);
});
