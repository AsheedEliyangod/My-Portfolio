export function registerPwa(onUpdate, {
  production = import.meta.env?.PROD ?? false,
  serviceWorker = globalThis.navigator?.serviceWorker,
} = {}) {
  // Vite's dev server must not install a worker that persists across hot reloads.
  if (!production || !serviceWorker) return () => {};
  let closed = false, registration;
  const tracked = new Map();
  const notified = new Set();
  function notify(worker) {
    if (closed || !worker || !serviceWorker.controller || notified.has(worker)) return;
    notified.add(worker);
    onUpdate(worker);
  }
  function watch(worker) {
    if (!worker || tracked.has(worker) || closed) return;
    const change = () => {
      if (worker.state === "installed") notify(worker);
      if (["installed", "activated", "redundant"].includes(worker.state)) {
        worker.removeEventListener("statechange", change);
        tracked.delete(worker);
      }
    };
    tracked.set(worker, change);
    worker.addEventListener("statechange", change);
    change();
  }
  function check() {
    if (closed || !registration) return;
    notify(registration.waiting);
    watch(registration.installing);
  }
  async function register() {
    registration = await serviceWorker.register("/sw.js");
    if (closed) return;
    registration.addEventListener("updatefound", check);
    check(); // Catch a worker already installing before the listener was attached.
  }
  register().catch(() => {});
  return () => {
    closed = true;
    registration?.removeEventListener("updatefound", check);
    for (const [worker, change] of tracked) worker.removeEventListener("statechange", change);
    tracked.clear();
    notified.clear();
  };
}
