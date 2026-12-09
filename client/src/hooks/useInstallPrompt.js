import { useEffect, useState } from "react";

// The browser fires `beforeinstallprompt` once, often before any component
// mounts (e.g. while the login page is open), so it is caught here at import
// time and handed to whoever asks later.
let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(deferred));

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own "Install app" item instead
    deferred = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

/** { canInstall, install() } — install() resolves to true when accepted */
export const useInstallPrompt = () => {
  const [prompt, setPrompt] = useState(deferred);

  useEffect(() => {
    listeners.add(setPrompt);
    return () => listeners.delete(setPrompt);
  }, []);

  const install = async () => {
    if (!deferred) return false;
    const event = deferred;
    deferred = null; // a prompt can only be shown once
    notify();
    event.prompt();
    const { outcome } = await event.userChoice;
    return outcome === "accepted";
  };

  return { canInstall: !!prompt, install };
};
