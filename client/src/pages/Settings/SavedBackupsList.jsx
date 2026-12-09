import React, { Fragment, useMemo, useState } from "react";
import { Spinner } from "react-bootstrap";
import { LuChevronDown, LuChevronRight, LuChevronUp, LuRefreshCw, LuDownload, LuFileArchive, LuFileCode, LuFolderOpen, LuTrash2, LuUndo2 } from "react-icons/lu";
import { TYPE_BADGES, formatDate, formatSize, timeAgo } from "./backupHelpers";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "manual", label: "Manual" },
  { key: "daily", label: "Daily" },
  { key: "pre-restore", label: "Pre-restore" },
];

const TypeBadge = ({ type }) => {
  const badge = TYPE_BADGES[type] || TYPE_BADGES.manual;
  return (
    <span className={`badge rounded-pill status-badge ${badge.className}`}>
      <badge.icon className="me-1" aria-hidden="true" />
      {badge.label}
    </span>
  );
};

const documentsText = (backup) =>
  backup.totalDocuments != null ? backup.totalDocuments.toLocaleString() : "—";

/** Download / Restore / Delete buttons for one backup */
const BackupActions = ({ backup, downloading, onDownloadZip, onRestore, onDelete, disabled, block = false }) => {
  const progress = downloading[backup.folder];
  const isDownloading = progress !== undefined;
  const btn = block ? "btn flex-fill" : "btn btn-sm";
  return (
    <div className={block ? "d-flex" : "text-nowrap"}>
      <button
        className={`${btn} btn-outline-secondary me-1`}
        onClick={() => onDownloadZip(backup)}
        disabled={isDownloading}
        title="Download all files as a .zip"
      >
        {isDownloading ? <Spinner size="sm" aria-hidden="true" /> : <LuFileArchive aria-hidden="true" />}
        <span className={block ? "ms-1" : "d-none d-xl-inline ms-1"}>
          {isDownloading ? (progress ? formatSize(progress) : "Preparing…") : "Download"}
        </span>
      </button>
      <button
        className={`${btn} btn-outline-warning me-1`}
        onClick={() => onRestore(backup)}
        disabled={disabled}
        title="Restore"
      >
        <LuUndo2 aria-hidden="true" />
        <span className={block ? "ms-1" : "d-none d-xl-inline ms-1"}>Restore</span>
      </button>
      <button className={`${btn} btn-outline-danger`} onClick={() => onDelete(backup)} disabled={disabled} title="Delete">
        <LuTrash2 aria-hidden="true" />
        <span className={block ? "ms-1" : "visually-hidden"}>Delete</span>
      </button>
    </div>
  );
};

/** The collections inside a backup, each downloadable on its own */
const BackupFiles = ({ backup, onDownloadFile }) => (
  <ul className="list-group list-group-flush small">
    {backup.collections.map((c) => (
      <li key={c.file} className="list-group-item d-flex justify-content-between align-items-center px-2 py-1">
        <span className="text-break">
          <LuFileCode className="text-body-secondary me-2" aria-hidden="true" />
          {c.collection}
          {c.count != null && <span className="text-body-secondary ms-1">({c.count.toLocaleString()} docs)</span>}
        </span>
        <button
          className="btn btn-sm btn-link p-0 ms-2"
          onClick={() => onDownloadFile(c.file)}
          title={`Download ${c.collection} only`}
        >
          <LuDownload aria-hidden="true" />
        </button>
      </li>
    ))}
  </ul>
);

const SavedBackupsList = ({
  backups,
  loading,
  onRefresh,
  downloading,
  onDownloadZip,
  onDownloadFile,
  onRestore,
  onDelete,
  disableActions,
}) => {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);

  const counts = useMemo(() => {
    const result = { all: backups.length };
    for (const b of backups) result[b.type] = (result[b.type] || 0) + 1;
    return result;
  }, [backups]);

  const visible = filter === "all" ? backups : backups.filter((b) => b.type === filter);
  const totalSize = backups.reduce((sum, b) => sum + (b.sizeBytes || 0), 0);
  const latest = backups[0];
  const toggle = (folder) => setExpanded(expanded === folder ? null : folder);

  const actionProps = { downloading, onDownloadZip, onRestore, onDelete, disabled: disableActions };

  return (
    <div className="card mb-0">
      <div className="card-header">
        <div className="d-flex flex-wrap align-items-center">
          <h2 className="fs-6 fw-semibold mb-0 me-auto">
            Saved backups
          </h2>
          <button className="btn btn-sm btn-outline-secondary" onClick={onRefresh} disabled={loading} title="Refresh">
            <LuRefreshCw className={loading ? "spin" : ""} aria-hidden="true" />
            <span className="d-none d-sm-inline ms-1">Refresh</span>
          </button>
        </div>
      </div>

      <div className="card-body">
        {/* Summary */}
        <div className="row text-center mb-3">
          <div className="col-4">
            <div className="text-body-secondary small">Backups</div>
            <div className="h5 mb-0">{backups.length}</div>
          </div>
          <div className="col-4">
            <div className="text-body-secondary small">Total size</div>
            <div className="h5 mb-0">{formatSize(totalSize)}</div>
          </div>
          <div className="col-4">
            <div className="text-body-secondary small">Latest</div>
            <div className="h6 mb-0 mt-1" title={latest ? formatDate(latest.createdAt) : ""}>
              {latest ? timeAgo(latest.createdAt) : "—"}
            </div>
          </div>
        </div>

        {/* Type filter */}
        <div className="d-flex flex-wrap mb-3" role="group" aria-label="Filter by type">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={`btn btn-sm me-1 mb-1 ${filter === f.key ? "btn-secondary" : "btn-outline-secondary"}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              <span className={`badge rounded-pill ms-1 ${filter === f.key ? "text-bg-light" : "text-bg-secondary"}`}>
                {counts[f.key] || 0}
              </span>
            </button>
          ))}
        </div>

        {loading && backups.length === 0 ? (
          <p className="text-body-secondary text-center py-4 mb-0">
            <Spinner size="sm" className="me-2" aria-hidden="true" />Loading backups…
          </p>
        ) : visible.length === 0 ? (
          <div className="text-body-secondary text-center py-4">
            <LuFolderOpen className="fs-2 mb-2 d-block mx-auto" aria-hidden="true" />
            {backups.length === 0 ? "No saved backups yet." : "No backups of this type."}
          </div>
        ) : (
          <>
            {/* Desktop / tablet: table */}
            <div className="table-responsive d-none d-md-block">
              <table className="table table-sm table-hover mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 32 }}></th>
                    <th>Date</th>
                    <th>Type</th>
                    <th className="text-end">Collections</th>
                    <th className="text-end">Documents</th>
                    <th className="text-end">Size</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((backup) => (
                    <Fragment key={backup.folder}>
                      <tr>
                        <td className="align-middle">
                          <button
                            className="btn btn-sm btn-link p-0"
                            onClick={() => toggle(backup.folder)}
                            title="Show files"
                            aria-expanded={expanded === backup.folder}
                          >
                            {expanded === backup.folder ? <LuChevronDown aria-hidden="true" /> : <LuChevronRight aria-hidden="true" />}
                          </button>
                        </td>
                        <td className="align-middle" title={backup.folder}>
                          <div>{formatDate(backup.createdAt)}</div>
                          <small className="text-body-secondary">{timeAgo(backup.createdAt)}</small>
                        </td>
                        <td className="align-middle">
                          <TypeBadge type={backup.type} />
                        </td>
                        <td className="align-middle text-end">{backup.collections.length}</td>
                        <td className="align-middle text-end">{documentsText(backup)}</td>
                        <td className="align-middle text-end">{formatSize(backup.sizeBytes)}</td>
                        <td className="align-middle text-end">
                          <BackupActions backup={backup} {...actionProps} />
                        </td>
                      </tr>
                      {expanded === backup.folder && (
                        <tr>
                          <td></td>
                          <td colSpan={6} className="pt-0">
                            <BackupFiles backup={backup} onDownloadFile={onDownloadFile} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone: cards */}
            <div className="d-md-none">
              {visible.map((backup) => (
                <div key={backup.folder} className="border rounded p-2 mb-2">
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <div>
                      <div className="fw-bold">{formatDate(backup.createdAt)}</div>
                      <small className="text-body-secondary">{timeAgo(backup.createdAt)}</small>
                    </div>
                    <TypeBadge type={backup.type} />
                  </div>
                  <div className="d-flex justify-content-between small text-body-secondary mb-2">
                    <span>{backup.collections.length} collections</span>
                    <span>{documentsText(backup)} docs</span>
                    <span>{formatSize(backup.sizeBytes)}</span>
                  </div>
                  <BackupActions backup={backup} {...actionProps} block />
                  <button
                    className="btn btn-sm btn-link w-100 mt-1 p-0"
                    onClick={() => toggle(backup.folder)}
                    aria-expanded={expanded === backup.folder}
                  >
                    {expanded === backup.folder ? "Hide files" : "Show files"}
                    {expanded === backup.folder ? <LuChevronUp className="ms-1" aria-hidden="true" /> : <LuChevronDown className="ms-1" aria-hidden="true" />}
                  </button>
                  {expanded === backup.folder && (
                    <BackupFiles backup={backup} onDownloadFile={onDownloadFile} />
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SavedBackupsList;
