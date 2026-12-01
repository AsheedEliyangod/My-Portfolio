export function registerPwa(onUpdate) {
  if (!("serviceWorker" in navigator)) return () => {};
  let closed = false;
  const register = async () => {
    const registration = await navigator.serviceWorker.register("/sw.js");
    if (registration.waiting && !closed) onUpdate(registration.waiting);
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && navigator.serviceWorker.controller && !closed) onUpdate(worker);
      });
    });
  };
  register().catch(() => {});
  return () => { closed = true; };
}
