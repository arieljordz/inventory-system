import React from "react";
import { toast } from "react-toastify";
import { LuPlus, LuPackage, LuBoxes, LuArrowDownToLine, LuArrowUpFromLine } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import ProductsTable from "./ProductsTable";
import ProductsModal from "./ProductsModal";
import { useProductsData } from "../../hooks/useProductsData";
import { useProductModal } from "../../hooks/useProductModal";
import { useConfirmDelete } from "../../hooks/useConfirmDelete";
import { deleteProduct, restockProduct } from "../../services/productService";

const ProductsPage = () => {
  const {
    products,
    loading,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    totalItems,
    fetchProducts,
    fetchProductStats,
    stats,
  } = useProductsData(10);

  const productModal = useProductModal(fetchProducts);
  const confirmDelete = useConfirmDelete();
  const [density, setDensity] = useTableDensity();

  const handleRestock = async (product, quantity, remarks) => {
    try {
      await restockProduct(product._id, { quantity, remarks: remarks || "Restock" });
      toast.success(`Added ${quantity} to ${product.name}`);
      fetchProducts();
      fetchProductStats();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to restock product");
      throw err;
    }
  };

  const handleDelete = async (product) => {
    if (!(await confirmDelete(`"${product.name}"`))) return;
    try {
      await deleteProduct(product._id);
      toast.success("Product deleted");
      fetchProducts();
      fetchProductStats();
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(err.response?.data?.message || "Failed to delete product");
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        section="Inventory"
        actions={
          <button type="button" className="btn btn-primary" onClick={productModal.openCreate}>
            <LuPlus className="me-1" aria-hidden="true" /> Add product
          </button>
        }
      />

      <StatGrid
        stats={[
          { label: "Unique products", value: (stats.availableProductCount ?? 0).toLocaleString(), icon: LuPackage },
          { label: "Units on hand", value: (stats.totalAvailableQuantity ?? 0).toLocaleString(), icon: LuBoxes, tone: "info" },
          { label: "Stock in today", value: (stats.totalInToday ?? 0).toLocaleString(), icon: LuArrowDownToLine, tone: "success" },
          { label: "Stock out today", value: (stats.totalOutToday ?? 0).toLocaleString(), icon: LuArrowUpFromLine, tone: "danger" },
        ]}
      />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={searchTerm}
          onSearch={setSearchTerm}
          placeholder="Search by name or SKU"
          density={density}
          onDensity={setDensity}
        />
        <ProductsTable
          products={products}
          loading={loading}
          density={density}
          onEdit={productModal.openEdit}
          onDelete={handleDelete}
          onRestock={handleRestock}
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

      <ProductsModal
        isOpen={productModal.isOpen}
        onClose={productModal.close}
        form={productModal.form}
        setForm={productModal.setForm}
        onChange={productModal.handleChange}
        onSubmit={productModal.handleSubmit}
        isEditMode={productModal.isEditMode}
        saving={productModal.saving}
      />
    </>
  );
};

export default ProductsPage;
