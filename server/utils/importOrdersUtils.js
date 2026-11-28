import Product from "../models/Product.js";
import Order from "../models/Order.js";
import InventoryDetail from "../models/InventoryDetail.js";
import { StatusEnum } from "../enums/enums.js";
import { logAudit } from "./auditLogger.js";
import { updateItemQuantities } from "./itemQuantityUtils.js";
import { auditContext } from "./requestUtils.js";

// --- Platform configuration for orders---
export const orderPlatformConfigs = {
  shopee: {
    sheetName: "orders",
    fieldMap: {
      platformOrderId: "Order ID",
      orderNumber: "Order ID",
      name: "Product Name",
      courier: "Shipping Option",
      variant: "Variation Name",
      quantity: "Quantity",
      price: "Original Price",
      orderDate: "Order Creation Date",
    },
  },
  tiktok: {
    sheetName: "OrderSKUList",
    fieldMap: {
      platformOrderId: "Order ID",
      orderNumber: "Order ID",
      name: "Product Name",
      courier: "Delivery Option",
      variant: "Variation",
      quantity: "Quantity",
      price: "SKU Unit Original Price",
      orderDate: "Created Time",
    },
  },
  lazada: {
    sheetName: "sheet1",
    fieldMap: {
      platformOrderId: "orderItemId",
      orderNumber: "orderNumber",
      name: "itemName",
      courier: "shippingProviderType",
      variant: "variation",
      quantity: "Quantity",
      price: "unitPrice",
      orderDate: "createTime",
    },
  },
};

// --- Helper: Re-import existing order ---
export const handleReimportOrder = async ({
  existingOrder,
  product,
  quantity,
  price,
  platform,
  platformOrderId,
  orderNumber,
  courier,
  req,
}) => {
  const oldQty = existingOrder.quantity;
  const qtyDiff = quantity - oldQty;

  if (qtyDiff === 0) {
    return {
      type: "skipped",
      data: {
        platformOrderId,
        reason: "Order already imported",
      },
    };
  }

  if (qtyDiff > 0 && qtyDiff > product.quantity) {
    return {
      type: "skipped",
      data: {
        platformOrderId,
        reason: "Insufficient stock for Product",
      },
    };
  }

  try {
    await updateItemQuantities(product, qtyDiff, {
      userId: req.user?._id,
      platformOrderId,
      platform,
      courier,
    });

    existingOrder.quantity = quantity;
    existingOrder.price = price;
    existingOrder.orderNumber = orderNumber;

    const [, inventoryDetail, updatedProduct] = await Promise.all([
      existingOrder.save(),
      InventoryDetail.findOneAndUpdate(
        { order: existingOrder._id },
        { quantity, remarks: `Adjusted order - Order ID: ${platformOrderId}` },
        { new: true, runValidators: true }
      ),
      Product.findById(product._id),
    ]);

    await logAudit({
      ...auditContext(req),
      action: "REIMPORT_ORDER",
      description: `Adjusted imported order from ${platform} with Order ID: ${platformOrderId}`,
      collectionName: "Order",
      documentId: existingOrder._id,
      before: { oldQuantity: oldQty },
      after: { newQuantity: quantity },
    });

    return {
      type: "imported",
      data: {
        platformOrderId,
        product: updatedProduct,
        order: existingOrder,
        inventoryDetail,
        adjustment: true,
        reason: "Re-Imported Order, quantity updated",
      },
    };
  } catch (err) {
    return {
      type: "skipped",
      data: {
        platformOrderId,
        reason: `Re-import failed: ${err.message}`,
      },
    };
  }
};

// --- Helper: Create new order ---
export const handleNewOrder = async ({
  product,
  quantity,
  price,
  platform,
  platformOrderId,
  orderNumber,
  courier,
  orderDate,
  req,
}) => {
  if (quantity > product.quantity) {
    return {
      type: "skipped",
      data: { platformOrderId, reason: "Insufficient stock for Product" },
    };
  }

  const order = await Order.create({
    product: product._id,
    quantity,
    price,
    platform,
    platformOrderId,
    orderNumber,
    courier,
    orderDate,
    remarks: "On process - imported orders",
  });

  try {
    await updateItemQuantities(product, quantity, {
      userId: req.user?._id,
      platformOrderId,
      platform,
      courier,
    });
  } catch (err) {
    // Remove the order we just created. Leaving it made a later re-import see
    // it as "already imported", so its stock was never deducted.
    await Order.deleteOne({ _id: order._id });
    return {
      type: "skipped",
      data: {
        platformOrderId,
        reason: err.message,
      },
    };
  }

  const [inventoryDetail, updatedProduct] = await Promise.all([
    InventoryDetail.create({
      product: product._id,
      order: order._id,
      movementType: "OUT",
      quantity,
      courier,
      platform,
      status: StatusEnum.ON_PROCESS,
      remarks: `On process - Order ID: ${platformOrderId}`,
    }),
    Product.findById(product._id),
  ]);

  await logAudit({
    ...auditContext(req),
    action: "IMPORT_ORDER",
    description: `Imported order from ${platform} with Order ID: ${platformOrderId}`,
    collectionName: "Order",
    documentId: order._id,
    before: null,
    after: { order, inventoryDetail, product: updatedProduct },
  });

  return {
    type: "imported",
    data: {
      platformOrderId,
      product: updatedProduct,
      order,
      inventoryDetail,
      adjustment: false,
      reason: "Imported Order",
    },
  };
};
