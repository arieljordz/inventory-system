import React, { useState } from "react";
import { toast } from "react-toastify";
import { LuFileUp, LuShoppingBag, LuStore } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import ImportDialog from "../../components/ui/ImportDialog";
import DataTable, { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import { orderColumns } from "../../components/ui/OrderColumns";
import { useOrdersData } from "../../hooks/useOrdersData";
import { importOrdersByPlatform } from "../../services/orderService";
import { showOrderImportResults } from "../../utils/importOrdersUtils";

const COLUMNS = orderColumns((o) => ({ name: o.productName, variant: o.productVariant }));

const OrderPage = () => {
  const {
    orders,
    loading,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    totalItems,
    fetchOrders,
    fetchOrderStats,
    stats,
  } = useOrdersData(10);
  const [density, setDensity] = useTableDensity();
  const [importOpen, setImportOpen] = useState(false);

  const handleImport = async (file, platform) => {
    const formData = new FormData();
    formData.append("platform", platform);
    formData.append("file", file);
    try {
      const res = await importOrdersByPlatform(formData);
      if (res.data?.details) showOrderImportResults(res.data.details, platform);
      fetchOrders();
      fetchOrderStats();
    } catch (err) {
      console.error("Import failed:", err);
      toast.error(err.response?.data?.message || "Failed to import orders.");
      throw err;
    }
  };

  const n = (v) => (v ?? 0).toLocaleString();

  return (
    <>
      <PageHeader
        title="Orders"
        section="Transactions"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setImportOpen(true)}>
            <LuFileUp className="me-1" aria-hidden="true" /> Import orders
          </button>
        }
      />

      <StatGrid
        stats={[
          { label: "All orders", value: n(stats.overall), icon: LuShoppingBag },
          { label: "Shopee", value: n(stats.shopee), icon: LuStore, tone: "warning" },
          { label: "TikTok", value: n(stats.tiktok), icon: LuStore, tone: "info" },
          { label: "Lazada", value: n(stats.lazada), icon: LuStore, tone: "success" },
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
          caption="Imported orders"
          columns={COLUMNS}
          rows={orders}
          loading={loading}
          density={density}
          emptyTitle="No orders found"
          emptyHint="Import a platform export to see orders here."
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
        show={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import orders"
        description="Upload the order export from the platform. Orders already in the system are skipped."
        onImport={handleImport}
      />
    </>
  );
};

export default OrderPage;
