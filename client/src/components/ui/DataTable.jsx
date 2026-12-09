import React, { useState } from "react";
import { Form } from "react-bootstrap";
import { LuSearch, LuX, LuChevronLeft, LuChevronRight, LuInbox } from "react-icons/lu";

const DENSITY_KEY = "tableDensity";

// Comfortable / compact rows, remembered per browser
export const useTableDensity = () => {
  const [density, setDensity] = useState(() => localStorage.getItem(DENSITY_KEY) || "comfortable");
  const update = (value) => {
    localStorage.setItem(DENSITY_KEY, value);
    setDensity(value);
  };
  return [density, update];
};

const cellAlign = (align) => (align === "end" ? "text-end" : align === "center" ? "text-center" : "");
const cellClass = (c) => [cellAlign(c.align), c.wideOnly ? "dt-col-wide" : "", c.wrap ? "dt-wrap" : ""].filter(Boolean).join(" ");

/** Search box, extra filters and the density switch above a table. */
export const TableToolbar = ({ search, onSearch, placeholder = "Search…", density, onDensity, children }) => (
  <div className="dt-toolbar">
    {onSearch && (
      <label className="dt-search">
        <LuSearch aria-hidden="true" />
        <input
          type="search"
          className="form-control"
          value={search}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => onSearch(e.target.value)}
        />
        {search && (
          <button type="button" className="dt-search-clear" aria-label="Clear search" onClick={() => onSearch("")}>
            <LuX aria-hidden="true" />
          </button>
        )}
      </label>
    )}
    {children}
    {onDensity && (
      <div className="btn-group btn-group-sm ms-auto d-none d-md-inline-flex" role="group" aria-label="Row density">
        {["comfortable", "compact"].map((d) => (
          <button
            key={d}
            type="button"
            className={`btn ${density === d ? "btn-secondary" : "btn-outline-secondary"} text-capitalize`}
            aria-pressed={density === d}
            onClick={() => onDensity(d)}
          >
            {d}
          </button>
        ))}
      </div>
    )}
  </div>
);

/** "Showing 1–10 of 248", page size, previous / next. */
export const TablePagination = ({ page, pageSize, total, onPage, onPageSize, pageSizes = [10, 20, 50, 100], disabled }) => {
  const pages = Math.max(Math.ceil(total / pageSize), 1);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="dt-footer">
      <span className="text-body-secondary">
        {total === 0 ? "No results" : `Showing ${from}–${to} of ${total.toLocaleString()}`}
      </span>
      <div className="d-flex align-items-center gap-2 ms-auto">
        {onPageSize && (
          <Form.Select
            size="sm"
            className="w-auto"
            aria-label="Rows per page"
            value={pageSize}
            disabled={disabled}
            onChange={(e) => onPageSize(Number(e.target.value))}
          >
            {pageSizes.map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </Form.Select>
        )}
        <span className="small text-body-secondary text-nowrap">
          {page} / {pages}
        </span>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm dt-page-btn"
          aria-label="Previous page"
          disabled={disabled || page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <LuChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm dt-page-btn"
          aria-label="Next page"
          disabled={disabled || page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <LuChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/**
 * columns: [{ key, header, render(row), align: "end"|"center", width,
 *   wideOnly: hide below 1200px, wrap: let text wrap in scroll mode,
 *   card: "title" | "subtitle" | "badge" | "field" | false, table: false to show on cards only }]
 * mobile: "cards" (stacked cards below 768px) or "scroll" (sideways scroll,
 * first column pinned).
 */
const DataTable = ({
  columns,
  rows = [],
  rowKey = "_id",
  loading = false,
  density = "comfortable",
  mobile = "cards",
  actions,
  emptyTitle = "Nothing here yet",
  emptyHint,
  caption,
  skeletonRows = 5,
}) => {
  const value = (col, row) => (col.render ? col.render(row) : row[col.key]);
  const tableCols = columns.filter((c) => c.table !== false);
  const isEmpty = !loading && rows.length === 0;

  const empty = (
    <div className="dt-empty">
      <LuInbox aria-hidden="true" />
      <strong>{emptyTitle}</strong>
      {emptyHint && <span>{emptyHint}</span>}
    </div>
  );

  const table = (
    <div className={`table-responsive ${mobile === "cards" ? "d-none d-md-block" : "dt-scroll"}`}>
      <table className={`table table-hover align-middle mb-0 ${density === "compact" ? "table-sm" : ""}`}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {tableCols.map((c) => (
              <th key={c.key} scope="col" className={cellClass(c)} style={c.width ? { width: c.width } : undefined}>
                {c.header}
              </th>
            ))}
            {actions && (
              <th scope="col" className="text-end">
                <span className="visually-hidden">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: skeletonRows }, (_, i) => (
              <tr key={`sk-${i}`} className="placeholder-glow" aria-hidden="true">
                {tableCols.map((c) => (
                  <td key={c.key} className={cellClass(c)}>
                    <span className="placeholder col-8 rounded" />
                  </td>
                ))}
                {actions && <td />}
              </tr>
            ))}
          {!loading &&
            rows.map((row) => (
              <tr key={row[rowKey]}>
                {tableCols.map((c) => (
                  <td key={c.key} className={cellClass(c)}>
                    {value(c, row)}
                  </td>
                ))}
                {actions && (
                  <td className="text-end">
                    <div className="dt-actions">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
        </tbody>
      </table>
      {isEmpty && empty}
    </div>
  );

  if (mobile !== "cards") return <div aria-busy={loading}>{table}</div>;

  const pick = (kind) => columns.filter((c) => c.card === kind);
  const [titleCol] = pick("title");

  return (
    <div aria-busy={loading}>
      {table}
      <div className="dt-cards d-md-none">
        {loading &&
          Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="dt-card placeholder-glow" aria-hidden="true">
              <span className="placeholder col-7 rounded mb-2" />
              <span className="placeholder col-4 rounded" />
            </div>
          ))}
        {!loading &&
          rows.map((row) => (
            <article key={row[rowKey]} className="dt-card">
              <div className="dt-card-head">
                <div className="min-w-0 flex-grow-1">
                  {titleCol && <div className="dt-card-title">{value(titleCol, row)}</div>}
                  {pick("subtitle").map((c) => (
                    <div key={c.key} className="dt-card-sub">
                      {value(c, row)}
                    </div>
                  ))}
                </div>
                {pick("badge").map((c) => (
                  <div key={c.key} className="flex-shrink-0">
                    {value(c, row)}
                  </div>
                ))}
              </div>
              <div className="dt-card-foot">
                <dl className="dt-card-fields">
                  {pick("field").map((c) => (
                    <div key={c.key}>
                      <dt>{c.header}</dt>
                      <dd>{value(c, row)}</dd>
                    </div>
                  ))}
                </dl>
                {actions && <div className="dt-actions">{actions(row)}</div>}
              </div>
            </article>
          ))}
        {isEmpty && empty}
      </div>
    </div>
  );
};

export default DataTable;
