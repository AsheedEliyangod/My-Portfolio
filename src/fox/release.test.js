import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { auditRelease, projectRoot } from "../../scripts/release-audit.mjs";
import { pages, render, sitemap } from "../../scripts/showcase.mjs";
import { registerPwa } from "./pwa.js";

const flush = () => new Promise(resolve => setImmediate(resolve));
const workerSource = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
function workerFixture({ cached = new Response("offline page"), offline = false, cacheFails = false } = {}) {
  const handlers = new Map(), keys = ["ae-studio-offline-v1", "ae-studio-offline-v2", "unrelated-cache"], deleted = [], precache = [], opened = [];
  let claims = 0, skips = 0;
  const self = { location: { origin: "https://example.test" }, addEventListener: (name, fn) => handlers.set(name, fn), clients: { claim: async () => { claims++; } }, skipWaiting: async () => { skips++; } };
  const caches = {
    open: async name => { opened.push(name); if (cacheFails) throw new Error("cache unavailable"); return { addAll: async files => precache.push(...files), match: async () => cached }; },
    keys: async () => keys, delete: async name => deleted.push(name),
  };
  runInNewContext(workerSource, { self, caches, URL, Response, fetch: async () => { if (offline) throw new Error("network unavailable"); return new Response("network page", { status: 404 }); } });
  async function dispatch(name, data = {}) {
    let result;
    handlers.get(name)({ ...data, waitUntil: promise => { result = promise; }, respondWith: promise => { result = promise; } });
    return await result;
  }
  return { dispatch, deleted, precache, opened, get claims() { return claims; }, get skips() { return skips; } };
}
const navigation = { method: "GET", mode: "navigate", url: "https://example.test/explore/" };

test("source release audit verifies all known public routes and assets", () => {
  const result = auditRelease(); assert.equal(result.passed, true, result.errors.join("\n")); assert.ok(result.checks > 200);
});
test("offline install and activation use only our cache namespace", async () => {
  const fixture = workerFixture(); await fixture.dispatch("install"); await fixture.dispatch("activate");
  assert.deepEqual(fixture.precache, ["/offline.html", "/manifest.webmanifest", "/media/ae-icon.png"]);
  assert.deepEqual(fixture.deleted, ["ae-studio-offline-v1"]); assert.equal(fixture.claims, 1);
  await fixture.dispatch("message", { data: { type: "OTHER" } }); assert.equal(fixture.skips, 0);
  await fixture.dispatch("message", { data: { type: "SKIP_WAITING" } }); assert.equal(fixture.skips, 1);
});
test("network-first navigation preserves HTTP errors and ignores non-navigation or foreign requests", async () => {
  const fixture = workerFixture(); const response = await fixture.dispatch("fetch", { request: navigation });
  assert.equal(response.status, 404); assert.equal(await response.text(), "network page"); assert.equal(fixture.opened.length, 0);
  for (const request of [{ ...navigation, method: "POST" }, { ...navigation, mode: "cors" }, { ...navigation, url: "https://other.test/" }]) assert.equal(await fixture.dispatch("fetch", { request }), undefined);
});
test("offline navigation reads our own fallback and returns a usable 503 if storage is missing", async () => {
  const fixture = workerFixture({ offline: true }); const response = await fixture.dispatch("fetch", { request: navigation });
  assert.equal(await response.text(), "offline page"); assert.deepEqual(fixture.opened, ["ae-studio-offline-v2"]);
  for (const options of [{ cached: undefined, cacheFails: true }, { cached: null }]) {
    const response = await workerFixture({ offline: true, ...options }).dispatch("fetch", { request: navigation });
    assert.equal(response.status, 503); assert.match(await response.text(), /Reconnect/);
  }
});
class Target {
  listeners = new Map();
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback); }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback); }
  fire(name) { for (const callback of [...(this.listeners.get(name) ?? [])]) callback(); }
}
function registrationFixture({ controlled = true } = {}) {
  const registration = new Target(), installing = new Target(); installing.state = "installing"; registration.installing = installing;
  let calls = 0;
  const serviceWorker = { controller: controlled ? {} : null, register: async path => { calls++; assert.equal(path, "/sw.js"); return registration; } };
  return { registration, installing, serviceWorker, get calls() { return calls; } };
}
test("development never installs a service worker and unsupported browsers are safe", async () => {
  const fixture = registrationFixture(); registerPwa(() => assert.fail(), { production: false, serviceWorker: fixture.serviceWorker })();
  registerPwa(() => assert.fail(), { production: true, serviceWorker: null })(); await flush(); assert.equal(fixture.calls, 0);
});
test("already-installing updates are observed exactly once and listener cleanup works", async () => {
  const fixture = registrationFixture(), updates = [];
  const close = registerPwa(worker => updates.push(worker), { production: true, serviceWorker: fixture.serviceWorker });
  await flush(); fixture.installing.state = "installed"; fixture.installing.fire("statechange");
  fixture.registration.waiting = fixture.installing; fixture.registration.fire("updatefound");
  assert.deepEqual(updates, [fixture.installing]); close(); assert.equal(fixture.registration.listeners.get("updatefound").size, 0);
  assert.equal(fixture.installing.listeners.get("statechange").size, 0);
});
test("first install and late async registration after unmount never show a false update", async () => {
  const fixture = registrationFixture({ controlled: false }); const updates = [];
  const close = registerPwa(worker => updates.push(worker), { production: true, serviceWorker: fixture.serviceWorker });
  await flush(); fixture.installing.state = "installed"; fixture.installing.fire("statechange"); close();
  const late = registrationFixture(); registerPwa(worker => updates.push(worker), { production: true, serviceWorker: late.serviceWorker })();
  await flush(); assert.deepEqual(updates, []); assert.equal(late.registration.listeners.size, 0);
});

// A deliberately synthetic dist fixture tests the auditor, not the Vite build.
function distFixture(t) {
  const root = mkdtempSync(join(tmpdir(), "fox-release-test-")); t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (path, data) => { const target = join(root, path); mkdirSync(join(target, ".."), { recursive: true }); writeFileSync(target, data); };
  const source = readFileSync(join(projectRoot, "vite.config.js"), "utf8");
  const assets = JSON.parse(source.match(/const publicAssets\s*=\s*(\[[^\]]*\])/)[1]);
  put("vite.config.js", source); const template = readFileSync(join(projectRoot, "index.html"), "utf8"); put("index.html", template);
  const explore = readFileSync(join(projectRoot, "explore/index.html"), "utf8"); put("explore/index.html", explore);
  for (const file of assets) { const data = readFileSync(join(projectRoot, "public", file)); put("public/" + file, data); put("dist/" + file, data); }
  for (const [route, project] of pages) put("dist" + route + "index.html", render(template, project));
  put("dist/explore/index.html", explore.replace("/src/fox/main.jsx", "/assets/entry-fixture.js"));
  put("dist/assets/entry-fixture.js", "// fixture, not a real build\n"); put("dist/sitemap.xml", sitemap);
  return { root, put };
}
test("dist audit detects missing, stale, uncompiled and leaked files", t => {
  const { root, put } = distFixture(t); const audit = () => auditRelease({ root, mode: "dist" });
  const baseline = audit(); assert.equal(baseline.passed, true, baseline.errors.join("\n"));
  rmSync(join(root, "dist/assets/entry-fixture.js")); put("dist/woodland/fox-refined.glb", "stale"); put("dist/models/legacy.glb", "leak");
  rmSync(join(root, "dist/projects/soccer-fc/index.html"));
  const bad = audit(); assert.equal(bad.passed, false);
  for (const expected of ["Missing file: assets/entry-fixture.js", "Stale or altered output asset: woodland/fox-refined.glb", "Legacy ocean assets leaked into dist", "Missing file: projects/soccer-fc/index.html"]) assert.ok(bad.errors.includes(expected), expected);
  cpSync(join(root, "explore/index.html"), join(root, "dist/explore/index.html")); assert.ok(audit().errors.includes("/explore/: uncompiled source reference"));
});
test("dist audit rejects a missing build rather than passing a source-only result", t => {
  const { root } = distFixture(t); rmSync(join(root, "dist"), { recursive: true, force: true });
  const result = auditRelease({ root, mode: "dist" }); assert.equal(result.passed, false); assert.ok(result.errors.includes("Missing file: explore/index.html"));
});
