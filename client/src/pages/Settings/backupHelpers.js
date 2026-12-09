// Shared helpers for the System Backups tab
import { LuUser, LuClock, LuShieldCheck } from "react-icons/lu";

// Collections the server refuses to restore (the audit trail must survive)
export const RESTORE_BLOCKED = ["auditlogs"];

export const TYPE_BADGES = {
  manual: { label: "Manual", className: "bg-primary-subtle text-primary-emphasis", icon: LuUser },
  daily: { label: "Daily", className: "bg-info-subtle text-info-emphasis", icon: LuClock },
  "pre-restore": { label: "Pre-restore", className: "bg-warning-subtle text-warning-emphasis", icon: LuShieldCheck },
};

export const formatSize = (bytes) => {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
};

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

// "2 hours ago", "3 days ago"
export const timeAgo = (iso) => {
  if (!iso) return "";
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    const n = Math.floor(s / size);
    if (n >= 1) return `${n} ${unit}${n > 1 ? "s" : ""} ago`;
  }
  return "just now";
};

export const errorMessage = (err, fallback) =>
  err.response?.data?.error || err.response?.data?.message || fallback;

// Error bodies of blob requests arrive as a Blob; read the JSON message out
export const blobErrorMessage = async (err, fallback) => {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      const json = JSON.parse(await data.text());
      return json.error || json.message || fallback;
    } catch {
      return fallback;
    }
  }
  return errorMessage(err, fallback);
};

// Filename from a Content-Disposition header
export const filenameFromHeaders = (headers, fallback) => {
  const header = headers?.["content-disposition"] || "";
  const match = header.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
  const name = match ? decodeURIComponent(match[1] || match[2]) : null;
  return name || fallback;
};

// Save a Blob as a file
export const saveBlob = (blob, fileName) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};
