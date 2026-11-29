// services/settingsService.js
import api from "../api/api";

export const backupCollections = (collections = ["all"]) =>
  api.post("/api/settings/backup", { collections });

export const downloadBackup = (filePath) =>
  api.get(`/api/settings/backup/download/${encodeURIComponent(filePath)}`, {
    responseType: "blob",
  });

// Current or last backup job: { job: {status, percent, collections, ...} | null, busy }
export const getBackupStatus = () => api.get("/api/settings/backup/status");

export const getCollections = () => api.get("/api/settings/collections");

// Saved backups, newest first
export const listBackups = () => api.get("/api/settings/backups");

// Restore collections from a backup; `confirm` must equal the backup folder name
export const restoreBackup = (folder, collections) =>
  api.post(`/api/settings/backups/${encodeURIComponent(folder)}/restore`, {
    collections,
    confirm: folder,
  });

// Whole backup as one zip (backups_MMDDYYYY_hhmmA.zip with a folder inside)
export const downloadBackupZip = (folder, onDownloadProgress) =>
  api.get(`/api/settings/backups/${encodeURIComponent(folder)}/download`, {
    responseType: "blob",
    onDownloadProgress,
  });

export const deleteBackup = (folder) =>
  api.delete(`/api/settings/backups/${encodeURIComponent(folder)}`);

// ---------- Data cleanup ----------

// Date fields available for date-range cleanup in a collection
export const getCleanupDateFields = (collection) =>
  api.get(`/api/settings/cleanup/${encodeURIComponent(collection)}/date-fields`);

// Read-only preview of records matching the criteria
export const previewCleanup = (criteria, page = 1, limit = 20) =>
  api.post("/api/settings/cleanup/preview", { ...criteria, page, limit });

// Delete records; needs the token, timestamp and count from a matching preview
export const executeCleanup = (criteria, { previewToken, issuedAt, totalCount }) =>
  api.post("/api/settings/cleanup/execute", {
    ...criteria,
    previewToken,
    issuedAt,
    expectedCount: totalCount,
  });

export const getFeatureFlags = () => api.get("/api/settings/feature-flags");

export const getFeatureFlag = (key) =>
  api.get(`/api/settings/feature-flags/${key}`);

export const updateFeatureFlag = (key, enabled) =>
  api.put(`/api/settings/feature-flags/${key}`, { enabled });

export const getOrderByNumber = async (orderNumber) => {
  const res = await api.get(`/api/settings/number/${orderNumber}`);
  return res.data;
};

export const updateOrderById = async (id, updateData) => {
  const res = await api.put(`/api/settings/${id}`, updateData);
  return res.data;
};

export const getCommission = async () => {
  const res = await api.get("/api/settings/commission");
  return res.data;
};

export const updateCommission = async (value) => {
  const res = await api.put("/api/settings/commission", { value });
  return res.data;
};