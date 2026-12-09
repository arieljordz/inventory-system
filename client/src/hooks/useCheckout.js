import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { getAllItems } from "../services/itemService";
import { getMonthlyWalkInStats, createWalkInTransaction } from "../services/walkInService";
import { getMonthlyFreebiesStats, createFreebiesTransaction } from "../services/freebiesService";
import { useDebounce } from "./useDebounce";

// Walk-in sales and freebies share one cart; only the stats, the endpoint
// and the defaults differ.
export const CHECKOUT_MODES = {
  sale: {
    path: "/walk-ins",
    getStats: getMonthlyWalkInStats,
    submit: createWalkInTransaction,
    defaultName: "Walk-in Customer",
  },
  freebie: {
    path: "/freebies",
    getStats: getMonthlyFreebiesStats,
    submit: createFreebiesTransaction,
    defaultName: "Freebies Customer",
  },
};

const PAGE_SIZE = 12;

export const useCheckout = (mode) => {
  const config = CHECKOUT_MODES[mode];

  // Catalog
  const [items, setItems] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearchState] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  // Cart
  const [cart, setCart] = useState([]);
  const [buyerName, setBuyerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [saving, setSaving] = useState(false);

  const [stats, setStats] = useState(null);

  const setSearch = (value) => {
    setSearchState(value);
    setPage(1);
  };

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllItems({ search: debouncedSearch, page, limit: PAGE_SIZE });
      setItems(res.data?.items || []);
      setTotalItems(res.data?.totalItems || 0);
    } catch (err) {
      console.error("Failed to fetch items:", err);
      setItems([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const loadStats = useCallback(async () => {
    try {
      const res = await config.getStats();
      setStats(res.data || {});
    } catch (err) {
      console.error("Failed to fetch stats:", err);
      setStats({});
    }
  }, [config]);

  useEffect(() => {
    setStats(null);
    loadStats();
  }, [loadStats]);

  // Sets a line's quantity (0 removes it), capped at the stock on hand
  const setQty = useCallback((item, qty) => {
    const id = item.itemId || item._id;
    setCart((prev) => {
      const line = prev.find((c) => c.itemId === id);
      const stock = line?.stock ?? item.quantity ?? 0;
      const next = Math.min(Math.max(0, Math.floor(Number(qty) || 0)), stock);
      if (qty > stock) toast.warning(`Only ${stock} in stock`, { toastId: `stock-${id}` });
      if (next === 0) return prev.filter((c) => c.itemId !== id);
      if (line) return prev.map((c) => (c.itemId === id ? { ...c, quantity: next } : c));
      return [
        ...prev,
        { itemId: id, name: item.name, variant: item.variant || "", retailPrice: Number(item.retailPrice) || 0, quantity: next, stock },
      ];
    });
  }, []);

  const qtyOf = useCallback((id) => cart.find((c) => c.itemId === id)?.quantity || 0, [cart]);
  const clear = () => setCart([]);

  const count = cart.reduce((s, c) => s + c.quantity, 0);
  // For freebies this is a reference value only; nothing is charged
  const total = useMemo(() => cart.reduce((s, c) => s + c.retailPrice * c.quantity, 0), [cart]);

  const submit = async () => {
    if (!cart.length) return false;
    setSaving(true);
    try {
      const payload = {
        buyerName: buyerName.trim() || config.defaultName,
        items: cart.map(({ itemId, quantity }) => ({ itemId, quantity })),
      };
      if (mode === "sale") payload.paymentMethod = paymentMethod;
      await config.submit(payload);
      setCart([]);
      setBuyerName("");
      setPaymentMethod("Cash");
      loadItems(); // stock went down
      loadStats();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to record transaction");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    items,
    totalItems,
    pageSize: PAGE_SIZE,
    loading,
    search,
    setSearch,
    page,
    setPage,
    cart,
    count,
    total,
    qtyOf,
    setQty,
    clear,
    buyerName,
    setBuyerName,
    paymentMethod,
    setPaymentMethod,
    saving,
    submit,
    stats,
  };
};
