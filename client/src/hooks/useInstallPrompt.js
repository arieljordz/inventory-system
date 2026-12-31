import { useEffect, useState } from "react";

// The browser fires `beforeinstallprompt` once, often before any component
// mounts (e.g. while the login page is open), so it is caught here at import
// time and handed to whoever asks later.
let deferred = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn(deferred));

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own "Install app" buttons instead
    deferred = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// Browsers that can install the app but never fire `beforeinstallprompt`:
// the user has to do it from the browser's own menu. Null for all others.
const getManualSteps = () => {
  const { userAgent: ua, maxTouchPoints } = window.navigator;
  // iPads identify themselves as Macs, but Macs have no touch screen
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) {
    return ["Tap the browser's Share button.", "Choose “Add to Home Screen”.", "Tap “Add”."];
  }
  if (/Android/.test(ua) && /Firefox/.test(ua)) {
    return ["Open the browser menu (⋮).", "Choose “Install” or “Add to Home screen”.", "Confirm to add the app."];
  }
  // Safari on Mac can install web apps from version 17
  const safari = /Macintosh/.test(ua) && ua.match(/Version\/(\d+).*Safari/);
  if (safari && Number(safari[1]) >= 17) {
    return ["Open the File menu in Safari.", "Choose “Add to Dock”.", "Click “Add”."];
  }
  return null;
};

/**
 * { canInstall, install(), helpSteps, closeHelp() }
 * install() opens the browser's install prompt, or sets helpSteps (for
 * InstallHelpModal) where the browser has no prompt to open.
 */
export const useInstallPrompt = () => {
  const [prompt, setPrompt] = useState(deferred);
  const [helpSteps, setHelpSteps] = useState(null);

  useEffect(() => {
    setPrompt(deferred); // may have arrived between render and this effect
    listeners.add(setPrompt);
    return () => listeners.delete(setPrompt);
  }, []);

  const install = async () => {
    if (!deferred) {
      setHelpSteps(getManualSteps());
      return;
    }
    const event = deferred;
    deferred = null; // a prompt can only be shown once
    notify();
    await event.prompt();
  };

  return {
    canInstall: !isInstalled() && (!!prompt || !!getManualSteps()),
    install,
    helpSteps,
    closeHelp: () => setHelpSteps(null),
  };
};
