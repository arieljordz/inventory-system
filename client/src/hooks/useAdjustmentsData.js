import { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { getProducts, getAllItems, applyAdjustment, getAdjustmentsByTarget } from "../services/adjustmentService";
import { useDebounce } from "./useDebounce";

export const DEFAULT_ADJUSTMENT = {
  adjustmentType: "markup",
  valueType: "percentage",
  value: "",
  notes: "",
};

// New price after a markup or discount; never below zero
export const adjustedPrice = (base, { adjustmentType, valueType, value }) => {
  const b = Number(base) || 0;
  const v = Number(value) || 0;
  const delta = valueType === "percentage" ? (b * v) / 100 : v;
  return Math.max(0, adjustmentType === "discount" ? b - delta : b + delta);
};

export const useAdjustmentsData = (initialItemsPerPage = 10) => {
  const [activeTab, setActiveTabState] = useState("products"); // "products" | "items"
  const [rows, setRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTermState] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 400);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);

  // Dialog
  const [selected, setSelected] = useState(null);
  const [adjustment, setAdjustment] = useState(DEFAULT_ADJUSTMENT);
  const [history, setHistory] = useState(null); // null while loading
  const [saving, setSaving] = useState(false);

  const targetType = activeTab === "products" ? "Product" : "Item";

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setCurrentPage(1);
  };
  const setSearchTerm = (v) => {
    setSearchTermState(v);
    setCurrentPage(1);
  };

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const fetcher = activeTab === "products" ? getProducts : getAllItems;
      const res = await fetcher({ page: currentPage, limit: itemsPerPage, search: debouncedSearchTerm });
      const list = activeTab === "products" ? res.data?.products : res.data?.items;
      const total = activeTab === "products" ? res.data?.totalProducts : res.data?.totalItems;
      setRows(list || []);
      setTotalItems(total || 0);
      if (res.data?.totalPages && currentPage > res.data.totalPages) setCurrentPage(res.data.totalPages);
    } catch (err) {
      console.error(`Fetch ${activeTab} failed:`, err);
      setRows([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [activeTab, currentPage, itemsPerPage, debouncedSearchTerm]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const loadHistory = useCallback(async (type, id) => {
    setHistory(null);
    try {
      const res = await getAdjustmentsByTarget(type, id);
      setHistory(res.data || []);
    } catch (err) {
      console.error("Failed to fetch adjustment history:", err);
      setHistory([]);
    }
  }, []);

  const openModal = (row) => {
    setSelected(row);
    setAdjustment(DEFAULT_ADJUSTMENT);
    loadHistory(targetType, row._id);
  };

  const closeModal = () => {
    if (saving) return;
    setSelected(null);
    setAdjustment(DEFAULT_ADJUSTMENT);
  };

  const handleChange = (name, value) => setAdjustment((prev) => ({ ...prev, [name]: value }));

  // Applies the adjustment, then closes the dialog and refreshes the list
  const handleApply = async () => {
    if (!selected) return false;
    setSaving(true);
    try {
      await applyAdjustment({ targetType, targetId: selected._id, ...adjustment, value: Number(adjustment.value) });
      const newPrice = adjustedPrice(selected.price, adjustment);
      toast.success(`Price updated to ₱${newPrice.toFixed(2)}`);
      setSelected(null);
      setAdjustment(DEFAULT_ADJUSTMENT);
      refreshData();
      return true;
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to apply adjustment");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    activeTab,
    setActiveTab,
    rows,
    totalItems,
    loading,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
    selected,
    openModal,
    closeModal,
    adjustment,
    handleChange,
    handleApply,
    history,
    saving,
  };
};
