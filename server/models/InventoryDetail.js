import mongoose from "mongoose";
import { StatusEnum } from "../enums/enums.js";

const inventoryDetailSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
    },
    movementType: {
      type: String,
      enum: ["IN", "OUT"],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    courier: {
      type: String,
      default: "",
    },
    platform: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: Object.values(StatusEnum),
      default: StatusEnum.ON_PROCESS,
    },
    remarks: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

// Per-product lookups (delete) and today's stats
inventoryDetailSchema.index({ product: 1 });
// Order re-import looks up the record for an order
inventoryDetailSchema.index({ order: 1 });
inventoryDetailSchema.index({ createdAt: 1 });

export default mongoose.model("InventoryDetail", inventoryDetailSchema);
