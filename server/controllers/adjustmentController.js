import Product from "../models/Product.js";
import Item from "../models/Item.js";
import PriceAdjustment from "../models/PriceAdjustment.js";
import { escapeRegex } from "../utils/commonUtils.js";

const TARGET_MODELS = { Product, Item };

// Compute the adjusted price (never below 0)
const computeNewPrice = (oldPrice, adjustmentType, valueType, value) => {
  const delta = valueType === "percentage" ? (oldPrice * value) / 100 : value;

  let newPrice = oldPrice;
  if (adjustmentType === "markup") newPrice = oldPrice + delta;
  else if (adjustmentType === "discount") newPrice = oldPrice - delta;

  return Math.max(newPrice, 0);
};

// 📌 Apply new adjustment
export const applyAdjustment = async (req, res) => {
  try {
    const { targetType, targetId, adjustmentType, valueType, notes } = req.body;

    // Always force numeric value
    const value = Number(req.body.value);
    if (isNaN(value)) {
      return res.status(400).json({ message: "Invalid value: must be a number" });
    }

    const Model = targetType === "Product" ? Product : Item;
    const target = await Model.findById(targetId);
    if (!target) return res.status(404).json({ message: "Target not found" });

    const oldPrice = target.price;
    const newPrice = computeNewPrice(oldPrice, adjustmentType, valueType, value);

    target.price = newPrice;
    await target.save();

    const adjustment = await PriceAdjustment.create({
      targetType,
      targetId,
      adjustmentType,
      valueType,
      value,
      oldPrice,
      newPrice,
      appliedBy: req.user?._id,
      notes,
    });

    res.json({ message: "Adjustment applied", adjustment, newPrice });
  } catch (error) {
    console.error("applyAdjustment error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 📌 Get all adjustments with pagination & search
export const getAllAdjustments = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search || "").trim();

    // Escape user input so characters like "(" or "+" don't break the query
    const regex = new RegExp(escapeRegex(search), "i");
    const filter = search
      ? { $or: [{ notes: regex }, { adjustmentType: regex }, { valueType: regex }] }
      : {};

    const [adjustments, total] = await Promise.all([
      PriceAdjustment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("targetId", "name sku price")
        .populate("appliedBy", "username email")
        .lean(),
      PriceAdjustment.countDocuments(filter),
    ]);

    res.json({
      data: adjustments,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      total,
    });
  } catch (error) {
    console.error("getAllAdjustments error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// 📌 Get adjustments for a specific Product or Item
export const getAdjustmentsByTarget = async (req, res) => {
  try {
    const { targetType, targetId } = req.params;

    if (!TARGET_MODELS[targetType]) {
      return res.status(400).json({ message: "Invalid target type" });
    }

    const adjustments = await PriceAdjustment.find({ targetType, targetId })
      .sort({ createdAt: -1 })
      .populate("appliedBy", "username email")
      .lean();

    res.json({ data: adjustments });
  } catch (error) {
    console.error("getAdjustmentsByTarget error:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
