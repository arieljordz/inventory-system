// utils/itemUtils.js
import mongoose from "mongoose";
import Item from "../models/Item.js";

// Validate and parse components array
export const validateComponents = async (components) => {
  let parsed = components;

  // ✅ Parse JSON if it's a string
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch (err) {
      console.error("Failed to parse components JSON:", err);
      return [];
    }
  }

  // ✅ Ensure it's an array
  if (!Array.isArray(parsed)) {
    console.warn("Components is not an array");
    return [];
  }

  // Normalize entries and drop malformed ones
  const candidates = [];
  for (const comp of parsed) {
    if (!comp?.item || !comp?.qty) continue;

    // comp.item may be an id string or { _id: "..." }
    const itemId =
      typeof comp.item === "object" && comp.item._id ? comp.item._id : comp.item;

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      console.warn(`Invalid ObjectId: ${itemId}`);
      continue;
    }
    candidates.push({ itemId: String(itemId), qty: comp.qty });
  }

  if (candidates.length === 0) return [];

  // ✅ One query for all components instead of one per component
  const existing = await Item.find(
    { _id: { $in: candidates.map((c) => c.itemId) } },
    { _id: 1 }
  ).lean();
  const idMap = new Map(existing.map((doc) => [String(doc._id), doc._id]));

  const validComponents = [];
  for (const { itemId, qty } of candidates) {
    const id = idMap.get(itemId);
    if (!id) {
      console.warn(`Item not found: ${itemId}`);
      continue;
    }
    validComponents.push({ item: id, qty });
  }

  return validComponents;
};
