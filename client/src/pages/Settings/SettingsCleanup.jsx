import React, { useState, useEffect, Fragment } from "react";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { useSpinner } from "../../context/SpinnerContext";
import PaginationControls from "../../components/PaginationControls";
import {
  getCollections,
  getCleanupDateFields,
  previewCleanup,
  executeCleanup,
} from "../../services/settingsService";

const PAGE_SIZE = 20;
const OBJECT_ID = /^[a-f\d]{24}$/i;

// Fields worth showing as columns, when a collection has them
const USEFUL_FIELDS = [
  "name", "platformOrderId", "orderNumber", "action", "description", "status",
  "sku", "buyerName", "email", "type", "movementType", "quantity", "collectionName",
  "platform", "totalAmount", "price", "key", "reference",
];

const escapeHtml = (text = "") =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const errorMessage = (err, fallback) =>
  err.response?.data?.error || err.response?.data?.message || fallback;

const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

const describe = (c) =>
  c.method === "id"
    ? `_id = ${c.documentId}`
    : `${c.dateField} from ${c.startDate} to ${c.endDate}`;

const truncate = (value, max = 60) => {
  const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "—");
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

// Pick table columns: _id, date fields, then up to 4 useful scalar fields
const pickColumns = (records, dateField) => {
  const keys = new Set(records.flatMap((r) => Object.keys(r)));
  const dates = [dateField, "createdAt", "updatedAt"].filter((f, i, a) => f && keys.has(f) && a.indexOf(f) === i);
  const isScalar = (k) => records.some((r) => r[k] !== null && typeof r[k] !== "object");
  const useful = USEFUL_FIELDS.filter((k) => keys.has(k) && isScalar(k));
  const others = [...keys].filter((k) => k !== "_id" && k !== "__v" && !dates.includes(k) && !useful.includes(k) && isScalar(k));
  return { dates, fields: [...useful, ...others].slice(0, 4) };
};

const SettingsCleanup = () => {
  const { showSpinner, hideSpinner } = useSpinner();

  // Criteria form
  const [collections, setCollections] = useState([]);
  const [collection, setCollection] = useState("");
  const [method, setMethod] = useState("date");
  const [dateFields, setDateFields] = useState([]);
  const [dateFieldsLoading, setDateFieldsLoading] = useState(false);
  const [dateField, setDateField] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [documentId, setDocumentId] = useState("");

  // Preview state (criteria are frozen at preview time; cleanup uses these)
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    getCollections()
      .then((res) => setCollections(res.data))
      .catch((err) => toast.error(errorMessage(err, "Failed to load collections")));
  }, []);

  // Load date fields whenever the collection changes
  useEffect(() => {
    setDateFields([]);
    setDateField("");
    if (!collection) return;

    let cancelled = false;
    setDateFieldsLoading(true);
    getCleanupDateFields(collection)
      .then((res) => {
        if (cancelled) return;
        setDateFields(res.data);
        setDateField(res.data[0] || "");
        if (res.data.length === 0) setMethod("id");
      })
      .catch((err) => !cancelled && toast.error(errorMessage(err, "Failed to load date fields")))
      .finally(() => !cancelled && setDateFieldsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [collection]);

  // Any change to the criteria invalidates the current preview
  useEffect(() => {
    setPreview(null);
    setExpanded(null);
  }, [collection, method, dateField, startDate, endDate, documentId]);

  // Client-side validation (the server validates again)
  const validationError = (() => {
    if (!collection) return "Select a collection";
    if (method === "date") {
      if (dateFields.length === 0) return "This collection has no date fields; use Document ID";
      if (!dateField) return "Select a date field";
      if (!startDate || !endDate) return "Select a start and end date";
      if (endDate < startDate) return "End date cannot be earlier than start date";
    } else if (!OBJECT_ID.test(documentId.trim())) {
      return "Enter a valid 24-character MongoDB ObjectId";
    }
    return null;
  })();

  const currentCriteria = () =>
    method === "date"
      ? { collection, method, dateField, startDate, endDate }
      : { collection, method, documentId: documentId.trim() };

  // Read-only: count + one page of matching records
  const runPreview = async (criteria, page = 1) => {
    try {
      setPreviewLoading(true);
      const { data } = await previewCleanup(criteria, page, PAGE_SIZE);
      setPreview(data);
      setExpanded(null);
      return data;
    } catch (err) {
      toast.error(errorMessage(err, "Preview failed"));
      return null;
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSelectFirst = () => {
    if (validationError) {
      toast.error(validationError);
      return;
    }
    runPreview(currentCriteria(), 1);
  };

  const handleExecute = async () => {
    if (!preview?.previewToken || preview.totalCount === 0) return;
    const { criteria, totalCount } = preview;

    const confirm = await Swal.fire({
      icon: "warning",
      title: "Permanently delete records?",
      html: `
        <table class="table table-sm text-left mb-3">
          <tr><th>Collection</th><td><code>${escapeHtml(criteria.collection)}</code></td></tr>
          <tr><th>Filter</th><td>${escapeHtml(describe(criteria))}</td></tr>
          <tr><th>Records</th><td><strong class="text-danger">${totalCount.toLocaleString()}</strong></td></tr>
        </table>
        <p class="mb-1">This <strong>cannot be undone</strong>. Consider taking a backup in <em>System Backups</em> first.</p>
        <p class="mt-3 mb-0">Type <strong>DELETE</strong> to confirm.</p>`,
      input: "text",
      inputPlaceholder: "DELETE",
      showCancelButton: true,
      confirmButtonText: `Delete ${totalCount.toLocaleString()} record(s)`,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#6c757d",
      inputValidator: (value) => (value !== "DELETE" ? "Type DELETE to confirm" : undefined),
    });
    if (!confirm.isConfirmed) return;

    try {
      showSpinner();
      const { data } = await executeCleanup(criteria, preview);
      await Swal.fire({
        icon: "success",
        title: "Cleanup completed",
        html: `Deleted <strong>${data.deletedCount.toLocaleString()}</strong> record(s) from <code>${escapeHtml(criteria.collection)}</code>.`,
      });
    } catch (err) {
      const status = err.response?.status;
      toast.error(errorMessage(err, "Cleanup failed"));
      if (status !== 409) return;
    } finally {
      hideSpinner();
    }
    // Refresh with the same criteria (should now show 0, or the new state after a 409)
    runPreview(criteria, 1);
  };

  const columns = preview ? pickColumns(preview.records, preview.criteria.dateField) : null;
  const colCount = columns ? 3 + columns.dates.length + columns.fields.length : 0;

  return (
    <>
      {/* Step 1: criteria */}
      <div className="card p-3">
        <h5 className="mb-1">Data Cleanup</h5>
        <p className="text-muted mb-3">
          Delete records from a collection by date range or document ID. Nothing is deleted until you
          preview the matching records with <strong>Select First</strong> and confirm.
        </p>

        <div className="row">
          <div className="col-md-4 form-group">
            <label htmlFor="cleanup-collection">Collection</label>
            <select
              id="cleanup-collection"
              className="form-control"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
            >
              <option value="">Select a collection…</option>
              {collections.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {collection && (
            <div className="col-md-8 form-group">
              <label className="d-block">Cleanup method</label>
              <div className="btn-group btn-group-toggle" role="group" aria-label="Cleanup method">
                <button
                  type="button"
                  className={`btn btn-sm ${method === "date" ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setMethod("date")}
                  disabled={!dateFieldsLoading && dateFields.length === 0}
                  title={dateFields.length === 0 ? "No date fields in this collection" : ""}
                >
                  <i className="far fa-calendar-alt mr-1"></i> Date Range
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${method === "id" ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setMethod("id")}
                >
                  <i className="fas fa-fingerprint mr-1"></i> Document ID
                </button>
              </div>
              {!dateFieldsLoading && dateFields.length === 0 && (
                <small className="form-text text-muted">
                  No date fields found in this collection, so only Document ID is available.
                </small>
              )}
            </div>
          )}
        </div>

        {collection && method === "date" && dateFields.length > 0 && (
          <div className="row">
            <div className="col-md-4 form-group">
              <label htmlFor="cleanup-date-field">Date field</label>
              <select
                id="cleanup-date-field"
                className="form-control"
                value={dateField}
                onChange={(e) => setDateField(e.target.value)}
              >
                {dateFields.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4 form-group">
              <label htmlFor="cleanup-start">Start date</label>
              <input
                id="cleanup-start"
                type="date"
                className="form-control"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="col-md-4 form-group">
              <label htmlFor="cleanup-end">End date</label>
              <input
                id="cleanup-end"
                type="date"
                className={`form-control ${startDate && endDate && endDate < startDate ? "is-invalid" : ""}`}
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
              <div className="invalid-feedback">End date cannot be earlier than start date.</div>
            </div>
            <div className="col-12">
              <small className="text-muted d-block mb-2">
                Both dates are included (whole days, Philippine time).
              </small>
            </div>
          </div>
        )}

        {collection && method === "id" && (
          <div className="row">
            <div className="col-md-6 form-group">
              <label htmlFor="cleanup-id">Document ID (_id)</label>
              <input
                id="cleanup-id"
                type="text"
                className={`form-control text-monospace ${documentId && !OBJECT_ID.test(documentId.trim()) ? "is-invalid" : ""}`}
                placeholder="e.g. 64b7f2c9a1e4c2d3f5a6b7c8"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                maxLength={30}
              />
              <div className="invalid-feedback">A MongoDB ObjectId is 24 hexadecimal characters.</div>
            </div>
          </div>
        )}

        <div>
          <button
            className="btn btn-info"
            onClick={handleSelectFirst}
            disabled={!!validationError || previewLoading}
            title={validationError || "Preview matching records (read-only)"}
          >
            <i className={`fas ${previewLoading ? "fa-spinner fa-spin" : "fa-search"} mr-2`}></i>
            Select First
          </button>
          {validationError && collection && (
            <small className="text-muted ml-2">{validationError}</small>
          )}
        </div>
      </div>

      {/* Step 2: preview (read-only) */}
      {preview && (
        <div className="card card-outline card-info">
          <div className="card-header d-flex flex-wrap align-items-center">
            <h3 className="card-title mb-0 mr-3">
              <i className="fas fa-eye mr-2"></i>Preview <small className="text-muted">— read-only, nothing deleted</small>
            </h3>
            <span className={`badge ${preview.totalCount ? "badge-warning" : "badge-secondary"} mr-2`}>
              {preview.totalCount.toLocaleString()} matching record(s)
            </span>
            <small className="text-muted">
              <code>{preview.criteria.collection}</code> where {describe(preview.criteria)}
            </small>
          </div>

          <div className="card-body p-0">
            {preview.totalCount === 0 ? (
              <p className="text-muted p-3 mb-0">No records match these criteria.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm table-hover mb-0">
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>#</th>
                      <th>_id</th>
                      {columns.dates.map((d) => (
                        <th key={d}>
                          {d}
                          {d === preview.criteria.dateField && (
                            <i className="fas fa-filter text-info ml-1" title="Filtered by this field"></i>
                          )}
                        </th>
                      ))}
                      {columns.fields.map((f) => (
                        <th key={f}>{f}</th>
                      ))}
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.records.map((record, i) => (
                      <Fragment key={record._id ?? i}>
                        <tr>
                          <td className="text-muted">{(preview.page - 1) * preview.pageSize + i + 1}</td>
                          <td>
                            <code>{String(record._id)}</code>
                          </td>
                          {columns.dates.map((d) => (
                            <td
                              key={d}
                              className={`text-nowrap ${d === preview.criteria.dateField ? "font-weight-bold" : ""}`}
                            >
                              {formatDateTime(record[d])}
                            </td>
                          ))}
                          {columns.fields.map((f) => (
                            <td key={f} title={typeof record[f] === "string" ? record[f] : undefined}>
                              {truncate(record[f], 40)}
                            </td>
                          ))}
                          <td className="text-right">
                            <button
                              className="btn btn-xs btn-outline-secondary"
                              onClick={() => setExpanded(expanded === i ? null : i)}
                              title="View full record"
                            >
                              <i className={`fas ${expanded === i ? "fa-chevron-up" : "fa-code"}`}></i>
                            </button>
                          </td>
                        </tr>
                        {expanded === i && (
                          <tr>
                            <td colSpan={colCount}>
                              <pre className="mb-0 small" style={{ maxHeight: 320, overflow: "auto" }}>
                                {JSON.stringify(record, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {preview.totalCount > preview.pageSize && (
            <div className="card-footer">
              <PaginationControls
                currentPage={preview.page}
                totalItems={preview.totalCount}
                itemsPerPage={preview.pageSize}
                onPageChange={(page) => runPreview(preview.criteria, page)}
                disabled={previewLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* Step 3: cleanup (destructive) */}
      {preview && preview.totalCount > 0 && (
        <div className="card card-outline card-danger">
          <div className="card-body d-flex flex-wrap align-items-center justify-content-between">
            <div className="mr-3">
              <h5 className="text-danger mb-1">
                <i className="fas fa-exclamation-triangle mr-2"></i>Execute Cleanup
              </h5>
              <p className="mb-0 text-muted">
                Permanently deletes the <strong>{preview.totalCount.toLocaleString()}</strong> record(s) shown
                above, and only those. If the data changes or this preview is older than 15 minutes,
                you'll be asked to run Select First again.
              </p>
            </div>
            <button className="btn btn-danger mt-2 mt-md-0" onClick={handleExecute} disabled={previewLoading}>
              <i className="fas fa-trash-alt mr-2"></i>
              Delete {preview.totalCount.toLocaleString()} Record(s)
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default SettingsCleanup;
