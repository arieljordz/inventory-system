import React from "react";
import { Modal, Button } from "react-bootstrap";
import { formatAmount, formatDateString } from "../../utils/commonUtils";
import StatusBadge from "../../components/StatusBadge";

const Money = ({ value, tone }) => <span className={`tabular-nums fw-semibold ${tone ? `text-${tone}` : ""}`}>{formatAmount(value)}</span>;

const profitTone = (v) => (Number(v) < 0 ? "danger" : "success");

const ProfitsModal = ({ selected, walkIn, onClose }) => {
  const s = selected || {};
  const cost = walkIn ? s.totalTransactionCost : s.totalOrderCost;
  const revenue = walkIn ? s.totalTransactionRevenue : s.totalOrderRevenue;
  const profit = walkIn ? s.totalTransactionProfit : s.totalOrderProfit;
  const items = s.items?.flat() || [];

  return (
    <Modal show={!!selected} onHide={onClose} size="lg" fullscreen="md-down" scrollable aria-labelledby="profit-title">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="fs-5" id="profit-title">
          {walkIn ? "Walk-in sale" : "Platform order"} details
        </Modal.Title>
      </Modal.Header>

      {selected && (
        <Modal.Body>
          <dl className="detail-grid mb-4">
            <div>
              <dt>{walkIn ? "Customer" : "Order"}</dt>
              <dd className={walkIn ? "" : "font-monospace"}>
                {walkIn ? s.buyerName || "Walk-in Customer" : s.orderNumber || s.platformOrderId || s._id}
              </dd>
            </div>
            <div>
              <dt>{walkIn ? "Payment" : "Platform"}</dt>
              <dd className="text-capitalize">{walkIn ? s.paymentMethod || "—" : s.platform || "—"}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatDateString(s.orderDate ?? s.createdAt)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={s.status || "Completed"} />
              </dd>
            </div>
          </dl>

          <div className="stat-grid profit-summary mb-4">
            <div className="stat-card">
              <span className="stat-text">
                <span className="stat-label">Cost</span>
                <span className="stat-value">{formatAmount(cost)}</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-text">
                <span className="stat-label">Revenue</span>
                <span className="stat-value">{formatAmount(revenue)}</span>
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-text">
                <span className="stat-label">Profit</span>
                <span className={`stat-value text-${profitTone(profit)}`}>{formatAmount(profit)}</span>
              </span>
            </div>
          </div>

          {!walkIn && s.products?.length > 0 && (
            <>
              <h3 className="form-section-title">Products</h3>
              <div className="table-responsive dt-scroll border rounded mb-4">
                <table className="table table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className="text-end">Qty</th>
                      <th className="text-end">Cost</th>
                      <th className="text-end">Revenue</th>
                      <th className="text-end">Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.products.map((p, i) => (
                      <tr key={i}>
                        <td>
                          {p.name}
                          {p.variant && <span className="text-body-secondary"> · {p.variant}</span>}
                        </td>
                        <td className="text-end tabular-nums">{p.quantity}</td>
                        <td className="text-end">
                          <Money value={p.cost} />
                        </td>
                        <td className="text-end">
                          <Money value={p.price} />
                        </td>
                        <td className="text-end">
                          <Money value={p.profit} tone={profitTone(p.profit)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {items.length > 0 && (
            <>
              <h3 className="form-section-title">{walkIn ? "Items sold" : "Items used"}</h3>
              <div className="table-responsive dt-scroll border rounded">
                <table className="table table-sm align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th className="text-end">{walkIn ? "Qty" : "Qty per product"}</th>
                      <th className="text-end">{walkIn ? "Retail price" : "Cost"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, j) => (
                      <tr key={j}>
                        <td>
                          {item.name}
                          {item.variant && <span className="text-body-secondary"> · {item.variant}</span>}
                        </td>
                        <td className="text-end tabular-nums">{walkIn ? item.quantity : item.qtyInProduct}</td>
                        <td className="text-end">
                          <Money value={walkIn ? item.retailPrice : item.cost} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Modal.Body>
      )}

      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ProfitsModal;
