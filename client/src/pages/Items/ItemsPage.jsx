import React, { useState } from "react";
import { LuPlus, LuLayers, LuBoxes, LuArrowDownToLine, LuArrowUpFromLine } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import { TableToolbar, TablePagination, useTableDensity } from "../../components/ui/DataTable";
import ItemsTable from "./ItemsTable";
import ItemModal from "./ItemsModal";
import { StatusEnum } from "../../enums/enums";
import { useItemsData } from "../../hooks/useItemsData";
import { useConfirmDelete } from "../../hooks/useConfirmDelete";

const INITIAL_FORM = {
  name: "",
  price: "",
  retailPrice: "",
  quantity: 0,
  variant: "Default",
  unit: "pcs",
  supplier: "",
  location: "Main Warehouse",
  status: StatusEnum.AVAILABLE,
};

const ItemsPage = () => {
  const { items, totalItems, loading, saving, pagination, setPagination, saveItem, removeItem, restock, stats } =
    useItemsData({ currentPage: 1, itemsPerPage: 10, searchTerm: "" });

  const confirmDelete = useConfirmDelete();
  const [density, setDensity] = useTableDensity();
  const [modal, setModal] = useState({ open: false, edit: false });
  const [form, setForm] = useState(INITIAL_FORM);

  const openCreate = () => {
    setForm(INITIAL_FORM);
    setModal({ open: true, edit: false });
  };
  const openEdit = (item) => {
    setForm({ ...item, image: item?.image || null });
    setModal({ open: true, edit: true });
  };
  const close = () => {
    setForm(INITIAL_FORM);
    setModal({ open: false, edit: false });
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setForm((prev) => ({ ...prev, [name]: files ? files[0] : value }));
  };

  return (
    <>
      <PageHeader
        title="Items"
        section="Inventory"
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <LuPlus className="me-1" aria-hidden="true" /> Add item
          </button>
        }
      />

      <StatGrid
        stats={[
          { label: "Unique items", value: (stats.availableItemCount ?? 0).toLocaleString(), icon: LuLayers },
          { label: "Units on hand", value: (stats.totalAvailableQuantity ?? 0).toLocaleString(), icon: LuBoxes, tone: "info" },
          { label: "Stock in today", value: (stats.totalInToday ?? 0).toLocaleString(), icon: LuArrowDownToLine, tone: "success" },
          { label: "Stock out today", value: (stats.totalOutToday ?? 0).toLocaleString(), icon: LuArrowUpFromLine, tone: "danger" },
        ]}
      />

      <div className="card dt-card-wrap">
        <TableToolbar
          search={pagination.searchTerm}
          onSearch={(val) => setPagination((prev) => ({ ...prev, searchTerm: val }))}
          placeholder="Search by name or SKU"
          density={density}
          onDensity={setDensity}
        />
        <ItemsTable
          items={items}
          loading={loading}
          density={density}
          onEdit={openEdit}
          onDelete={(item) => removeItem(item, confirmDelete)}
          onRestock={restock}
        />
        <TablePagination
          page={pagination.currentPage}
          pageSize={pagination.itemsPerPage}
          total={totalItems}
          onPage={(page) => setPagination((prev) => ({ ...prev, currentPage: page }))}
          onPageSize={(n) => setPagination((prev) => ({ ...prev, currentPage: 1, itemsPerPage: n }))}
          disabled={loading}
        />
      </div>

      <ItemModal
        isOpen={modal.open}
        onClose={close}
        form={form}
        onChange={handleChange}
        onSubmit={(e) => {
          e.preventDefault();
          saveItem(form, modal.edit, close);
        }}
        isEditMode={modal.edit}
        saving={saving}
      />
    </>
  );
};

export default ItemsPage;
