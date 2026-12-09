// hooks/useUsers.js
import { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { getUsers, createUser, updateUser, deleteUser } from "../services/userService";
import { useDebounce } from "./useDebounce";

const errorText = (err, fallback) => err.response?.data?.message || fallback;

export const useUsers = (initialLimit = 10) => {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(initialLimit);
  const [search, setSearchState] = useState("");
  const debouncedSearch = useDebounce(search, 400);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const setSearch = (v) => {
    setSearchState(v);
    setPage(1);
  };
  const setLimit = (n) => {
    setLimitState(n);
    setPage(1);
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getUsers({ page, limit, search: debouncedSearch });
      setUsers(data.data || []);
      setTotal(data.pagination?.total || 0);
      const pages = data.pagination?.totalPages;
      if (pages && page > pages) setPage(pages);
    } catch (err) {
      toast.error(errorText(err, "Failed to fetch users"));
      setUsers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Returns true when saved
  const saveUser = async (form, isEdit) => {
    setSaving(true);
    try {
      if (isEdit) {
        await updateUser(form._id, form);
        toast.success("User updated.");
      } else {
        await createUser(form);
        toast.success("User created.");
      }
      fetchUsers();
      return true;
    } catch (err) {
      toast.error(errorText(err, "Failed to save user"));
      return false;
    } finally {
      setSaving(false);
    }
  };

  // confirmDelete comes from useConfirmDelete (asks for the verification code)
  const removeUser = async (user, confirmDelete) => {
    const ok = await confirmDelete(user.name || user.email, `${user.email} will no longer be able to sign in. This cannot be undone.`);
    if (!ok) return;
    try {
      await deleteUser(user._id);
      toast.success("User deleted.");
      fetchUsers();
    } catch (err) {
      toast.error(errorText(err, "Failed to delete user"));
    }
  };

  return {
    users,
    total,
    page,
    setPage,
    limit,
    setLimit,
    search,
    setSearch,
    loading,
    saving,
    saveUser,
    removeUser,
  };
};
