// src/hooks/useProductsData.js
import { useState, useEffect, useCallback } from "react";
import { getProducts, getInventoryStats } from "../services/productService";
import { useSearchParams } from "react-router-dom";
import { useDebounce } from "./useDebounce";

export const useProductsData = (initialItemsPerPage = 10) => {
  // ?search= lets the global search open this page pre-filtered
  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState(() => searchParams.get("search") || "");

  // Follow later global-search jumps while this page stays open
  const urlSearch = searchParams.get("search");
  useEffect(() => {
    if (urlSearch !== null) setSearchTerm(urlSearch);
  }, [urlSearch]);
  const debouncedSearchTerm = useDebounce(searchTerm, 400);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);
  const [totalItems, setTotalItems] = useState(0);

  const [stats, setStats] = useState({
    availableProductCount: 0,
    totalAvailableQuantity: 0,
    totalInToday: 0,
    totalOutToday: 0,
  });

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getProducts({
        page: currentPage,
        limit: itemsPerPage,
        search: debouncedSearchTerm,
      });

      // console.log("Fetched products data:", data);
      setProducts(data.products || []);
      setTotalItems(data.totalProducts || 0);

      if (currentPage > data.totalPages && data.totalPages > 0) {
        setCurrentPage(data.totalPages);
      }
    } catch (err) {
      console.error("Fetch products failed:", err);
      setProducts([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, debouncedSearchTerm]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (currentPage !== 1) setCurrentPage(1);
  }, [debouncedSearchTerm]);

  const fetchProductStats = useCallback(async () => {
    try {
      const res = await getInventoryStats();
      setStats(res.data);
    } catch (error) {
      console.error("Fetch error:", error);
      setStats({
        availableProductCount: 0,
        totalAvailableQuantity: 0,
        totalInToday: 0,
        totalOutToday: 0,
      });
    }
  }, []);

  useEffect(() => {
    fetchProductStats();
  }, [fetchProductStats]);

  return {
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
  };
};
