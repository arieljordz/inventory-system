import React, { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { useSpinner } from "../../context/SpinnerContext";
import {
  getCollections,
  backupCollections,
  downloadBackup,
  listBackups,
  restoreBackup,
  deleteBackup,
} from "../../services/settingsService";

// Collections the server refuses to restore (the audit trail must survive)
const RESTORE_BLOCKED = ["auditlogs"];

const TYPE_BADGES = {
  manual: { label: "Manual", className: "badge-primary" },
  daily: { label: "Daily", className: "badge-info" },
  "pre-restore": { label: "Pre-restore", className: "badge-warning" },
};

const escapeHtml = (text = "") =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const formatSize = (bytes) => {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
};

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

const errorMessage = (err, fallback) =>
  err.response?.data?.error || err.response?.data?.message || fallback;

const SettingsBackups = () => {
  const { showSpinner, hideSpinner } = useSpinner();
  const [collections, setCollections] = useState([]);
  const [selected, setSelected] = useState(["all"]);
  const [backups, setBackups] = useState([]);
  const [backupFolder, setBackupFolder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [savedBackups, setSavedBackups] = useState([]);
  const [savedLoading, setSavedLoading] = useState(true);

  const refreshSavedBackups = useCallback(async () => {
    try {
      setSavedLoading(true);
      const res = await listBackups();
      setSavedBackups(res.data);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to load saved backups"));
    } finally {
      setSavedLoading(false);
    }
  }, []);

  useEffect(() => {
    getCollections()
      .then((res) => setCollections(res.data))
      .catch(() => toast.error("Failed to fetch collections"));
    refreshSavedBackups();
  }, [refreshSavedBackups]);

  const handleBackup = async () => {
    try {
      setLoading(true);
      showSpinner();
      const res = await backupCollections(selected);

      setBackups(res.data.backups);
      setBackupFolder(res.data.folder);
      toast.success("Backup completed!");
      refreshSavedBackups();
    } catch (err) {
      toast.error(errorMessage(err, "Backup failed"));
    } finally {
      setLoading(false);
      hideSpinner();
    }
  };

  const handleDownload = async (filePath, showToast = true) => {
    try {
      const res = await downloadBackup(filePath);
      const fileName = filePath.split("/").pop();

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      if (showToast) toast.success(`Downloaded: ${fileName}`);
      return true;
    } catch (err) {
      if (showToast) toast.error(`Download failed: ${filePath}`);
      return false;
    }
  };

  // Download every file of a backup, one after another
  const downloadFiles = async (files) => {
    if (files.length === 0) {
      toast.error("No backup files found");
      return;
    }
    let failed = 0;
    for (const file of files) {
      if (!(await handleDownload(file, false))) failed++;
    }
    if (failed) toast.error(`${failed} of ${files.length} files failed to download`);
    else toast.success("All backup files downloaded!");
  };

  const handleDownloadAll = () => downloadFiles(backups.map((b) => b.file));

  const handleRestore = async (backup) => {
    const restorable = backup.collections.filter((c) => !RESTORE_BLOCKED.includes(c.collection));
    if (restorable.length === 0) {
      toast.error("This backup has no collections that can be restored");
      return;
    }

    // Step 1: choose collections
    const checkboxes = backup.collections
      .map(({ collection, count }) => {
        const blocked = RESTORE_BLOCKED.includes(collection);
        const name = escapeHtml(collection);
        return `
          <div class="form-check text-left">
            <input class="form-check-input restore-collection" type="checkbox" value="${name}" id="rc-${name}"
              ${blocked ? "disabled" : "checked"}>
            <label class="form-check-label" for="rc-${name}">
              ${name}${count != null ? ` <span class="text-muted">(${count} docs)</span>` : ""}
              ${blocked ? ' <span class="text-muted">— not restorable</span>' : ""}
            </label>
          </div>`;
      })
      .join("");

    const pick = await Swal.fire({
      title: "Restore backup",
      html: `
        <p class="mb-2">From <strong>${escapeHtml(formatDate(backup.createdAt))}</strong>. Select collections to restore:</p>
        <div class="text-left d-inline-block" style="max-height: 280px; overflow-y: auto;">${checkboxes}</div>`,
      showCancelButton: true,
      confirmButtonText: "Next",
      cancelButtonColor: "#6c757d",
      preConfirm: () => {
        const chosen = [...document.querySelectorAll(".restore-collection:checked")].map((el) => el.value);
        if (chosen.length === 0) Swal.showValidationMessage("Select at least one collection");
        return chosen;
      },
    });
    if (!pick.isConfirmed) return;
    const chosen = pick.value;

    // Step 2: explicit confirmation
    const confirm = await Swal.fire({
      icon: "warning",
      title: "Overwrite live data?",
      html: `
        <p>This replaces <strong>all current data</strong> in:</p>
        <p><code>${chosen.map(escapeHtml).join(", ")}</code></p>
        <p class="mb-1">Your current data for these collections is saved first as a <strong>pre-restore backup</strong>, so you can undo this by restoring that backup.</p>
        ${chosen.includes("users") ? '<p class="text-danger mb-1">Restoring <strong>users</strong> can sign you out if your account is not in this backup.</p>' : ""}
        <p class="mt-3 mb-0">Type <strong>RESTORE</strong> to continue.</p>`,
      input: "text",
      inputPlaceholder: "RESTORE",
      showCancelButton: true,
      confirmButtonText: "Restore",
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      inputValidator: (value) => (value !== "RESTORE" ? "Type RESTORE to confirm" : undefined),
    });
    if (!confirm.isConfirmed) return;

    try {
      showSpinner();
      const { data } = await restoreBackup(backup.folder, chosen);
      const restoredList = data.restored.map((r) => `<li>${escapeHtml(r.collection)} — ${r.count} docs</li>`).join("");
      const failedList = data.failed.map((f) => `<li>${escapeHtml(f.collection)}: ${escapeHtml(f.reason)}</li>`).join("");

      await Swal.fire({
        icon: data.failed.length ? "warning" : "success",
        title: data.failed.length ? "Restore finished with errors" : "Restore completed",
        html: `
          ${restoredList ? `<p class="mb-1">Restored:</p><ul class="text-left">${restoredList}</ul>` : ""}
          ${failedList ? `<p class="mb-1 text-danger">Failed (left unchanged):</p><ul class="text-left">${failedList}</ul>` : ""}
          ${data.preRestoreBackup ? `<p class="mb-0 text-muted">Previous data saved as <code>${escapeHtml(data.preRestoreBackup)}</code>.</p>` : ""}`,
      });
    } catch (err) {
      toast.error(errorMessage(err, "Restore failed"));
    } finally {
      hideSpinner();
      refreshSavedBackups();
    }
  };

  const handleDelete = async (backup) => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Delete this backup?",
      html: `<p>${escapeHtml(formatDate(backup.createdAt))} — ${backup.collections.length} collection(s).</p><p class="mb-0">This cannot be undone.</p>`,
      showCancelButton: true,
      confirmButtonText: "Delete",
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
    });
    if (!result.isConfirmed) return;

    try {
      await deleteBackup(backup.folder);
      toast.success("Backup deleted");
      if (backup.folder === backupFolder) {
        setBackups([]);
        setBackupFolder(null);
      }
      refreshSavedBackups();
    } catch (err) {
      toast.error(errorMessage(err, "Delete failed"));
    }
  };

  return (
    <>
      <div className="row">
        {/* Manual Backup Section */}
        <div className="col-lg-6">
          <div className="card p-3">
            <h5>Manual Backup</h5>
            <div className="form-group">
              <label>Select Collections</label>
              <select
                multiple
                size={15}
                className="form-control"
                value={selected}
                onChange={(e) => setSelected([...e.target.selectedOptions].map((o) => o.value))}
              >
                <option value="all">All Collections</option>
                {collections.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="btn btn-primary"
              onClick={handleBackup}
              disabled={loading || selected.length === 0}
            >
              <i className="fas fa-database mr-2"></i>
              {loading ? "Backing up..." : "Start Backup"}
            </button>
          </div>
        </div>

        {/* Backup Results Section */}
        <div className="col-lg-6">
          {backups.length > 0 && (
            <div className="card p-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="mb-0">Backup Results</h5>
                <button className="btn btn-sm btn-outline-success" onClick={handleDownloadAll}>
                  <i className="fas fa-download mr-2"></i>
                  Download All
                </button>
              </div>
              <ul className="list-group">
                {backups.map((b) => (
                  <li
                    key={b.file}
                    className="list-group-item d-flex justify-content-between align-items-center"
                  >
                    <span className="text-adaptive">
                      <i className="fas fa-folder mr-2 text-muted"></i>
                      {b.collection} ({b.count} docs)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Saved Backups Section */}
      <div className="row">
        <div className="col-12">
          <div className="card p-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h5 className="mb-0">Saved Backups</h5>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={refreshSavedBackups}
                disabled={savedLoading}
                title="Refresh"
              >
                <i className={`fas fa-sync-alt ${savedLoading ? "fa-spin" : ""}`}></i>
              </button>
            </div>

            {savedLoading && savedBackups.length === 0 ? (
              <p className="text-muted mb-0">Loading backups…</p>
            ) : savedBackups.length === 0 ? (
              <p className="text-muted mb-0">No saved backups yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm table-hover mb-0">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th className="text-right">Collections</th>
                      <th className="text-right">Documents</th>
                      <th className="text-right">Size</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedBackups.map((backup) => {
                      const badge = TYPE_BADGES[backup.type] || TYPE_BADGES.manual;
                      return (
                        <tr key={backup.folder}>
                          <td title={backup.folder}>{formatDate(backup.createdAt)}</td>
                          <td>
                            <span className={`badge ${badge.className}`}>{badge.label}</span>
                          </td>
                          <td className="text-right" title={backup.collections.map((c) => c.collection).join(", ")}>
                            {backup.collections.length}
                          </td>
                          <td className="text-right">
                            {backup.totalDocuments != null ? backup.totalDocuments.toLocaleString() : "—"}
                          </td>
                          <td className="text-right">{formatSize(backup.sizeBytes)}</td>
                          <td className="text-right text-nowrap">
                            <button
                              className="btn btn-sm btn-outline-success mr-1"
                              title="Download files"
                              onClick={() => downloadFiles(backup.collections.map((c) => c.file))}
                            >
                              <i className="fas fa-download"></i>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-warning mr-1"
                              title="Restore"
                              onClick={() => handleRestore(backup)}
                            >
                              <i className="fas fa-undo-alt mr-1"></i>Restore
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(backup)}
                            >
                              <i className="fas fa-trash-alt"></i>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default SettingsBackups;
