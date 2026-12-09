import React from "react";
import { LuSlidersHorizontal } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import CopyToClipboardButton from "../../components/CopyToClipboardButton";
import { formatAmount } from "../../utils/commonUtils";
import { useAdjustmentsData } from "../../hooks/useAdjustmentsData";
import AdjustmentsModal from "./AdjustmentsModal";

const columns = (tab) => [
  {
    key: "name",
    header: tab === "products" ? "Product" : "Item",
    card: "title",
    render: (r) => (
      <div className="min-w-0">
        <div className="d-flex align-items-start gap-1">
          <span className="fw-semibold text-truncate-2" title={r.name}>
            {r.name}
          </span>
          <CopyToClipboardButton text={r.name} tooltip="Copy name" className="d-none d-md-inline" />
        </div>
        <div className="small text-body-secondary font-monospace d-none d-md-block">{r.sku?.toUpperCase() || "—"}</div>
      </div>
    ),
  },
  {
    key: "meta",
    header: "Details",
    table: false,
    card: "subtitle",
    render: (r) => [r.sku?.toUpperCase(), r.variant, r.shopName].filter(Boolean).join(" · "),
  },
  ...(tab === "products" ? [{ key: "shopName", header: "Shop", width: 140, render: (r) => r.shopName || "—" }] : []),
  { key: "variant", header: "Variant", width: 140, render: (r) => r.variant || <span className="text-body-secondary">—</span> },
  {
    key: "price",
    header: "Price",
    align: "end",
    width: 130,
    card: "field",
    render: (r) => <span className="fw-semibold tabular-nums">{formatAmount(r.price)}</span>,
  },
];

const TABS = [
  ["products", "Products"],
  ["items", "Items"],
];

const AdjustmentsPage = () => {
  const a = useAdjustmentsData(10);
  const [density, setDensity] = useTableDensity();
  const kind = a.activeTab === "products" ? "Product" : "Item";

  return (
    <>
      <PageHeader title="Price adjustments" section="Inventory" />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={a.searchTerm}
          onSearch={a.setSearchTerm}
          placeholder={`Search ${a.activeTab} by name or SKU`}
          density={density}
          onDensity={setDensity}
        >
          <div className="btn-group seg-toggle" role="group" aria-label="Show">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn ${a.activeTab === key ? "btn-primary" : "btn-outline-secondary"}`}
                aria-pressed={a.activeTab === key}
                onClick={() => a.setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </TableToolbar>
        <DataTable
          key={a.activeTab}
          caption={a.activeTab === "products" ? "Products" : "Items"}
          columns={columns(a.activeTab)}
          rows={a.rows}
          loading={a.loading}
          density={density}
          emptyTitle={`No ${a.activeTab} found`}
          emptyHint="Try a different search."
          actions={(r) => (
            <button
              type="button"
              className="btn btn-sm btn-outline-primary text-nowrap"
              aria-label={`Adjust price of ${r.variant ? `${r.name} (${r.variant})` : r.name}`}
              onClick={() => a.openModal(r)}
            >
              <LuSlidersHorizontal className="me-1" aria-hidden="true" /> Adjust
            </button>
          )}
        />
        <TablePagination
          page={a.currentPage}
          pageSize={a.itemsPerPage}
          total={a.totalItems}
          onPage={a.setCurrentPage}
          onPageSize={(n) => {
            a.setItemsPerPage(n);
            a.setCurrentPage(1);
          }}
          disabled={a.loading}
        />
      </div>

      <AdjustmentsModal
        selected={a.selected}
        kind={kind}
        adjustment={a.adjustment}
        onChange={a.handleChange}
        onApply={a.handleApply}
        onClose={a.closeModal}
        history={a.history}
        saving={a.saving}
      />
    </>
  );
};

export default AdjustmentsPage;
