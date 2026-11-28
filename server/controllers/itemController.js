import moment from "moment-timezone";
import Item from "../models/Item.js";
import ItemMovement from "../models/ItemMovement.js";
import { normalizeText, normalizeString } from "../utils/commonUtils.js";
import { generateSKU } from "../utils/skuGenerator.js";
import { logAudit } from "../utils/auditLogger.js";
import { StatusEnum } from "../enums/enums.js";
import {
  auditContext,
  getPagination,
  buildSearchRegexes,
  getTodayRange,
  sumMovementsByType,
  countAndSumQuantity,
} from "../utils/requestUtils.js";

export const getAllItems = async (req, res) => {
  try {
    const { page, limit, skip } = getPagination(req.query, 10);
    const { search, rawRegex, normalizedRegex } = buildSearchRegexes(req.query.search);

    const match = search
      ? {
          $or: [
            { name: rawRegex },
            { reference: rawRegex },
            { description: rawRegex },
            { normalizedName: normalizedRegex },
            { normalizedDescription: normalizedRegex },
            { normalizedReference: normalizedRegex },
          ],
        }
      : {};

    const [result] = await Item.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const totalItems = result.total[0]?.count || 0;

    res.status(200).json({
      items: result.data,
      totalItems,
      totalPages: Math.max(Math.ceil(totalItems / limit), 1),
      currentPage: page,
      pageSize: limit,
    });
  } catch (error) {
    console.error("Get All Items Error:", error);
    res.status(500).json({ message: "Failed to fetch items", error: error.message });
  }
};

export const getItemById = async (req, res) => {
  try {
    const item = await Item.findById(req.params.id).lean();
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    res.status(200).json(item);
  } catch (error) {
    console.error("Get Item By ID Error:", error);
    res.status(500).json({ message: "Failed to fetch item", error: error.message });
  }
};

export const addItem = async (req, res) => {
  try {
    const {
      name,
      price,
      retailPrice,
      description,
      quantity,
      unit,
      variant,
      supplier,
      location,
      status,
      reference,
      remarks,
      createdBy,
    } = req.body;

    const normalizedName = normalizeString(normalizeText(name));
    const normalizedVariant = normalizeString(normalizeText(variant || ""));

    if (await Item.exists({ normalizedName, normalizedVariant })) {
      return res.status(400).json({
        message: `Item with name "${name}" and variant "${variant || "N/A"}" already exists.`,
      });
    }

    const newItem = await Item.create({
      name,
      price,
      retailPrice,
      sku: generateSKU({ name, category: "", variant, size: "" }),
      description,
      quantity,
      unit,
      variant,
      supplier,
      location,
      status,
    });

    await Promise.all([
      newItem.quantity > 0 &&
        ItemMovement.create({
          item: newItem._id,
          type: "IN",
          quantity: newItem.quantity,
          price: newItem.price,
          balanceAfter: newItem.quantity,
          reference: reference || "Initial Stock",
          location,
          remarks: remarks || "Initial stock added with item creation",
          createdBy,
        }),
      logAudit({
        ...auditContext(req),
        action: "ADD_ITEM",
        description: `Added new item: ${newItem.name}, Variant: ${
          newItem.variant || "N/A"
        }, SKU: ${newItem.sku}, quantity: ${quantity}`,
        collectionName: "Item",
        documentId: newItem._id,
        before: null,
        after: newItem.toObject(),
      }),
    ]);

    res.status(201).json(newItem);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const restockItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { price, retailPrice, reference, location, remarks } = req.body;
    // Cast so a string quantity ("5") is added, not concatenated
    const quantity = Number(req.body.quantity);

    if (!quantity || quantity <= 0) {
      return res.status(400).json({ message: "Quantity must be greater than 0" });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const before = item.toObject();

    item.quantity += quantity;
    item.status = StatusEnum.AVAILABLE;
    if (price) {
      item.price = price;
      item.retailPrice = retailPrice;
    }
    await item.save();

    await Promise.all([
      ItemMovement.create({
        item: item._id,
        type: "IN",
        quantity,
        price: item.price,
        balanceAfter: item.quantity,
        reference: reference || "Restock",
        location: location || item.location,
        remarks: remarks || "",
        createdBy: req.user?._id || null,
      }),
      logAudit({
        ...auditContext(req),
        action: "RESTOCK_ITEM",
        description: `Restocked item: ${item.name}, quantity: ${quantity}, new balance: ${item.quantity}`,
        collectionName: "Item",
        documentId: item._id,
        before,
        after: item.toObject(),
      }),
    ]);

    res.status(200).json({ message: "Item restocked successfully", item });
  } catch (error) {
    console.error("Restock Item Error:", error);
    res.status(500).json({ message: "Failed to restock item", error: error.message });
  }
};

const UPDATABLE_ITEM_FIELDS = [
  "name", "variant", "description", "price", "retailPrice", "location", "status",
];

export const updateItem = async (req, res) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    const before = item.toObject();
    const oldPrice = item.price;

    for (const field of UPDATABLE_ITEM_FIELDS) {
      if (req.body[field] !== undefined) item[field] = req.body[field];
    }

    const updatedItem = await item.save();

    // Reprice all movements in one write instead of saving them one by one.
    // Compare the saved (number) price: form data sends price as a string, so
    // the old check was always true and rewrote every movement on each edit.
    if (updatedItem.price !== oldPrice) {
      const newPrice = updatedItem.price;
      await ItemMovement.updateMany({ item: updatedItem._id }, [
        { $set: { price: newPrice, totalValue: { $multiply: ["$quantity", newPrice] } } },
      ]);
    }

    await logAudit({
      ...auditContext(req),
      action: "UPDATE_ITEM",
      description: `Updated item: ${updatedItem.name}, ID: ${updatedItem._id}`,
      collectionName: "Item",
      documentId: updatedItem._id,
      before,
      after: updatedItem.toObject(),
    });

    res.status(200).json({ message: "Item updated successfully", item: updatedItem });
  } catch (error) {
    console.error("Update Item Error:", error);
    res.status(500).json({ message: "Failed to update item", error: error.message });
  }
};

export const deleteItem = async (req, res) => {
  try {
    const { id } = req.params;

    const before = await Item.findById(id).lean();
    if (!before) {
      return res.status(404).json({ message: "Item not found" });
    }

    await Promise.all([
      ItemMovement.deleteMany({ item: id }),
      Item.deleteOne({ _id: id }),
    ]);

    await logAudit({
      ...auditContext(req),
      action: "DELETE_ITEM",
      description: `Deleted item: ${before.name} (${before.variant || "No Variant"})`,
      collectionName: "Item",
      documentId: id,
      before,
      after: null,
    });

    res.status(200).json({ message: "Item deleted successfully" });
  } catch (error) {
    console.error("Delete Item Error:", error);
    res.status(500).json({ message: "Failed to delete item", error: error.message });
  }
};

export const getInventoryStats = async (req, res) => {
  try {
    const { start, end } = getTodayRange(moment);

    // Sum in the database instead of loading every item/movement into memory
    const [available, movements] = await Promise.all([
      countAndSumQuantity(Item, { status: StatusEnum.AVAILABLE }),
      sumMovementsByType(ItemMovement, "type", {
        createdAt: { $gte: start, $lte: end },
      }),
    ]);

    res.json({
      availableItemCount: available.count,
      totalAvailableQuantity: available.quantity,
      totalInToday: movements.IN,
      totalOutToday: movements.OUT,
    });
  } catch (error) {
    console.error("Error getting inventory stats:", error);
    res.status(500).json({ message: "Server error" });
  }
};
