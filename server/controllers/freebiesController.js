// controllers/freebiesController.js
import ItemMovement from "../models/ItemMovement.js";
import FreebiesTransaction from "../models/FreebiesTransaction.js";
import { logAudit } from "../utils/auditLogger.js";
import { getCurrentMonthRange } from "../utils/dateUtils.js";
import { auditContext } from "../utils/requestUtils.js";
import { deductCartStock, getTopItemSummary } from "../utils/cartStockUtils.js";

export const createFreebiesTransaction = async (req, res) => {
  try {
    const { items, buyerName } = req.body;
    const userId = req.user?._id;
    const audit = auditContext(req);

    // Validates the whole cart first; never leaves stock partially deducted
    const lines = await deductCartStock(items);

    const [transaction] = await Promise.all([
      FreebiesTransaction.create({
        items: lines.map(({ item, quantity }) => ({
          item: item._id,
          quantity,
          price: 0, // required for schema
          total: 0, // required for schema
          referencePrice: item.retailPrice,
          referenceTotal: item.retailPrice * quantity,
        })),
        totalAmount: 0, // always zero for freebies
        buyerName: buyerName || "Freebies Customer",
        paymentMethod: "FREEBIE",
        isFreebie: true,
        createdBy: userId,
      }),
      // Inventory movements (price = 0 for freebies)
      ItemMovement.create(
        lines.map(({ item, quantity, balanceAfter }) => ({
          item: item._id,
          type: "OUT",
          quantity,
          price: 0,
          balanceAfter,
          reference: "FREEBIES",
          remarks: `Freebie issued to ${buyerName || "Customer"}`,
          createdBy: userId,
        }))
      ),
      // Audit per item
      ...lines.map(({ item, quantity, before, after }) =>
        logAudit({
          ...audit,
          action: "FREEBIE_ITEM_OUT",
          description: `Freebie issued: ${item.name} x${quantity}`,
          collectionName: "Item",
          documentId: item._id,
          before,
          after,
        })
      ),
    ]);

    await logAudit({
      ...audit,
      action: "CREATE_FREEBIES_TRANSACTION",
      description: `Freebie transaction created for ${buyerName || "Customer"}`,
      collectionName: "FreebiesTransaction",
      documentId: transaction._id,
      after: transaction.toObject(),
    });

    res.status(201).json({
      message: "Freebie transaction recorded successfully",
      transaction,
    });
  } catch (error) {
    if (!error.status) console.error("❌ Freebie Error:", error);
    res.status(error.status || 500).json({ message: error.message });
  }
};

export const getMonthlyFreebiesStats = async (req, res) => {
  try {
    const { start, end } = getCurrentMonthRange();

    const [stats] = await FreebiesTransaction.aggregate([
      { $match: { isFreebie: true, createdAt: { $gte: start, $lte: end } } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                transactionCount: { $sum: 1 },
                totalReferenceValue: { $sum: { $sum: "$items.referenceTotal" } },
              },
            },
          ],
          topItem: [
            { $unwind: "$items" },
            { $group: { _id: "$items.item", totalQty: { $sum: "$items.quantity" } } },
            { $sort: { totalQty: -1 } },
            { $limit: 1 },
          ],
        },
      },
    ]);

    const summary = stats?.summary[0] || { transactionCount: 0, totalReferenceValue: 0 };
    const avgTransactionValue =
      summary.transactionCount > 0
        ? summary.totalReferenceValue / summary.transactionCount
        : 0;

    res.json({
      range: { start, end },
      transactionCount: summary.transactionCount,
      totalReferenceValue: summary.totalReferenceValue,
      avgTransactionValue,
      topSellingItem: await getTopItemSummary(stats?.topItem[0], "Unknown"),
    });
  } catch (error) {
    console.error("❌ Freebies stats error:", error);
    res.status(500).json({ message: "Failed to fetch freebies stats" });
  }
};
