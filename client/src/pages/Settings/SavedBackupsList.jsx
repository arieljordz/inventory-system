import React, { Fragment, useMemo, useState } from "react";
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
    <span className={`badge ${badge.className}`}>
      <i className={`${badge.icon} mr-1`}></i>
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
        className={`${btn} btn-outline-success mr-1`}
        onClick={() => onDownloadZip(backup)}
        disabled={isDownloading}
        title="Download all files as a .zip"
      >
        <i className={`fas ${isDownloading ? "fa-spinner fa-spin" : "fa-file-archive"}`}></i>
        <span className={block ? "ml-1" : "d-none d-xl-inline ml-1"}>
          {isDownloading ? (progress ? formatSize(progress) : "Preparing…") : "Download"}
        </span>
      </button>
      <button
        className={`${btn} btn-outline-warning mr-1`}
        onClick={() => onRestore(backup)}
        disabled={disabled}
        title="Restore"
      >
        <i className="fas fa-undo-alt"></i>
        <span className={block ? "ml-1" : "d-none d-xl-inline ml-1"}>Restore</span>
      </button>
      <button className={`${btn} btn-outline-danger`} onClick={() => onDelete(backup)} disabled={disabled} title="Delete">
        <i className="fas fa-trash-alt"></i>
        <span className={block ? "ml-1" : "sr-only"}>Delete</span>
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
          <i className="far fa-file-code text-muted mr-2"></i>
          {c.collection}
          {c.count != null && <span className="text-muted ml-1">({c.count.toLocaleString()} docs)</span>}
        </span>
        <button
          className="btn btn-xs btn-link p-0 ml-2"
          onClick={() => onDownloadFile(c.file)}
          title={`Download ${c.collection} only`}
        >
          <i className="fas fa-download"></i>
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
    <div className="card card-outline card-secondary mb-0">
      <div className="card-header">
        <div className="d-flex flex-wrap align-items-center">
          <h3 className="card-title mb-0 mr-auto">
            <i className="fas fa-archive mr-2 text-secondary"></i>Saved Backups
          </h3>
          <button className="btn btn-sm btn-outline-secondary" onClick={onRefresh} disabled={loading} title="Refresh">
            <i className={`fas fa-sync-alt ${loading ? "fa-spin" : ""}`}></i>
            <span className="d-none d-sm-inline ml-1">Refresh</span>
          </button>
        </div>
      </div>

      <div className="card-body">
        {/* Summary */}
        <div className="row text-center mb-3">
          <div className="col-4">
            <div className="text-muted small">Backups</div>
            <div className="h5 mb-0">{backups.length}</div>
          </div>
          <div className="col-4">
            <div className="text-muted small">Total size</div>
            <div className="h5 mb-0">{formatSize(totalSize)}</div>
          </div>
          <div className="col-4">
            <div className="text-muted small">Latest</div>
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
              className={`btn btn-sm mr-1 mb-1 ${filter === f.key ? "btn-secondary" : "btn-outline-secondary"}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
              <span className={`badge ml-1 ${filter === f.key ? "badge-light" : "badge-secondary"}`}>
                {counts[f.key] || 0}
              </span>
            </button>
          ))}
        </div>

        {loading && backups.length === 0 ? (
          <p className="text-muted text-center py-4 mb-0">
            <i className="fas fa-spinner fa-spin mr-2"></i>Loading backups…
          </p>
        ) : visible.length === 0 ? (
          <div className="text-muted text-center py-4">
            <i className="far fa-folder-open fa-2x mb-2 d-block"></i>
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
                    <th className="text-right">Collections</th>
                    <th className="text-right">Documents</th>
                    <th className="text-right">Size</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((backup) => (
                    <Fragment key={backup.folder}>
                      <tr>
                        <td className="align-middle">
                          <button
                            className="btn btn-xs btn-link p-0"
                            onClick={() => toggle(backup.folder)}
                            title="Show files"
                            aria-expanded={expanded === backup.folder}
                          >
                            <i className={`fas fa-chevron-${expanded === backup.folder ? "down" : "right"}`}></i>
                          </button>
                        </td>
                        <td className="align-middle" title={backup.folder}>
                          <div>{formatDate(backup.createdAt)}</div>
                          <small className="text-muted">{timeAgo(backup.createdAt)}</small>
                        </td>
                        <td className="align-middle">
                          <TypeBadge type={backup.type} />
                        </td>
                        <td className="align-middle text-right">{backup.collections.length}</td>
                        <td className="align-middle text-right">{documentsText(backup)}</td>
                        <td className="align-middle text-right">{formatSize(backup.sizeBytes)}</td>
                        <td className="align-middle text-right">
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
                      <div className="font-weight-bold">{formatDate(backup.createdAt)}</div>
                      <small className="text-muted">{timeAgo(backup.createdAt)}</small>
                    </div>
                    <TypeBadge type={backup.type} />
                  </div>
                  <div className="d-flex justify-content-between small text-muted mb-2">
                    <span>{backup.collections.length} collections</span>
                    <span>{documentsText(backup)} docs</span>
                    <span>{formatSize(backup.sizeBytes)}</span>
                  </div>
                  <BackupActions backup={backup} {...actionProps} block />
                  <button
                    className="btn btn-sm btn-link btn-block mt-1 p-0"
                    onClick={() => toggle(backup.folder)}
                    aria-expanded={expanded === backup.folder}
                  >
                    {expanded === backup.folder ? "Hide files" : "Show files"}
                    <i className={`fas fa-chevron-${expanded === backup.folder ? "up" : "down"} ml-1`}></i>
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
