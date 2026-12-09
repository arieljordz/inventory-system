import React, { useMemo } from "react";
import { Modal, Button, Form, Row, Col, Spinner } from "react-bootstrap";
import { UnitTypeEnum } from "../../enums/enums";
import { TextInput, SelectInput } from "../../components/FormInputs";

const Section = ({ title, children }) => (
  <section className="mb-4">
    <h3 className="form-section-title">{title}</h3>
    {children}
  </section>
);

const ItemModal = ({ isOpen, onClose, form, onChange, onSubmit, isEditMode, saving }) => {
  const unitOptions = useMemo(
    () => Object.entries(UnitTypeEnum).map(([key, value]) => ({ label: value, value: key })),
    []
  );

  return (
    <Modal show={isOpen} onHide={saving ? undefined : onClose} backdrop="static" size="lg" fullscreen="md-down" scrollable>
      <Form onSubmit={onSubmit} className="d-flex flex-column h-100 overflow-hidden">
        <Modal.Header closeButton={!saving}>
          <Modal.Title as="h2" className="fs-5">
            {isEditMode ? "Edit item" : "Add item"}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Section title="Basic info">
            <Row className="g-3">
              <Col md={6}>
                <TextInput label="Item name" name="name" value={form.name} onChange={onChange} required />
              </Col>
              <Col sm={6} md={3}>
                <TextInput label="Variant" name="variant" value={form.variant} onChange={onChange} placeholder="Optional" />
              </Col>
              <Col sm={6} md={3}>
                <TextInput label="Supplier" name="supplier" value={form.supplier} onChange={onChange} placeholder="Optional" />
              </Col>
            </Row>
          </Section>

          <Section title="Pricing & stock">
            <Row className="g-3">
              <Col sm={6} md={3}>
                <TextInput label="Cost price (₱)" name="price" type="number" min="0" value={form.price} onChange={onChange} required />
              </Col>
              <Col sm={6} md={3}>
                <TextInput
                  label="Retail price (₱)"
                  name="retailPrice"
                  type="number"
                  min="0"
                  value={form.retailPrice}
                  onChange={onChange}
                  required
                />
              </Col>
              <Col sm={6} md={3}>
                <TextInput
                  label={isEditMode ? "Quantity (use + Stock)" : "Starting quantity"}
                  name="quantity"
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={onChange}
                  required
                  disabled={isEditMode}
                />
              </Col>
              <Col sm={6} md={3}>
                <SelectInput label="Unit" name="unit" value={form.unit} onChange={onChange} options={unitOptions} required />
              </Col>
            </Row>
          </Section>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
            {isEditMode ? "Save changes" : "Save item"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

export default ItemModal;
