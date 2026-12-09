import React from "react";
import { computeTotalPrice, formatAmount, formatDate } from "../../utils/commonUtils";
import StatusBadge from "../StatusBadge";
import CopyToClipboardButton from "../CopyToClipboardButton";

// Column definitions shared by the Orders and Sales lists.
// `product(o)` returns { name, variant } since the two APIs shape it differently.

const orderRef = (o) => o.orderNumber || o.platformOrderId;
const platformLabel = (p = "") => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();

export const orderColumns = (product) => [
  {
    key: "order",
    header: "Order",
    width: 220,
    render: (o) => (
      <div className="min-w-0">
        <div className="d-flex align-items-center gap-1">
          <span className="font-monospace small text-truncate" title={orderRef(o)}>
            {orderRef(o) || "—"}
          </span>
          {orderRef(o) && <CopyToClipboardButton text={orderRef(o)} tooltip="Copy order number" />}
        </div>
        {o.orderNumber && o.platformOrderId && o.platformOrderId !== o.orderNumber && (
          <div className="small text-body-secondary font-monospace text-truncate" title={o.platformOrderId}>
            {o.platformOrderId}
          </div>
        )}
      </div>
    ),
  },
  {
    key: "product",
    header: "Product",
    card: "title",
    render: (o) => {
      const { name, variant } = product(o);
      return (
        <div className="min-w-0">
          <span className="fw-semibold text-truncate-2" title={name}>
            {name || "—"}
          </span>
          {variant && <div className="small text-body-secondary">{variant}</div>}
        </div>
      );
    },
  },
  {
    key: "meta",
    header: "Details",
    table: false,
    card: "subtitle",
    render: (o) => [platformLabel(o.platform), orderRef(o), formatDate(o.orderDate ?? o.createdAt)].filter(Boolean).join(" · "),
  },
  { key: "platform", header: "Platform", width: 100, render: (o) => platformLabel(o.platform) || "—" },
  {
    key: "quantity",
    header: "Qty",
    align: "end",
    width: 70,
    card: "field",
    render: (o) => <span className="tabular-nums">{Number(o.quantity ?? 0).toLocaleString()}</span>,
  },
  {
    key: "total",
    header: "Total",
    align: "end",
    width: 120,
    card: "field",
    render: (o) => <span className="fw-semibold tabular-nums">{formatAmount(computeTotalPrice(o.quantity, o.price))}</span>,
  },
  {
    key: "date",
    header: "Date",
    width: 110,
    wideOnly: true,
    render: (o) => <span className="small text-body-secondary">{formatDate(o.orderDate ?? o.createdAt)}</span>,
  },
  { key: "status", header: "Status", width: 120, card: "badge", render: (o) => <StatusBadge status={o.status} /> },
];
