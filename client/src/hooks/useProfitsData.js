import { useState, useEffect, useCallback } from "react";
import { getProfitStats, getOrdersWithProfits, getWalkInTransactionsWithProfits } from "../services/profitsService";
import { useDebounce } from "./useDebounce";

// "platform-orders" | "walk-ins"
const SOURCES = {
  "platform-orders": { fetch: getOrdersWithProfits, list: "orders", total: "totalOrders" },
  "walk-ins": { fetch: getWalkInTransactionsWithProfits, list: "transactions", total: "totalTransactions" },
};

export const useProfitsData = (initialItemsPerPage = 10) => {
  const [activeTab, setActiveTabState] = useState("platform-orders");
  const [rows, setRows] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [stats, setStats] = useState(null);

  const [searchTerm, setSearchTermState] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 400);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setRows([]);
    setCurrentPage(1);
  };
  const setSearchTerm = (v) => {
    setSearchTermState(v);
    setCurrentPage(1);
  };

  const fetchRows = useCallback(async () => {
    const source = SOURCES[activeTab];
    setLoading(true);
    try {
      const res = await source.fetch({ page: currentPage, limit: itemsPerPage, search: debouncedSearchTerm });
      setRows(res.data?.[source.list] || []);
      setTotalItems(res.data?.[source.total] || 0);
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
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    getProfitStats()
      .then((res) => setStats(res.data || {}))
      .catch((error) => {
        console.error("Fetch error:", error);
        setStats({});
      });
  }, []);

  return {
    activeTab,
    setActiveTab,
    rows,
    totalItems,
    loading,
    stats,
    selected,
    openModal: setSelected,
    closeModal: () => setSelected(null),
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    setItemsPerPage,
  };
};
