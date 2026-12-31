// The API runs on hosting that stops it after a quiet period and needs up to
// about a minute to start again. This watches the GET requests sent while the
// app opens, retries them until the server answers, and tells ServerNotice
// what to show meanwhile. Callers just see a request that takes longer.
import axios from "axios";

const SLOW_AFTER_MS = 4000;
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000]; // then stays at the last one
const MAX_RETRIES = 12;
// The first answer (the session check) lets the opening page send its own
// requests; those sent within this time still count as "opening the app".
const OPENING_GRACE_MS = 2000;

let openingEndsAt = Infinity;
const watched = new Set(); // unanswered requests: { phase, resume }
const listeners = new Set();
let notice = null;

const isOffline = () => window.navigator.onLine === false;

// One message for all requests: "offline" | "retrying" | "slow" | "failed" | null
const pickNotice = () => {
  const phases = [...watched].map((request) => request.phase).filter(Boolean);
  if (!phases.length) return null;
  if (isOffline()) return "offline";
  return ["retrying", "slow", "failed"].find((phase) => phases.includes(phase));
};

const refreshNotice = () => {
  const next = pickNotice();
  if (next === notice) return;
  notice = next;
  listeners.forEach((fn) => fn());
};

const setPhase = (request, phase) => {
  request.phase = phase;
  refreshNotice();
};

// Ends every current pause; `restart` also gives the full number of retries back
const resumeAll = (restart) => watched.forEach((request) => request.resume?.(restart));

const serverAnswered = () => {
  openingEndsAt = Math.min(openingEndsAt, Date.now() + OPENING_GRACE_MS);
  resumeAll(false); // it is awake, so the others need not sit out their delay
};

if (typeof window !== "undefined") {
  window.addEventListener("offline", refreshNotice);
  window.addEventListener("online", () => {
    refreshNotice();
    resumeAll(true);
  });
}

// File downloads are left out: they are never JSON
const isOpeningRequest = ({ method, responseType }) =>
  method?.toLowerCase() === "get" && (!responseType || responseType === "json") && Date.now() < openingEndsAt;

// True when the hosting answered instead of our server. 4xx and 500 come from
// the server itself, even when Express sends them as an HTML page.
const isHostingAnswer = ({ status, headers }) => {
  if (status >= 400 && status <= 500) return false;
  const type = String(headers?.["content-type"] ?? "");
  return [502, 503, 504].includes(status) || (type !== "" && !type.includes("json"));
};

// Waits for the delay (no delay: until resumed). Resolves to true when the
// retries should start over.
const pause = (request, delay, signal) =>
  new Promise((resolve, reject) => {
    let timer;
    const stop = () => {
      clearTimeout(timer);
      signal?.removeEventListener?.("abort", onAbort);
      request.resume = null;
    };
    const onAbort = () => {
      stop();
      reject(new axios.CanceledError());
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener?.("abort", onAbort);
    request.resume = (restart) => {
      stop();
      resolve(restart);
    };
    if (delay !== undefined) timer = setTimeout(() => request.resume(false), delay);
  });

/** Wraps an axios adapter; every request other than an opening GET passes straight through. */
export const withServerWakeup = (send) => async (config) => {
  if (!isOpeningRequest(config)) return send(config);

  const request = { phase: null, resume: null };
  watched.add(request);
  let retries = 0;

  try {
    for (;;) {
      const slowTimer = setTimeout(() => setPhase(request, "slow"), SLOW_AFTER_MS);
      try {
        const response = await send(config);
        if (!isHostingAnswer(response)) {
          serverAnswered();
          return response;
        }
      } catch (error) {
        const { response, code } = error;
        if (response && !isHostingAnswer(response)) {
          serverAnswered();
          throw error;
        }
        // Without a response only a network failure is retried, not a cancelled request
        if (!response && code !== "ERR_NETWORK") throw error;
      } finally {
        clearTimeout(slowTimer);
      }

      let delay; // stays undefined to wait for the connection or for "Try again"
      if (isOffline()) {
        setPhase(request, "retrying");
      } else if (retries < MAX_RETRIES) {
        delay = RETRY_DELAYS_MS[Math.min(retries, RETRY_DELAYS_MS.length - 1)];
        retries += 1;
        setPhase(request, "retrying");
      } else {
        setPhase(request, "failed");
      }

      if (await pause(request, delay, config.signal)) {
        retries = 0;
        setPhase(request, "retrying");
      }
    }
  } finally {
    watched.delete(request);
    refreshNotice();
  }
};

// For ServerNotice
export const getServerNotice = () => notice;
export const subscribeToServerNotice = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const retryNow = () => resumeAll(true);
