import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Button, Form, Row, Col } from "react-bootstrap";
import { toast } from "react-toastify";
import { UnitTypeEnum, ShopNameEnum } from "../../enums/enums";
import { TextInput, TextArea, SelectInput } from "../../components/FormInputs";
import BundleSelector from "./BundleSelector";

// Matches the formats the server's uploadMiddleware accepts
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"];

// `value` is either the saved image URL (string), a newly picked File, or null
const ImagePicker = ({ name, value, onChange }) => {
  const inputRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const isNewFile = value instanceof File;

  useEffect(() => {
    if (!isNewFile) {
      setPreviewUrl(value || null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(value);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [value, isNewFile]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Please choose a JPG, PNG, or GIF image.");
      e.target.value = "";
      return;
    }
    onChange(e);
  };

  return (
    <Form.Group controlId={name} className="mb-2">
      <Form.Label>Product Image</Form.Label>
      <div className="d-flex align-items-center">
        <div
          className="border rounded d-flex align-items-center justify-content-center bg-light mr-3"
          style={{ width: 96, height: 96, overflow: "hidden", flexShrink: 0 }}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Product preview"
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <i className="fas fa-image fa-2x text-muted"></i>
          )}
        </div>
        <div>
          <Button
            variant="outline-primary"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <i className="fas fa-upload mr-1"></i>
            {previewUrl ? "Change image" : "Choose image"}
          </Button>
          <div className="small text-muted mt-1">
            {isNewFile ? value.name : "JPG, PNG, or GIF"}
          </div>
        </div>
      </div>
      <Form.Control
        ref={inputRef}
        type="file"
        name={name}
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={handleFileChange}
        className="d-none"
      />
    </Form.Group>
  );
};

const ProductModal = ({
  isOpen,
  onClose,
  form,
  setForm,
  onChange,
  onSubmit,
  isEditMode,
}) => {
  const unitOptions = useMemo(
    () =>
      Object.entries(UnitTypeEnum).map(([key, value]) => ({
        label: value,
        value: key,
      })),
    []
  );

  const shopOptions = useMemo(
    () =>
      Object.entries(ShopNameEnum).map(([key, value]) => ({
        label: value,
        value: value,
      })),
    []
  );

  const headerClass = isEditMode
    ? "bg-warning text-dark"
    : "bg-success text-white";
  const modalTitle = isEditMode ? "Edit Product" : "Add Product";

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("Submitting form with components:", form.components);
    onSubmit();
  };

  return (
    <Modal show={isOpen} onHide={onClose} backdrop="static" size="xl">
      <Form onSubmit={handleSubmit} encType="multipart/form-data">
        <Modal.Header closeButton className={headerClass}>
          <Modal.Title>{modalTitle}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Row>
            <Col md={6}>
              <TextArea
                label="Product Name"
                name="name"
                value={form.name}
                onChange={onChange}
                placeholder="Enter product name"
                required
              />
            </Col>
            <Col md={6}>
              <TextArea
                label="Product Description"
                name="description"
                value={form.description}
                onChange={onChange}
                placeholder="Enter product description"
              />
            </Col>
          </Row>
          <Row>
            <Col md={4}>
              <SelectInput
                label="Shop Name"
                name="shopName"
                value={form.shopName}
                onChange={onChange}
                options={shopOptions}
                required
              />
            </Col>
            <Col md={8}>
              <TextInput
                label="Variant"
                name="variant"
                value={form.variant}
                onChange={onChange}
                placeholder="Enter variant (optional)"
              />
            </Col>
          </Row>
          <Row>
            <Col md={4}>
              <TextInput
                label="Price"
                name="price"
                value={form.price}
                onChange={onChange}
                placeholder="Enter product price"
                required
                type="number"
              />
            </Col>
            <Col md={4}>
              <TextInput
                label="Quantity"
                name="quantity"
                value={form.quantity}
                onChange={onChange}
                placeholder="Enter quantity"
                required
                type="number"
                disabled={isEditMode}
              />
            </Col>
            <Col md={4}>
              <SelectInput
                label="Unit"
                name="unit"
                value={form.unit}
                onChange={onChange}
                options={unitOptions}
                required
              />
            </Col>
          </Row>
          <Row>
            <Col md={12}>
              <ImagePicker name="image" value={form.image} onChange={onChange} />
            </Col>
          </Row>

          {/* Bundle Selector → directly syncs form.components */}
          <BundleSelector
            isEditMode={isEditMode}
            components={form.components}
            setComponents={(comps) =>
              setForm((prev) => ({ ...prev, components: comps }))
            }
          />
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>
            <i className="fas fa-times-circle mr-1"></i> Cancel
          </Button>
          <Button type="submit" variant={isEditMode ? "warning" : "success"}>
            <i className="fas fa-save mr-2"></i>
            {isEditMode ? "Update" : "Save"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default ProductModal;
