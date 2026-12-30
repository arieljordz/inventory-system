import { useState, useCallback } from "react";
import { toast } from "react-toastify";
import { createProduct, updateProduct } from "../services/productService";
import { StatusEnum } from "../enums/enums";

const initialFormState = {
  name: "",
  price: "",
  quantity: 0,
  description: "",
  category: "",
  shopName: "",
  unit: "pcs",
  status: StatusEnum.AVAILABLE,
  variant: "",
  type: "bundle",
  image: null,
  components: [], // single source of truth for bundle components
};

// Builds multipart data; `variant` is always sent so it can be cleared
const buildFormData = (data, alwaysInclude = ["variant"]) => {
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (alwaysInclude.includes(key)) {
      formData.append(key, value ?? "");
      return;
    }
    if (value === null || value === "") return;
    formData.append(key, key === "components" ? JSON.stringify(value) : value);
  });
  return formData;
};

export const useProductModal = (refreshProducts) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialFormState);

  const openCreate = useCallback(() => {
    setForm(initialFormState);
    setIsEditMode(false);
    setIsOpen(true);
  }, []);

  const openEdit = useCallback((product) => {
    setForm({
      ...initialFormState,
      ...product,
      components: product.components || [],
      image: product.image || null,
    });
    setIsEditMode(true);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setForm(initialFormState);
    setIsOpen(false);
    setIsEditMode(false);
  }, []);

  const handleChange = useCallback((e) => {
    const { name, value, files } = e.target;
    setForm((prev) => ({ ...prev, [name]: files ? files[0] : value }));
  }, []);

  const handleSubmit = useCallback(
    async (overrideForm) => {
      const dataToSubmit = overrideForm || form;
      setSaving(true);
      try {
        const formData = buildFormData(dataToSubmit);
        if (isEditMode) {
          await updateProduct(dataToSubmit._id, formData);
          toast.success("Product updated");
        } else {
          await createProduct(formData);
          toast.success("Product created");
        }
        close();
        await refreshProducts();
      } catch (err) {
        console.error("Save product error:", err);
        toast.error(
          err.response?.data?.message || (isEditMode ? "Failed to update product" : "Failed to create product")
        );
      } finally {
        setSaving(false);
      }
    },
    [form, isEditMode, close, refreshProducts]
  );

  return {
    isOpen,
    isEditMode,
    saving,
    form,
    setForm, // exposed for BundleSelector
    openCreate,
    openEdit,
    close,
    handleChange,
    handleSubmit,
  };
};
