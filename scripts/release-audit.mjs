import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { pages, render, sitemap } from "./showcase.mjs";
import { origin } from "../src/data/showcase.js";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const localOrigin = new URL(origin).origin;
const digest = data => createHash("sha256").update(data).digest("hex");
const decode = text => text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const routeFile = route => route === "/" ? "index.html" : route.slice(1) + "index.html";
const pageRoutes = [...pages.keys(), "/explore/"];
const critical = ["offline.html", "manifest.webmanifest", "sw.js", "robots.txt", "showcase.css", "resume.pdf", "resume.txt", "woodland/CREDITS.txt", "woodland/fox.glb", "woodland/fox-refined.glb", "woodland/sky.jpg", "woodland/brush.jpg", "woodland/architecture/landmarks.jpg", "woodland/architecture/landmarks-bump.jpg", "media/fox-adventure-2.jpg", ...["golden", "clear", "mist"].flatMap(mood => [512, 1024].map(width => `woodland/atmosphere/${mood}-${width}.png`)), ...["bark.jpg", "birch.jpg", "needles.png", "broadleaf.png"].map(name => `woodland/forest/${name}`)];

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  });
}

export function auditRelease({ root = projectRoot, mode = "source" } = {}) {
  const errors = [], notes = [];
  let checks = 0;
  const check = (condition, label) => { checks++; if (!condition) errors.push(label); };
  const read = (base, file) => {
    const path = resolve(base, file);
    if (!path.startsWith(resolve(base) + sep)) { check(false, `Unsafe path: ${file}`); return null; }
    try { const bytes = readFileSync(path); check(bytes.length > 0, `Empty file: ${file}`); return bytes; }
    catch { check(false, `Missing file: ${file}`); return null; }
  };
  const publicRoot = resolve(root, "public"), output = resolve(root, "dist");
  const config = read(root, "vite.config.js")?.toString() ?? "";
  const match = config.match(/const publicAssets\s*=\s*(\[[^\]]*\])/);
  let assets = [];
  try { assets = JSON.parse(match?.[1] ?? "null") ?? []; } catch { /* report below */ }
  check(Array.isArray(assets) && assets.length > 0, "Missing explicit production asset allowlist");
  if (!Array.isArray(assets)) assets = [];
  check(assets.length === new Set(assets).size, "Duplicate production asset entries");
  check(/copyPublicDir:\s*false/.test(config), "Legacy public assets must not be copied into dist");
  const allowed = new Set(assets);
  for (const file of critical) check(allowed.has(file), `Critical asset missing from build allowlist: ${file}`);
  for (const file of assets) {
    if (typeof file !== "string" || file.startsWith("/") || file.split("/").includes("..")) { check(false, `Invalid allowlist entry: ${file}`); continue; }
    const source = read(publicRoot, file);
    if (mode === "dist") {
      const built = read(output, file);
      if (source && built) check(digest(source) === digest(built), `Stale or altered output asset: ${file}`);
    }
  }
  const template = read(root, "index.html")?.toString() ?? "";
  const explore = read(root, "explore/index.html")?.toString() ?? "";
  const documents = new Map(pageRoutes.map(route => [route, mode === "dist" ? read(output, routeFile(route))?.toString() ?? "" : route === "/explore/" ? explore : render(template, pages.get(route))]));
  const referenced = new Set();
  function ref(value, route) {
    let url;
    try { url = new URL(decode(value), localOrigin + route); } catch { check(false, `${route}: invalid URL ${value}`); return; }
    if (url.origin !== localOrigin) return; // External sites require a separate online check.
    const pathname = url.pathname;
    if (pageRoutes.includes(pathname)) {
      if (url.hash && pathname !== "/explore/") {
        const id = decodeURIComponent(url.hash.slice(1));
        check((documents.get(pathname) ?? "").includes(`id="${id}"`), `${route}: missing anchor ${pathname}${url.hash}`);
      }
      return;
    }
    const file = pathname.slice(1);
    referenced.add(file);
    if (mode === "source" && file === "src/fox/main.jsx" && route === "/explore/") { read(root, file); return; }
    if (mode === "dist" && file.startsWith("assets/")) { read(output, file); return; }
    check(allowed.has(file), `${route}: internal URL absent from release allowlist: ${pathname}`);
  }
  for (const [route, html] of documents) {
    check(html.includes(`rel="canonical" href="${origin + route}"`), `${route}: missing or mismatched canonical`);
    check(/<title>[^<]+<\/title>/i.test(html), `${route}: missing title`);
    check(route === "/explore/" ? /id="root"/.test(html) : /<main id="main"/.test(html), `${route}: missing page content`);
    for (const [, value] of html.matchAll(/\b(?:href|src|poster)="([^"]+)"/g)) ref(value, route);
    for (const [, value] of html.matchAll(/property="og:image"\s+content="([^"]+)"/g)) ref(value, route);
    if (mode === "dist") check(!/\b(?:src|href)="\/src\//.test(html), `${route}: uncompiled source reference`);
  }
  const manifestBytes = read(publicRoot, "manifest.webmanifest");
  try {
    const manifest = JSON.parse(manifestBytes?.toString() ?? "null");
    check(manifest.start_url === "/explore/" && manifest.scope === "/", "Manifest start URL/scope mismatch");
    check(manifest.id === "/explore/", "Manifest identity changed");
    for (const icon of manifest.icons) {
      ref(icon.src, "/");
      const b = read(publicRoot, icon.src.slice(1));
      const size = icon.sizes.split("x").map(Number);
      check(b?.length >= 24 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && b.readUInt32BE(16) === size[0] && b.readUInt32BE(20) === size[1], `Manifest icon dimensions/format mismatch: ${icon.src}`);
    }
  } catch { check(false, "Invalid manifest"); }
  const actualSitemap = mode === "dist" ? read(output, "sitemap.xml")?.toString() ?? "" : sitemap;
  const listed = [...actualSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  check(listed.length === pageRoutes.length && pageRoutes.every(route => listed.includes(origin + route)), "Sitemap routes mismatch");
  check((read(publicRoot, "robots.txt")?.toString() ?? "").includes(`Sitemap: ${origin}/sitemap.xml`), "robots sitemap mismatch");
  if (mode === "dist") {
    const game = documents.get("/explore/");
    check(/<script\b[^>]*type="module"[^>]*src="\/assets\/[^" ]+\.js"/.test(game), "Explore missing built module entry");
    const files = walk(output);
    const legacy = files.filter(path => /^(models|animations)\//.test(relative(output, path).split(sep).join("/")));
    check(legacy.length === 0, "Legacy ocean assets leaked into dist");
    const bytes = files.reduce((n,path)=>n+statSync(path).size,0);
    notes.push(`dist files: ${files.length}; total bytes: ${bytes}`);
  }
  notes.push(`${pageRoutes.length} routes; ${assets.length} public assets; ${referenced.size} referenced local files`);
  return { mode, checks, errors, notes, passed: errors.length === 0 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv.includes("--dist") ? "dist" : "source";
  const report = auditRelease({ mode });
  console.log(`Release ${mode} audit: ${report.passed ? "PASS" : "FAIL"} (${report.checks} checks)`);
  for (const note of report.notes) console.log(note);
  for (const error of report.errors) console.error(`FAIL: ${error}`);
  if (mode === "source") console.log("Source check only: run verify:release on the installed project before deployment.");
  if (!report.passed) process.exitCode = 1;
}
