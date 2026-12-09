import React from "react";
import { Form, Spinner } from "react-bootstrap";
import { LuRotateCcw, LuPlay } from "react-icons/lu";
import {
  NewReportTypeEnum,
  PaymentStatusEnum,
  MovementTypeEnum,
  PlatformEnum,
  StatusEnum,
  PaymentMethodEnum,
  TargetTypeEnum,
} from "../../enums/enums";

// Which extra filters each report offers
const SHOW_FILTERS = {
  [NewReportTypeEnum.ORDERS_REPORT]: ["orderId", "platform", "paymentStatus", "status"],
  [NewReportTypeEnum.WALK_INS_REPORT]: ["buyerName", "paymentMethod"],
  [NewReportTypeEnum.FREEBIES_REPORT]: ["buyerName"],
  [NewReportTypeEnum.PRODUCTS_REPORT]: ["status"],
  [NewReportTypeEnum.ITEMS_REPORT]: ["status"],
  [NewReportTypeEnum.ITEM_MOVEMENTS_REPORT]: ["movementType"],
  [NewReportTypeEnum.PRODUCT_MOVEMENTS_REPORT]: ["orderId", "platform", "movementType"],
  [NewReportTypeEnum.PROFITS_REPORT]: ["orderId", "platform", "paymentStatus", "status"],
  [NewReportTypeEnum.ADJUSTMENTS_REPORT]: ["targetType", "itemName", "shopName"],
};

const options = (e) => Object.values(e).map((v) => ({ label: v, value: v.toLowerCase() }));

const FILTERS = {
  orderId: { label: "Order ID", placeholder: "Any order" },
  buyerName: { label: "Buyer name", placeholder: "Any buyer" },
  itemName: { label: "Product / item name", placeholder: "Any name" },
  shopName: { label: "Shop name", placeholder: "Any shop" },
  platform: { label: "Platform", options: options(PlatformEnum) },
  paymentStatus: { label: "Payment status", options: options(PaymentStatusEnum) },
  movementType: { label: "Movement type", options: options(MovementTypeEnum) },
  status: { label: "Status", options: options(StatusEnum) },
  paymentMethod: { label: "Payment method", options: options(PaymentMethodEnum) },
  targetType: { label: "Applies to", options: options(TargetTypeEnum) },
};

const ReportFilters = ({
  reportType,
  setReportType,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  filters,
  handleFilterChange,
  onGenerate,
  onResetFilters,
  loading,
}) => {
  const rangeInvalid = startDate && endDate && startDate > endDate;

  return (
    <Form
      className="card card-body mb-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!rangeInvalid) onGenerate();
      }}
    >
      <div className="row g-3">
        <Form.Group className="col-md-6 col-xl-4" controlId="report-type">
          <Form.Label>Report</Form.Label>
          <Form.Select value={reportType || ""} onChange={(e) => setReportType(e.target.value)} required>
            {Object.values(NewReportTypeEnum).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
        <Form.Group className="col-6 col-md-3 col-xl-2" controlId="report-from">
          <Form.Label>From</Form.Label>
          <Form.Control type="date" value={startDate || ""} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)} required />
        </Form.Group>
        <Form.Group className="col-6 col-md-3 col-xl-2" controlId="report-to">
          <Form.Label>To</Form.Label>
          <Form.Control
            type="date"
            value={endDate || ""}
            min={startDate || undefined}
            onChange={(e) => setEndDate(e.target.value)}
            isInvalid={rangeInvalid}
            required
          />
          <Form.Control.Feedback type="invalid">Must be on or after the start date.</Form.Control.Feedback>
        </Form.Group>

        {(SHOW_FILTERS[reportType] || []).map((key) => {
          const f = FILTERS[key];
          return (
            <Form.Group key={key} className="col-6 col-md-3 col-xl-2" controlId={`report-${key}`}>
              <Form.Label>{f.label}</Form.Label>
              {f.options ? (
                <Form.Select name={key} value={filters[key] || ""} onChange={handleFilterChange}>
                  <option value="">All</option>
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Form.Select>
              ) : (
                <Form.Control name={key} value={filters[key] || ""} placeholder={f.placeholder} onChange={handleFilterChange} />
              )}
            </Form.Group>
          );
        })}
      </div>

      <div className="d-flex flex-wrap justify-content-end gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary" onClick={onResetFilters} disabled={loading}>
          <LuRotateCcw className="me-1" aria-hidden="true" /> Reset
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || rangeInvalid}>
          {loading ? <Spinner size="sm" className="me-2" aria-hidden="true" /> : <LuPlay className="me-1" aria-hidden="true" />}
          {loading ? "Generating…" : "Generate report"}
        </button>
      </div>
    </Form>
  );
};

export default ReportFilters;
