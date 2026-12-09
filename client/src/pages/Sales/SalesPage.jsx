import React, { useState } from "react";
import { toast } from "react-toastify";
import { LuFileUp, LuUndo2, LuCoins, LuReceipt, LuCircleCheck, LuCircleX } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import ImportDialog from "../../components/ui/ImportDialog";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import { orderColumns } from "../../components/ui/OrderColumns";
import PaymentBadge from "../../components/PaymentBadge";
import { formatAmount } from "../../utils/commonUtils";
import { importHandlers } from "../../utils/importSalesUtils";
import ImportResultsDialog from "../../components/ui/ImportResultsDialog";
import { toProperCase } from "../../utils/commonUtils";
import { useSalesData } from "../../hooks/useSalesData";

const COLUMNS = [
  ...orderColumns((o) => ({ name: o.product?.name, variant: o.product?.variant })),
  { key: "paid", header: "Payment", width: 100, card: "badge", render: (o) => <PaymentBadge status={o.isPaid} /> },
];

const IMPORTS = {
  sales: {
    title: "Import sales",
    description: "Upload the platform's completed-orders export to record sales and payments.",
    noun: "sales",
  },
  returned: {
    title: "Import returns",
    description: "Upload the platform's returns export. Matching orders are marked as returned and unpaid.",
    noun: "returns",
  },
};

const SalesPage = () => {
  const {
    orders,
    stats,
    loading,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    totalItems,
    fetchSales,
    fetchStats,
  } = useSalesData(10);
  const [density, setDensity] = useTableDensity();
  const [importType, setImportType] = useState(null);
  const [results, setResults] = useState(null);

  const handleImport = async (file, platform) => {
    const handler = importHandlers[importType];
    const formData = new FormData();
    formData.append("platform", platform);
    formData.append("file", file);
    try {
      const res = await handler.api(formData);
      const rows = handler.toRows(res.data?.details);
      if (rows.length) setResults({ title: `${toProperCase(platform)} ${IMPORTS[importType].noun} import`, rows });
      else toast.success(handler.successMessage);
      fetchSales();
      fetchStats();
    } catch (err) {
      console.error(`${importType} import failed:`, err);
      toast.error(err.response?.data?.message || `Failed to import ${IMPORTS[importType].noun}.`);
      throw err;
    }
  };

  const n = (v) => (v ?? 0).toLocaleString();

  return (
    <>
      <PageHeader
        title="Sales"
        section="Transactions"
        actions={
          <>
            <button type="button" className="btn btn-outline-secondary" onClick={() => setImportType("returned")}>
              <LuUndo2 className="me-1" aria-hidden="true" /> Import returns
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setImportType("sales")}>
              <LuFileUp className="me-1" aria-hidden="true" /> Import sales
            </button>
          </>
        }
      />

      <StatGrid
        stats={[
          { label: "Sales this month", value: formatAmount(stats.totalSales ?? 0), icon: LuCoins, tone: "success" },
          { label: "Orders this month", value: n(stats.totalOrders), icon: LuReceipt },
          { label: "Paid orders", value: n(stats.paidOrders), icon: LuCircleCheck, tone: "info" },
          { label: "Unpaid orders", value: n(stats.unpaidOrders), icon: LuCircleX, tone: "danger" },
        ]}
      />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={searchTerm}
          onSearch={setSearchTerm}
          placeholder="Search by order number or product"
          density={density}
          onDensity={setDensity}
        />
        <DataTable
          caption="Sales orders"
          columns={COLUMNS}
          rows={orders}
          loading={loading}
          density={density}
          emptyTitle="No sales found"
          emptyHint="Import a sales export to see orders here."
        />
        <TablePagination
          page={currentPage}
          pageSize={itemsPerPage}
          total={totalItems}
          onPage={setCurrentPage}
          onPageSize={(n) => {
            setItemsPerPage(n);
            setCurrentPage(1);
          }}
          disabled={loading}
        />
      </div>

      <ImportDialog
        show={!!importType}
        onClose={() => setImportType(null)}
        title={IMPORTS[importType]?.title}
        description={IMPORTS[importType]?.description}
        onImport={handleImport}
      />
      <ImportResultsDialog results={results} onClose={() => setResults(null)} />
    </>
  );
};

export default SalesPage;
