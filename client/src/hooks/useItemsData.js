// src/hooks/useItemsData.js
import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  getAllItems,
  createItem,
  updateItem,
  deleteItem,
  restockItem,
  getInventoryStats,
} from "../services/itemService";
import { useDebounce } from "./useDebounce";

const EMPTY_STATS = {
  availableItemCount: 0,
  totalAvailableQuantity: 0,
  totalInToday: 0,
  totalOutToday: 0,
};

export const useItemsData = (initialPagination) => {
  // ?search= lets the global search open this page pre-filtered
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pagination, setPagination] = useState(() => ({
    ...initialPagination,
    searchTerm: searchParams.get("search") || initialPagination.searchTerm || "",
  }));
  const [stats, setStats] = useState(EMPTY_STATS);

  // Follow later global-search jumps while this page stays open
  const urlSearch = searchParams.get("search");
  useEffect(() => {
    if (urlSearch !== null) setPagination((prev) => ({ ...prev, searchTerm: urlSearch, currentPage: 1 }));
  }, [urlSearch]);

  const debouncedSearch = useDebounce(pagination.searchTerm, 400);
  const { currentPage, itemsPerPage } = pagination;

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllItems({ page: currentPage, limit: itemsPerPage, search: debouncedSearch });
      const { items, totalItems } = res.data;
      setItems(items);
      setTotalItems(totalItems);

      const totalPages = Math.ceil(totalItems / itemsPerPage);
      if (currentPage > totalPages && totalPages > 0) {
        setPagination((prev) => ({ ...prev, currentPage: totalPages }));
      }
    } catch (error) {
      console.error("Fetch error:", error);
      setItems([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, debouncedSearch]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    setPagination((prev) => ({ ...prev, currentPage: 1 }));
  }, [debouncedSearch]);

  const fetchItemStats = useCallback(async () => {
    try {
      const res = await getInventoryStats();
      setStats(res.data);
    } catch (error) {
      console.error("Fetch error:", error);
      setStats(EMPTY_STATS);
    }
  }, []);

  useEffect(() => {
    fetchItemStats();
  }, [fetchItemStats]);

  const saveItem = async (form, isEditMode, onClose) => {
    setSaving(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== null && value !== undefined && value !== "") formData.append(key, value);
      });

      if (isEditMode) {
        await updateItem(form._id, formData);
        toast.success("Item updated");
      } else {
        await createItem(formData);
        toast.success("Item created");
      }

      onClose?.();
      fetchItems();
      fetchItemStats();
    } catch (error) {
      console.error("Save error:", error);
      toast.error(error.response?.data?.message || (isEditMode ? "Failed to update item" : "Failed to create item"));
    } finally {
      setSaving(false);
    }
  };

  // `confirmDelete(name)` comes from useConfirmDelete
  const removeItem = async (item, confirmDelete) => {
    if (!(await confirmDelete(`"${item.name}"`))) return;
    try {
      await deleteItem(item._id);
      toast.success("Item deleted");
      fetchItems();
      fetchItemStats();
    } catch (error) {
      console.error("Delete error:", error);
      toast.error(error.response?.data?.message || "Failed to delete item");
    }
  };

  // Rejects on failure so the restock popover stays open
  const restock = async (item, quantity, remarks) => {
    try {
      await restockItem(item._id, { quantity, remarks: remarks || "Restock" });
      toast.success(`Added ${quantity} to ${item.name}`);
      fetchItems();
      fetchItemStats();
    } catch (error) {
      console.error("Restock error:", error);
      toast.error(error.response?.data?.message || "Failed to restock item");
      throw error;
    }
  };

  return {
    items,
    totalItems,
    loading,
    saving,
    pagination,
    setPagination,
    fetchItems,
    saveItem,
    removeItem,
    restock,
    stats,
  };
};
