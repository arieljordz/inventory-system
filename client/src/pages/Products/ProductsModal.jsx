import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Button, Form, Row, Col, Spinner } from "react-bootstrap";
import { LuImage, LuUpload } from "react-icons/lu";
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
    <div className="d-flex align-items-center gap-3">
      <div
        className="border rounded d-flex align-items-center justify-content-center bg-body-tertiary flex-shrink-0"
        style={{ width: 88, height: 88, overflow: "hidden" }}
      >
        {previewUrl ? (
          <img src={previewUrl} alt="Product preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <LuImage className="fs-3 text-body-secondary" aria-hidden="true" />
        )}
      </div>
      <div>
        <Button variant="outline-primary" size="sm" onClick={() => inputRef.current?.click()}>
          <LuUpload className="me-1" aria-hidden="true" />
          {previewUrl ? "Change image" : "Choose image"}
        </Button>
        <div className="small text-body-secondary mt-1">{isNewFile ? value.name : "JPG, PNG, or GIF"}</div>
      </div>
      <Form.Control
        ref={inputRef}
        type="file"
        name={name}
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        onChange={handleFileChange}
        className="d-none"
        aria-label="Product image"
      />
    </div>
  );
};

const Section = ({ title, children }) => (
  <section className="mb-4">
    <h3 className="form-section-title">{title}</h3>
    {children}
  </section>
);

const ProductModal = ({ isOpen, onClose, form, setForm, onChange, onSubmit, isEditMode, saving }) => {
  const unitOptions = useMemo(
    () => Object.entries(UnitTypeEnum).map(([key, value]) => ({ label: value, value: key })),
    []
  );
  // The empty option makes the required check catch an unpicked shop
  const shopOptions = useMemo(
    () => [{ label: "Select a shop", value: "" }, ...Object.values(ShopNameEnum).map((v) => ({ label: v, value: v }))],
    []
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <Modal show={isOpen} onHide={saving ? undefined : onClose} backdrop="static" size="xl" fullscreen="md-down" scrollable>
      <Form onSubmit={handleSubmit} encType="multipart/form-data" className="d-flex flex-column h-100 overflow-hidden">
        <Modal.Header closeButton={!saving}>
          <Modal.Title as="h2" className="fs-5">
            {isEditMode ? "Edit product" : "Add product"}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Section title="Basic info">
            <Row className="g-3">
              <Col md={6}>
                <TextArea label="Product name" name="name" value={form.name} onChange={onChange} required rows={2} />
              </Col>
              <Col md={6}>
                <TextArea label="Description" name="description" value={form.description} onChange={onChange} rows={2} />
              </Col>
              <Col sm={6} md={4}>
                <SelectInput label="Shop" name="shopName" value={form.shopName} onChange={onChange} options={shopOptions} required />
              </Col>
              <Col sm={6} md={8}>
                <TextInput label="Variant" name="variant" value={form.variant} onChange={onChange} placeholder="Optional, e.g. White" />
              </Col>
            </Row>
          </Section>

          <Section title="Pricing & stock">
            <Row className="g-3">
              <Col sm={4}>
                <TextInput label="Price (₱)" name="price" value={form.price} onChange={onChange} required type="number" min="0" />
              </Col>
              <Col sm={4}>
                <TextInput
                  label={isEditMode ? "Quantity (use + Stock to change)" : "Starting quantity"}
                  name="quantity"
                  value={form.quantity}
                  onChange={onChange}
                  required
                  type="number"
                  min="0"
                  disabled={isEditMode}
                />
              </Col>
              <Col sm={4}>
                <SelectInput label="Unit" name="unit" value={form.unit} onChange={onChange} options={unitOptions} required />
              </Col>
            </Row>
          </Section>

          <Section title="Image">
            <ImagePicker name="image" value={form.image} onChange={onChange} />
          </Section>

          <Section title="Bundle components">
            <BundleSelector
              isEditMode={isEditMode}
              components={form.components}
              setComponents={(comps) => setForm((prev) => ({ ...prev, components: comps }))}
            />
          </Section>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {isEditMode ? "Save changes" : "Save product"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default ProductModal;
