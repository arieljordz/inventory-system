import React, { useState } from "react";
import { toast } from "react-toastify";
import { Form, Row, Col, Spinner, InputGroup } from "react-bootstrap";
import { LuSearch, LuX, LuPencil } from "react-icons/lu";
import { StatusEnum } from "../../enums/enums";
import { getOrderByNumber, updateOrderById } from "../../services/settingsService";
import DataTable from "../../components/ui/DataTable";
import StatusBadge from "../../components/StatusBadge";
import PaymentBadge from "../../components/PaymentBadge";
import { formatDate } from "../../utils/commonUtils";

const COLUMNS = [
  { key: "orderNumber", header: "Order", card: "title", render: (o) => <span className="font-monospace small">{o.orderNumber}</span> },
  {
    key: "product",
    header: "Product",
    card: "subtitle",
    render: (o) => (
      <>
        {o.product?.name || "—"}
        {o.product?.variant && <span className="text-body-secondary"> · {o.product.variant}</span>}
      </>
    ),
  },
  { key: "platform", header: "Platform", card: "field", render: (o) => <span className="text-capitalize">{o.platform}</span> },
  { key: "status", header: "Status", card: "badge", render: (o) => <StatusBadge status={o.status} /> },
  { key: "isPaid", header: "Payment", card: "field", render: (o) => <PaymentBadge status={o.isPaid} /> },
  { key: "orderDate", header: "Date", card: "field", render: (o) => <span className="small text-body-secondary">{formatDate(o.orderDate)}</span> },
];

const toDateInput = (v) => (v ? new Date(v).toISOString().slice(0, 10) : "");

const SettingsSupports = () => {
  const [orderNumber, setOrderNumber] = useState("");
  const [results, setResults] = useState(null); // null = not searched yet
  const [selected, setSelected] = useState(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSelected((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleClear = () => {
    setOrderNumber("");
    setResults(null);
    setSelected(null);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    try {
      setSearching(true);
      setSelected(null);
      const data = await getOrderByNumber(orderNumber.trim());
      setResults(data || []);
    } catch (error) {
      console.error(error);
      toast.error("Failed to fetch orders");
    } finally {
      setSearching(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selected) return;

    const payload = { status: selected.status, isPaid: selected.isPaid, remarks: selected.remarks };
    if (selected.quantity !== undefined && selected.quantity !== "") payload.quantity = Number(selected.quantity);
    if (selected.price !== undefined && selected.price !== "") payload.price = Number(selected.price);
    if (selected.orderDate) payload.orderDate = selected.orderDate;

    try {
      setSaving(true);
      await updateOrderById(selected._id, payload);
      setResults((rows) => rows.map((r) => (r._id === selected._id ? { ...r, ...payload } : r)));
      toast.success("Order updated");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section className="card card-body mb-4" aria-labelledby="support-title">
        <h2 id="support-title" className="fs-6 fw-semibold mb-1">
          Order support
        </h2>
        <p className="small text-body-secondary mb-3">Find an order by its number to correct its quantity, price, date, status or payment.</p>
        <Form onSubmit={handleSearch} className="settings-narrow" role="search">
          <InputGroup>
            <Form.Control
              aria-label="Order number"
              placeholder="Order number"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="font-monospace"
            />
            {results && (
              <button type="button" className="btn btn-outline-secondary" onClick={handleClear} aria-label="Clear search">
                <LuX aria-hidden="true" />
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={searching || !orderNumber.trim()}>
              {searching ? <Spinner size="sm" aria-hidden="true" /> : <LuSearch aria-hidden="true" />}
              <span className="ms-1">Find</span>
            </button>
          </InputGroup>
        </Form>
      </section>

      {results && (
        <div className="card dt-card-wrap mb-4">
          <DataTable
            caption="Matching orders"
            columns={COLUMNS}
            rows={results}
            emptyTitle="Order not found"
            emptyHint="Check the order number and try again."
            actions={(o) => (
              <button
                type="button"
                className={`btn btn-sm ${selected?._id === o._id ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setSelected({ ...o })}
                aria-label={`Edit order ${o.orderNumber}`}
              >
                <LuPencil aria-hidden="true" />
                <span className="ms-1">Edit</span>
              </button>
            )}
          />
        </div>
      )}

      {selected && (
        <Form className="card" onSubmit={handleUpdate} aria-labelledby="support-edit-title">
          <div className="card-body">
            <h2 id="support-edit-title" className="fs-6 fw-semibold mb-1">
              Edit order <span className="font-monospace">{selected.orderNumber}</span>
            </h2>
            <p className="small text-body-secondary mb-3">
              <span className="text-capitalize">{selected.platform}</span>
              {selected.courier && ` · ${selected.courier}`} · {selected.product?.name || "No product"}
              {selected.product?.variant && ` (${selected.product.variant})`}
            </p>

            <Row className="g-3">
              <Form.Group as={Col} xs={6} md={4} controlId="support-qty">
                <Form.Label>Quantity</Form.Label>
                <Form.Control name="quantity" type="number" min="0" value={selected.quantity ?? ""} onChange={handleChange} />
              </Form.Group>
              <Form.Group as={Col} xs={6} md={4} controlId="support-price">
                <Form.Label>Price (₱)</Form.Label>
                <Form.Control
                  name="price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={selected.price ?? selected.product?.price ?? ""}
                  onChange={handleChange}
                />
              </Form.Group>
              <Form.Group as={Col} xs={12} md={4} controlId="support-date">
                <Form.Label>Order date</Form.Label>
                <Form.Control name="orderDate" type="date" value={toDateInput(selected.orderDate)} onChange={handleChange} />
              </Form.Group>
              <Form.Group as={Col} xs={12} md={4} controlId="support-status">
                <Form.Label>Status</Form.Label>
                <Form.Select name="status" value={selected.status || ""} onChange={handleChange}>
                  {Object.values(StatusEnum).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group as={Col} xs={12} md={8} controlId="support-remarks">
                <Form.Label>Remarks</Form.Label>
                <Form.Control name="remarks" value={selected.remarks || ""} onChange={handleChange} />
              </Form.Group>
              <Col xs={12}>
                <Form.Check type="switch" id="support-paid" name="isPaid" checked={!!selected.isPaid} onChange={handleChange} label="Paid" />
              </Col>
            </Row>
          </div>
          <div className="card-footer d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setSelected(null)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              Save changes
            </button>
          </div>
        </Form>
      )}
    </>
  );
};

export default SettingsSupports;
