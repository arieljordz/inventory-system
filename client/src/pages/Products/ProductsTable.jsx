import React from "react";
import { LuPencil, LuTrash2 } from "react-icons/lu";
import { formatAmount, formatDate } from "../../utils/commonUtils";
import StatusBadge from "../../components/StatusBadge";
import QuantityBadge from "../../components/QuantityBadge";
import CopyToClipboardButton from "../../components/CopyToClipboardButton";
import DataTable from "../../components/ui/DataTable";
import RestockPopover from "../../components/ui/RestockPopover";
import RowMenu from "../../components/ui/RowMenu";

const productLabel = (p) => (p.variant ? `${p.name} (${p.variant})` : p.name);

const COLUMNS = [
  {
    key: "name",
    header: "Product",
    card: "title",
    render: (p) => (
      <div className="d-flex align-items-center gap-2 min-w-0">
        {p.image && (
          <img
            src={p.image}
            alt=""
            className="dt-thumb d-none d-md-block"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        )}
        <div className="min-w-0">
          <div className="d-flex align-items-start gap-1">
            <span className="fw-semibold text-truncate-2" title={p.name}>
              {p.name}
            </span>
            <CopyToClipboardButton text={p.name} tooltip="Copy product name" className="d-none d-md-inline" />
          </div>
          <div className="small text-body-secondary d-none d-md-block">
            <span className="font-monospace">{p.sku?.toUpperCase() || "—"}</span>
            <span className="d-xl-none">{[p.variant, p.shopName].filter(Boolean).map((v) => ` · ${v}`)}</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    key: "meta",
    header: "Details",
    table: false,
    card: "subtitle",
    render: (p) => [p.sku?.toUpperCase(), p.variant, p.shopName].filter(Boolean).join(" · "),
  },
  { key: "shopName", header: "Shop", width: 130, wideOnly: true, render: (p) => p.shopName || "—" },
  { key: "variant", header: "Variant", width: 120, wideOnly: true, render: (p) => p.variant || <span className="text-body-secondary">—</span> },
  {
    key: "quantity",
    header: "Stock",
    align: "end",
    width: 110,
    card: "field",
    render: (p) => <QuantityBadge quantity={p.quantity} unit={p.unit} />,
  },
  {
    key: "price",
    header: "Price",
    align: "end",
    width: 120,
    card: "field",
    render: (p) => <span className="tabular-nums">{formatAmount(p.price)}</span>,
  },
  { key: "status", header: "Status", width: 130, card: "badge", render: (p) => <StatusBadge status={p.status} /> },
  {
    key: "createdAt",
    header: "Added",
    width: 120,
    wideOnly: true,
    render: (p) => <span className="text-body-secondary small">{formatDate(p.createdAt)}</span>,
  },
];

const ProductsTable = ({ products, loading, density, onEdit, onDelete, onRestock }) => (
  <DataTable
    caption="Products"
    columns={COLUMNS}
    rows={products}
    loading={loading}
    density={density}
    emptyTitle="No products found"
    emptyHint="Try a different search, or add a product."
    actions={(p) => (
      <>
        <RestockPopover itemName={productLabel(p)} onSubmit={(qty, remarks) => onRestock(p, qty, remarks)} />
        <RowMenu
          label={`More actions for ${productLabel(p)}`}
          items={[
            { label: "Edit", icon: LuPencil, onClick: () => onEdit(p) },
            { label: "Delete", icon: LuTrash2, onClick: () => onDelete(p), danger: true },
          ]}
        />
      </>
    )}
  />
);

export default ProductsTable;
