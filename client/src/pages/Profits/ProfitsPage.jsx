import React from "react";
import { LuReceipt, LuWallet, LuCoins, LuTrendingUp, LuEye } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import StatusBadge from "../../components/StatusBadge";
import CopyToClipboardButton from "../../components/CopyToClipboardButton";
import { formatAmount, formatDate } from "../../utils/commonUtils";
import { useProfitsData } from "../../hooks/useProfitsData";
import ProfitsModal from "./ProfitsModal";

const money = (key, header, tone) => ({
  key,
  header,
  align: "end",
  render: (r) => {
    const v = Number(r[key]) || 0;
    const t = tone === "profit" ? (v < 0 ? "text-danger" : "text-success") : "";
    return <span className={`tabular-nums fw-semibold ${t}`}>{formatAmount(v)}</span>;
  },
});

const ORDER_COLUMNS = [
  {
    key: "order",
    header: "Order",
    render: (o) => {
      const ref = o.orderNumber || o.platformOrderId;
      return (
        <span className="d-inline-flex align-items-center gap-1">
          <span className="font-monospace small">{ref || "—"}</span>
          {ref && <CopyToClipboardButton text={ref} tooltip="Copy order number" />}
        </span>
      );
    },
  },
  { key: "platform", header: "Platform", render: (o) => <span className="text-capitalize">{o.platform || "—"}</span> },
  money("totalOrderCost", "Cost"),
  money("totalOrderRevenue", "Revenue"),
  money("totalOrderProfit", "Profit", "profit"),
  { key: "date", header: "Date", render: (o) => <span className="small text-body-secondary">{formatDate(o.orderDate ?? o.createdAt)}</span> },
  { key: "status", header: "Status", render: (o) => <StatusBadge status={o.status} /> },
];

const WALKIN_COLUMNS = [
  { key: "buyerName", header: "Customer", render: (t) => <span className="fw-semibold">{t.buyerName || "Walk-in Customer"}</span> },
  { key: "paymentMethod", header: "Payment", render: (t) => t.paymentMethod || "—" },
  money("totalTransactionCost", "Cost"),
  money("totalTransactionRevenue", "Revenue"),
  money("totalTransactionProfit", "Profit", "profit"),
  { key: "date", header: "Date", render: (t) => <span className="small text-body-secondary">{formatDate(t.createdAt)}</span> },
];

const TABS = [
  ["platform-orders", "Platform orders"],
  ["walk-ins", "Walk-in sales"],
];

const ProfitsPage = () => {
  const p = useProfitsData(10);
  const [density, setDensity] = useTableDensity();
  const walkIn = p.activeTab === "walk-ins";
  const s = p.stats;

  return (
    <>
      <PageHeader title="Cost & profits" section="Insights" />

      <StatGrid
        loading={!s}
        stats={[
          { label: "Orders", value: (s?.overallOrders ?? 0).toLocaleString(), icon: LuReceipt },
          { label: "Total cost", value: formatAmount(s?.overallCost ?? 0), icon: LuWallet, tone: "danger" },
          { label: "Total revenue", value: formatAmount(s?.overallRevenue ?? 0), icon: LuCoins, tone: "info" },
          { label: "Total profit", value: formatAmount(s?.overallProfit ?? 0), icon: LuTrendingUp, tone: "success" },
        ]}
      />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={p.searchTerm}
          onSearch={p.setSearchTerm}
          placeholder={walkIn ? "Search by customer" : "Search by order number"}
          density={density}
          onDensity={setDensity}
        >
          <div className="btn-group seg-toggle" role="group" aria-label="Show">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn ${p.activeTab === key ? "btn-primary" : "btn-outline-secondary"}`}
                aria-pressed={p.activeTab === key}
                onClick={() => p.setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </TableToolbar>
        <DataTable
          key={p.activeTab}
          mobile="scroll"
          caption={walkIn ? "Walk-in sales with profit" : "Platform orders with profit"}
          columns={walkIn ? WALKIN_COLUMNS : ORDER_COLUMNS}
          rows={p.rows}
          loading={p.loading}
          density={density}
          emptyTitle={walkIn ? "No walk-in sales found" : "No orders found"}
          actions={(r) => (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary text-nowrap"
              aria-label={`View details of ${walkIn ? r.buyerName || "walk-in sale" : r.orderNumber || r.platformOrderId}`}
              onClick={() => p.openModal(r)}
            >
              <LuEye className="me-1" aria-hidden="true" /> Details
            </button>
          )}
        />
        <TablePagination
          page={p.currentPage}
          pageSize={p.itemsPerPage}
          total={p.totalItems}
          onPage={p.setCurrentPage}
          onPageSize={(n) => {
            p.setItemsPerPage(n);
            p.setCurrentPage(1);
          }}
          disabled={p.loading}
        />
      </div>

      <ProfitsModal selected={p.selected} walkIn={walkIn} onClose={p.closeModal} />
    </>
  );
};

export default ProfitsPage;
