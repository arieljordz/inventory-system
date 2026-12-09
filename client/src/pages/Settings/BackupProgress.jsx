import React from "react";
import { Spinner } from "react-bootstrap";
import { LuCircle, LuCircleCheck, LuCircleX, LuFileArchive, LuInfo, LuX } from "react-icons/lu";

const StatusIcon = ({ status }) => {
  if (status === "running") return <Spinner size="sm" variant="primary" className="me-2" aria-hidden="true" />;
  if (status === "done") return <LuCircleCheck className="text-success me-2" aria-hidden="true" />;
  if (status === "failed") return <LuCircleX className="text-danger me-2" aria-hidden="true" />;
  return <LuCircle className="text-body-secondary me-2" aria-hidden="true" />;
};

const formatSize = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
};

const formatDuration = (ms) => {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${sec}s`;
  return `${sec}s`;
};

const collectionPercent = (c) => {
  if (c.status === "done") return 100;
  if (!c.total) return 0;
  return Math.min(99, Math.floor((c.done / c.total) * 100));
};

/**
 * Live progress of a backup job, as returned by GET /settings/backup/status.
 */
const BackupProgress = ({ job, downloading, onDownloadAll, onDismiss }) => {
  if (!job) return null;

  const running = job.status === "running";
  const failed = job.status === "failed";
  const completed = job.status === "completed";

  const started = new Date(job.startedAt).getTime();
  const ended = job.finishedAt ? new Date(job.finishedAt).getTime() : Date.now();
  const elapsed = ended - started;
  // Simple linear estimate; only shown once there is enough progress to be meaningful
  const remaining =
    running && job.processedDocuments > 0 && job.percent >= 1
      ? (elapsed / job.processedDocuments) * Math.max(job.totalDocuments - job.processedDocuments, 0)
      : null;

  const doneCount = job.collections.filter((c) => c.status === "done").length;
  const current = job.collections.find((c) => c.status === "running");

  const barClass = failed ? "bg-danger" : completed ? "bg-success" : "bg-primary progress-bar-striped progress-bar-animated";
  
  return (
    <div className="card h-100 mb-0">
      <div className="card-header d-flex flex-wrap align-items-center">
        <h2 className="fs-6 fw-semibold mb-0 me-2">
          {running && <Spinner size="sm" variant="primary" className="me-2" aria-hidden="true" />}
          {completed && <LuCircleCheck className="text-success me-2" aria-hidden="true" />}
          {failed && <LuCircleX className="text-danger me-2" aria-hidden="true" />}
          {running ? "Backup in progress" : completed ? "Backup completed" : "Backup failed"}
          {job.type !== "manual" && <span className="badge text-bg-info ms-2">{job.type}</span>}
        </h2>
        <div className="ms-auto">
          {completed && onDownloadAll && (
            <button
              className="btn btn-sm btn-primary me-1"
              onClick={onDownloadAll}
              disabled={downloading !== undefined}
              title="Download every file in one .zip folder"
            >
              {downloading !== undefined ? <Spinner size="sm" className="me-1" aria-hidden="true" /> : <LuFileArchive className="me-1" aria-hidden="true" />}
              {downloading !== undefined
                ? downloading
                  ? `Downloading ${formatSize(downloading)}`
                  : "Preparing…"
                : "Download all (.zip)"}
            </button>
          )}
          {!running && onDismiss && (
            <button className="btn btn-sm btn-link text-body-secondary" onClick={onDismiss} title="Dismiss">
              <LuX aria-label="Dismiss" />
            </button>
          )}
        </div>
      </div>

      <div className="card-body">
        {/* Overall progress */}
        <div className="d-flex justify-content-between small mb-1">
          <span>
            {running && current ? (
              <>
                Backing up <code>{current.collection}</code> ({doneCount + 1} of {job.collections.length})
              </>
            ) : (
              <>
                {doneCount} of {job.collections.length} collection(s)
              </>
            )}
          </span>
          <strong>{job.percent}%</strong>
        </div>
        <div className="progress mb-2" style={{ height: 20 }}>
          <div
            className={`progress-bar ${barClass}`}
            role="progressbar"
            style={{ width: `${job.percent}%` }}
            aria-valuenow={job.percent}
            aria-valuemin="0"
            aria-valuemax="100"
          ></div>
        </div>

        <div className="row text-center small mb-3">
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Documents</div>
            <strong>
              {job.processedDocuments.toLocaleString()}
              <span className="text-body-secondary fw-normal"> / {job.totalDocuments.toLocaleString()}</span>
            </strong>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Written</div>
            <strong>{formatSize(job.bytesWritten)}</strong>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">Elapsed</div>
            <strong>{formatDuration(elapsed)}</strong>
          </div>
          <div className="col-6 col-md-3">
            <div className="text-body-secondary">{running ? "Remaining" : "Finished"}</div>
            <strong>
              {running
                ? remaining != null
                  ? `~${formatDuration(remaining)}`
                  : "estimating…"
                : job.finishedAt
                  ? new Date(job.finishedAt).toLocaleTimeString()
                  : "—"}
            </strong>
          </div>
        </div>

        {failed && <div className="alert alert-danger py-2">{job.error || "Backup failed"}. No backup was saved.</div>}
        {running && (
          <p className="small text-body-secondary mb-2">
            <LuInfo className="me-1" aria-hidden="true" />
            The backup runs on the server. You can leave this page and come back to check on it.
          </p>
        )}

        {/* Per collection */}
        <ul className="list-group" style={{ maxHeight: 300, overflowY: "auto" }}>
          {job.collections.map((c) => (
            <li key={c.collection} className="list-group-item py-2">
              <div className="d-flex justify-content-between align-items-center">
                <span>
                  <StatusIcon status={c.status} />
                  {c.collection}
                </span>
                <small className="text-body-secondary">
                  {c.status === "pending"
                    ? `~${c.total.toLocaleString()} docs`
                    : `${c.done.toLocaleString()}${c.status === "done" ? "" : ` / ~${c.total.toLocaleString()}`} docs`}
                </small>
              </div>
              {c.status === "running" && (
                <div className="progress mt-1" style={{ height: 4 }}>
                  <div className="progress-bar bg-primary" style={{ width: `${collectionPercent(c)}%` }}></div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default BackupProgress;
