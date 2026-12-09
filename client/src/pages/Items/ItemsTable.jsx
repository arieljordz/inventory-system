import React from "react";
import { LuPencil, LuTrash2 } from "react-icons/lu";
import { computeTotalPrice, formatAmount, formatDate } from "../../utils/commonUtils";
import StatusBadge from "../../components/StatusBadge";
import QuantityBadge from "../../components/QuantityBadge";
import CopyToClipboardButton from "../../components/CopyToClipboardButton";
import DataTable from "../../components/ui/DataTable";
import RestockPopover from "../../components/ui/RestockPopover";
import RowMenu from "../../components/ui/RowMenu";

const itemLabel = (i) => (i.variant ? `${i.name} (${i.variant})` : i.name);

const COLUMNS = [
  {
    key: "name",
    header: "Item",
    card: "title",
    render: (i) => (
      <div className="min-w-0">
        <div className="d-flex align-items-start gap-1">
          <span className="fw-semibold text-truncate-2" title={i.name}>
            {i.name}
          </span>
          <CopyToClipboardButton text={i.name} tooltip="Copy item name" className="d-none d-md-inline" />
        </div>
        <div className="small text-body-secondary d-none d-md-block">
          <span className="font-monospace">{i.sku?.toUpperCase() || "—"}</span>
          <span className="d-xl-none">{i.variant ? ` · ${i.variant}` : ""}</span>
        </div>
      </div>
    ),
  },
  {
    key: "meta",
    header: "Details",
    table: false,
    card: "subtitle",
    render: (i) => [i.sku?.toUpperCase(), i.variant, i.supplier].filter(Boolean).join(" · "),
  },
  { key: "variant", header: "Variant", width: 120, wideOnly: true, render: (i) => i.variant || <span className="text-body-secondary">—</span> },
  {
    key: "quantity",
    header: "Stock",
    align: "end",
    width: 110,
    card: "field",
    render: (i) => <QuantityBadge quantity={i.quantity} unit={i.unit} />,
  },
  { key: "price", header: "Cost", align: "end", width: 110, card: "field", render: (i) => <span className="tabular-nums">{formatAmount(i.price)}</span> },
  {
    key: "retailPrice",
    header: "Retail",
    align: "end",
    width: 110,
    card: "field",
    render: (i) => <span className="tabular-nums">{formatAmount(i.retailPrice)}</span>,
  },
  {
    key: "total",
    header: "Stock value",
    align: "end",
    width: 130,
    wideOnly: true,
    render: (i) => <span className="tabular-nums">{formatAmount(computeTotalPrice(i.quantity, i.price))}</span>,
  },
  { key: "status", header: "Status", width: 130, card: "badge", render: (i) => <StatusBadge status={i.status} /> },
  {
    key: "createdAt",
    header: "Added",
    width: 120,
    wideOnly: true,
    render: (i) => <span className="text-body-secondary small">{formatDate(i.createdAt)}</span>,
  },
];

const ItemsTable = ({ items, loading, density, onEdit, onDelete, onRestock }) => (
  <DataTable
    caption="Items"
    columns={COLUMNS}
    rows={items}
    loading={loading}
    density={density}
    emptyTitle="No items found"
    emptyHint="Try a different search, or add an item."
    actions={(i) => (
      <>
        <RestockPopover itemName={itemLabel(i)} onSubmit={(qty, remarks) => onRestock(i, qty, remarks)} />
        <RowMenu
          label={`More actions for ${itemLabel(i)}`}
          items={[
            { label: "Edit", icon: LuPencil, onClick: () => onEdit(i) },
            { label: "Delete", icon: LuTrash2, onClick: () => onDelete(i), danger: true },
          ]}
        />
      </>
    )}
  />
);

export default ItemsTable;
