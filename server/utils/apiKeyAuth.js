import crypto from "crypto";

// Read-only service access for the inventory MCP server.
// A request authenticated with MCP_API_KEY (instead of the login cookie) may
// only read: GET/HEAD on any route, plus the report generator, which reads
// data but takes its query as a POST body.
const API_KEY_POST_ALLOWLIST = new Set(["/api/reports/generate"]);

// Keys shorter than this are treated as unset, so a placeholder or empty
// value in the environment can never be used to authenticate.
export const MIN_API_KEY_LENGTH = 32;

export const getBearerToken = (req) => {
  const header = req.headers?.authorization;
  if (typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
};

export const isApiKeyConfigured = (configuredKey) =>
  typeof configuredKey === "string" &&
  configuredKey.length >= MIN_API_KEY_LENGTH;

// Constant-time comparison; hashing first makes both inputs the same length.
export const apiKeyMatches = (provided, configuredKey) => {
  if (!isApiKeyConfigured(configuredKey) || typeof provided !== "string") {
    return false;
  }
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(configuredKey).digest();
  return crypto.timingSafeEqual(a, b);
};

export const isApiKeyRequestAllowed = (req) => {
  if (req.method === "GET" || req.method === "HEAD") return true;
  if (req.method !== "POST") return false;
  const path = (req.originalUrl || "").split("?")[0].replace(/\/+$/, "");
  return API_KEY_POST_ALLOWLIST.has(path);
};
