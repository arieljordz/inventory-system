import React, { useState, useEffect, useCallback, useRef } from "react";
import { LuCloudDownload } from "react-icons/lu";
import { toast } from "react-toastify";
import BackupCreateCard from "./BackupCreateCard";
import BackupProgress from "./BackupProgress";
import SavedBackupsList from "./SavedBackupsList";
import BackupRestoreModal from "./BackupRestoreModal";
import BackupDeleteModal from "./BackupDeleteModal";
import { blobErrorMessage, errorMessage, filenameFromHeaders, saveBlob } from "./backupHelpers";
import {
  getCollections,
  backupCollections,
  getBackupStatus,
  downloadBackup,
  downloadBackupZip,
  listBackups,
  restoreBackup,
  deleteBackup,
} from "../../services/settingsService";

const POLL_INTERVAL_MS = 1500;

const SettingsBackups = () => {
  const [collections, setCollections] = useState([]);
  const [selected, setSelected] = useState(["all"]);
  const [starting, setStarting] = useState(false);
  const [savedBackups, setSavedBackups] = useState([]);
  const [savedLoading, setSavedLoading] = useState(true);

  // Backup job progress (from GET /settings/backup/status)
  const [job, setJob] = useState(null);
  const [busy, setBusy] = useState(null); // any running backup/restore/cleanup
  const watchedJobs = useRef(new Set()); // jobs seen running on this page
  const running = job?.status === "running";

  // Zip downloads in flight: { [folder]: bytesReceived }
  const [downloading, setDownloading] = useState({});

  // Modals
  const [restore, setRestore] = useState({ backup: null, stage: "pick", result: null, error: "" });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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

  // ---------- Backup job ----------

  // Apply a status response; announce jobs that finish while we watch them
  const applyStatus = useCallback(
    (status) => {
      const next = status.job;
      setBusy(status.busy);

      if (next?.status === "running") {
        watchedJobs.current.add(next.id);
        setJob(next);
        return;
      }
      // Finished: only show it if this page watched it run (not a stale old job)
      if (next && watchedJobs.current.has(next.id)) {
        watchedJobs.current.delete(next.id);
        setJob(next);
        if (next.status === "completed") {
          toast.success("Backup completed!");
          refreshSavedBackups();
        } else {
          toast.error(next.error || "Backup failed");
        }
      }
    },
    [refreshSavedBackups]
  );

  const pollStatus = useCallback(async () => {
    try {
      const { data } = await getBackupStatus();
      applyStatus(data);
    } catch {
      // Transient network error: keep the last known progress and retry
    }
  }, [applyStatus]);

  useEffect(() => {
    getCollections()
      .then((res) => setCollections(res.data))
      .catch(() => toast.error("Failed to fetch collections"));
    refreshSavedBackups();
    pollStatus(); // pick up a backup already running (e.g. the daily job)
  }, [refreshSavedBackups, pollStatus]);

  // Poll while a backup is running
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(pollStatus, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [running, pollStatus]);

  const handleBackup = async () => {
    try {
      setStarting(true);
      const { data } = await backupCollections(selected);
      applyStatus({ job: data.job, busy: "backup" });
      toast.info("Backup started");
    } catch (err) {
      toast.error(errorMessage(err, "Backup failed to start"));
      pollStatus();
    } finally {
      setStarting(false);
    }
  };

  // ---------- Downloads ----------

  // Whole backup as backups_MMDDYYYY_hhmmA.zip (one folder with every JSON)
  const handleDownloadZip = async (folder) => {
    if (!folder || downloading[folder] !== undefined) return;
    setDownloading((d) => ({ ...d, [folder]: 0 }));
    try {
      const res = await downloadBackupZip(folder, (e) =>
        setDownloading((d) => (folder in d ? { ...d, [folder]: e.loaded } : d))
      );
      const fileName = filenameFromHeaders(res.headers, `${folder}.zip`);
      saveBlob(res.data, fileName);
      toast.success(`Downloaded ${fileName}`);
    } catch (err) {
      toast.error(await blobErrorMessage(err, "Download failed"));
    } finally {
      setDownloading((d) => {
        const rest = { ...d };
        delete rest[folder];
        return rest;
      });
    }
  };

  // One collection file
  const handleDownloadFile = async (filePath) => {
    try {
      const res = await downloadBackup(filePath);
      saveBlob(new Blob([res.data]), filePath.split("/").pop());
    } catch (err) {
      toast.error(await blobErrorMessage(err, "Download failed"));
    }
  };

  // ---------- Restore ----------

  const openRestore = (backup) => setRestore({ backup, stage: "pick", result: null, error: "" });
  const closeRestore = () => {
    if (restore.stage === "restoring") return;
    setRestore((r) => ({ ...r, backup: null }));
  };

  const handleRestore = async (chosen) => {
    const { backup } = restore;
    setRestore((r) => ({ ...r, stage: "restoring" }));
    try {
      const { data } = await restoreBackup(backup.folder, chosen);
      setRestore((r) => ({ ...r, stage: "done", result: data }));
      if (data.failed.length) toast.warn("Restore finished with errors");
      else toast.success("Restore completed");
    } catch (err) {
      setRestore((r) => ({ ...r, stage: "error", error: errorMessage(err, "Restore failed") }));
    } finally {
      refreshSavedBackups(); // shows the new pre-restore backup
    }
  };

  // ---------- Delete ----------

  const handleDelete = async () => {
    const backup = toDelete;
    try {
      setDeleting(true);
      await deleteBackup(backup.folder);
      toast.success("Backup deleted");
      if (backup.folder === job?.result?.folder) setJob(null);
      setToDelete(null);
      refreshSavedBackups();
    } catch (err) {
      toast.error(errorMessage(err, "Delete failed"));
    } finally {
      setDeleting(false);
    }
  };

  const lastFolder = job?.status === "completed" ? job.result?.folder : null;

  return (
    <>
      <div className="row">
        <div className="col-lg-5 mb-3">
          <BackupCreateCard
            collections={collections}
            selected={selected}
            onChange={setSelected}
            onStart={handleBackup}
            starting={starting}
            running={running}
            busy={busy}
            percent={job?.percent ?? 0}
          />
        </div>

        <div className="col-lg-7 mb-3">
          {job ? (
            <BackupProgress
              job={job}
              downloading={lastFolder ? downloading[lastFolder] : undefined}
              onDownloadAll={() => handleDownloadZip(lastFolder)}
              onDismiss={() => setJob(null)}
            />
          ) : (
            <div className="card h-100 mb-0">
              <div className="card-body d-flex flex-column align-items-center justify-content-center text-center text-body-secondary py-5">
                <LuCloudDownload className="fs-1 mb-3" aria-hidden="true" />
                <h6 className="text-body">No backup running</h6>
                <p className="small mb-0" style={{ maxWidth: 320 }}>
                  Start a backup to follow its progress here. A full backup also runs automatically every day
                  at 2:00 AM.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <SavedBackupsList
        backups={savedBackups}
        loading={savedLoading}
        onRefresh={refreshSavedBackups}
        downloading={downloading}
        onDownloadZip={(backup) => handleDownloadZip(backup.folder)}
        onDownloadFile={handleDownloadFile}
        onRestore={openRestore}
        onDelete={setToDelete}
        disableActions={running}
      />

      {/* Mounted only while open, so each opening starts fresh */}
      {restore.backup && (
        <BackupRestoreModal
          backup={restore.backup}
          stage={restore.stage}
          result={restore.result}
          error={restore.error}
          onStageChange={(stage) => setRestore((r) => ({ ...r, stage }))}
          onRestore={handleRestore}
          onClose={closeRestore}
        />
      )}

      <BackupDeleteModal
        backup={toDelete}
        deleting={deleting}
        onConfirm={handleDelete}
        onClose={() => !deleting && setToDelete(null)}
      />
    </>
  );
};

export default SettingsBackups;
