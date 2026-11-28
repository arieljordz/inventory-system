// utils/cartStockUtils.js
// Stock deduction for item carts (walk-ins, freebies).
import mongoose from "mongoose";
import Item from "../models/Item.js";

// Error carrying an HTTP status for the controller to send
export class StockError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Deduct stock for a cart of { itemId, quantity }.
 *
 * Validates the whole cart before touching stock, then decrements each item
 * atomically (only if enough stock remains). If any decrement fails, the ones
 * already applied are reverted, so a failed checkout never leaves stock
 * partially deducted.
 *
 * Returns one line per cart entry with before/after item snapshots and the
 * running balance, in cart order (duplicate items stay separate lines).
 */
export const deductCartStock = async (cart) => {
  if (!Array.isArray(cart) || cart.length === 0) {
    throw new StockError(400, "No items provided");
  }

  // Normalize and validate input; merge duplicate items for the stock check
  const lines = [];
  const totals = new Map();
  for (const entry of cart) {
    const id = String(entry?.itemId ?? "");
    const quantity = Number(entry?.quantity);
    if (!mongoose.isValidObjectId(id)) throw new StockError(400, "Invalid item");
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new StockError(400, "Quantity must be greater than 0");
    }
    lines.push({ id, quantity });
    totals.set(id, (totals.get(id) || 0) + quantity);
  }

  // One query for all items
  const found = await Item.find({ _id: { $in: [...totals.keys()] } }).lean();
  const before = new Map(found.map((doc) => [String(doc._id), doc]));

  for (const [id, qty] of totals) {
    const item = before.get(id);
    if (!item) throw new StockError(404, "Item not found");
    if (item.quantity < qty) throw new StockError(400, `Insufficient stock for ${item.name}`);
  }

  // Apply atomically; roll back on failure (e.g. stock changed meanwhile)
  const after = new Map();
  try {
    for (const [id, qty] of totals) {
      const updated = await Item.findOneAndUpdate(
        { _id: id, quantity: { $gte: qty } },
        { $inc: { quantity: -qty } },
        { new: true }
      ).lean();
      if (!updated) {
        throw new StockError(400, `Insufficient stock for ${before.get(id).name}`);
      }
      after.set(id, updated);
    }
  } catch (error) {
    await Promise.all(
      [...after.keys()].map((id) =>
        Item.updateOne({ _id: id }, { $inc: { quantity: totals.get(id) } })
      )
    );
    throw error;
  }

  // Per-line running balances, matching the old one-at-a-time behaviour
  const running = new Map([...before].map(([id, doc]) => [id, doc.quantity]));
  return lines.map(({ id, quantity }) => {
    const balanceBefore = running.get(id);
    const balanceAfter = balanceBefore - quantity;
    running.set(id, balanceAfter);
    return {
      item: after.get(id),
      quantity,
      balanceAfter,
      before: { ...before.get(id), quantity: balanceBefore },
      after: { ...after.get(id), quantity: balanceAfter },
    };
  });
};

// Fetch name/sku for a "top item" stat
export const getTopItemSummary = async (topItem, fallbackName) => {
  if (!topItem?._id) return null;
  const item = await Item.findById(topItem._id).select("name sku").lean();
  return {
    name: item?.name || fallbackName,
    sku: item?.sku || "",
    quantity: topItem.totalQty,
  };
};
