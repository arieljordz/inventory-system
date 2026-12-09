import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Offcanvas } from "react-bootstrap";
import { toast } from "react-toastify";
import { LuCoins, LuReceipt, LuCalculator, LuStar, LuGift } from "react-icons/lu";
import PageHeader from "../../components/ui/PageHeader";
import StatGrid from "../../components/ui/StatGrid";
import { TableToolbar, TablePagination } from "../../components/ui/DataTable";
import { useConfirm } from "../../components/ConfirmDialog";
import { useCheckout, CHECKOUT_MODES } from "../../hooks/useCheckout";
import { formatAmount } from "../../utils/commonUtils";
import { Catalog, CartPanel } from "./CheckoutParts";

const topItem = (s) => (s?.topSellingItem?.name ? `${s.topSellingItem.name} (${s.topSellingItem.quantity})` : "—");

const statsFor = (free, s) =>
  free
    ? [
        { label: "Freebies this month", value: (s?.transactionCount ?? 0).toLocaleString(), icon: LuGift },
        { label: "Reference value", value: formatAmount(s?.totalReferenceValue ?? 0), icon: LuCoins, tone: "info" },
        { label: "Avg. per freebie", value: formatAmount(s?.avgTransactionValue ?? 0), icon: LuCalculator, tone: "success" },
        { label: "Top item", value: topItem(s), icon: LuStar, tone: "warning" },
      ]
    : [
        { label: "Sales this month", value: formatAmount(s?.totalSales ?? 0), icon: LuCoins, tone: "success" },
        { label: "Transactions", value: (s?.transactionCount ?? 0).toLocaleString(), icon: LuReceipt, tone: "info" },
        { label: "Avg. sale", value: formatAmount(s?.avgTransactionValue ?? 0), icon: LuCalculator },
        { label: "Top item", value: topItem(s), icon: LuStar, tone: "warning" },
      ];

/**
 * Walk-in sales and freebies in one screen. /walk-ins and /freebies both
 * render this page; the Sale / Freebie switch moves between them and keeps
 * the cart.
 */
const CheckoutPage = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mode = pathname.startsWith(CHECKOUT_MODES.freebie.path) ? "freebie" : "sale";
  const free = mode === "freebie";
  const checkout = useCheckout(mode);
  const confirm = useConfirm();
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleCheckout = async () => {
    const { count, total, paymentMethod } = checkout;
    const units = `${count} ${count === 1 ? "unit" : "units"}`;
    const ok = await confirm(
      free
        ? {
            title: "Record this freebie?",
            message: `${units} will be recorded as free (reference value ${formatAmount(total)}) and taken out of stock.`,
            confirmLabel: "Record freebie",
          }
        : {
            title: "Complete this sale?",
            message: `${units} for ${formatAmount(total)}, paid by ${paymentMethod}.`,
            confirmLabel: "Complete sale",
          }
    );
    if (!ok) return;
    if (await checkout.submit()) {
      toast.success(free ? "Freebie recorded" : `Sale completed: ${formatAmount(total)} via ${paymentMethod}`);
      setSheetOpen(false);
    }
  };

  const modeSwitch = (
    <div className="btn-group seg-toggle" role="group" aria-label="Transaction type">
      {[
        ["sale", "Sale"],
        ["freebie", "Freebie"],
      ].map(([m, label]) => (
        <button
          key={m}
          type="button"
          className={`btn ${mode === m ? "btn-primary" : "btn-outline-secondary"}`}
          aria-pressed={mode === m}
          onClick={() => mode !== m && navigate(CHECKOUT_MODES[m].path)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <div className={checkout.count ? "pos-has-bar" : ""}>
      <PageHeader title={free ? "Freebies" : "Walk-ins"} section="Transactions" actions={modeSwitch} />

      <div className="d-none d-md-block">
        <StatGrid stats={statsFor(free, checkout.stats)} loading={!checkout.stats} />
      </div>

      <div className="pos-layout">
        <section className="card dt-card-wrap pos-catalog-card" aria-label="Items">
          <TableToolbar search={checkout.search} onSearch={checkout.setSearch} placeholder="Search items to add" />
          <div className="pos-catalog-body">
            <Catalog items={checkout.items} loading={checkout.loading} free={free} qtyOf={checkout.qtyOf} setQty={checkout.setQty} />
          </div>
          <TablePagination
            page={checkout.page}
            pageSize={checkout.pageSize}
            total={checkout.totalItems}
            onPage={checkout.setPage}
            disabled={checkout.loading}
          />
        </section>

        <aside className="card pos-cart-card d-none d-md-flex" aria-labelledby="cart-side">
          <CartPanel free={free} checkout={checkout} onCheckout={handleCheckout} headingId="cart-side" />
        </aside>
      </div>

      {/* Phones: cart summary bar + bottom sheet */}
      {checkout.count > 0 && !sheetOpen && (
        <button type="button" className="pos-cart-bar d-md-none" onClick={() => setSheetOpen(true)}>
          <span className="pos-cart-bar-count">{checkout.count}</span>
          <span className="flex-grow-1 text-start">View cart</span>
          <span className="tabular-nums">{free ? "Free" : formatAmount(checkout.total)}</span>
        </button>
      )}
      <Offcanvas
        show={sheetOpen}
        onHide={() => setSheetOpen(false)}
        placement="bottom"
        className="pos-sheet d-md-none"
        aria-labelledby="cart-sheet"
      >
        <div className="pos-sheet-grip" aria-hidden="true" />
        <CartPanel free={free} checkout={checkout} onCheckout={handleCheckout} headingId="cart-sheet" />
      </Offcanvas>
    </div>
  );
};

export default CheckoutPage;
