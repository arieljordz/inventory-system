// controllers/walkInController.js
import ItemMovement from "../models/ItemMovement.js";
import WalkInTransaction from "../models/WalkInTransaction.js";
import { logAudit } from "../utils/auditLogger.js";
import { getCurrentMonthRange } from "../utils/dateUtils.js";
import { auditContext } from "../utils/requestUtils.js";
import { deductCartStock, getTopItemSummary } from "../utils/cartStockUtils.js";

export const createWalkInTransaction = async (req, res) => {
  try {
    const { items, buyerName, paymentMethod } = req.body;
    const userId = req.user?._id;

    // Validates the whole cart first; never leaves stock partially deducted
    const lines = await deductCartStock(items);

    const transactionItems = lines.map(({ item, quantity }) => ({
      item: item._id,
      quantity,
      price: item.price,
      total: item.price * quantity,
    }));
    const totalAmount = transactionItems.reduce((sum, line) => sum + line.total, 0);

    const [walkInTransaction] = await Promise.all([
      WalkInTransaction.create({
        items: transactionItems,
        totalAmount,
        buyerName: buyerName || "Walk-in Customer",
        paymentMethod: paymentMethod || "Cash",
        createdBy: userId,
      }),
      // create() with an array still runs the save hooks (totalValue, etc.)
      ItemMovement.create(
        lines.map(({ item, quantity, balanceAfter }) => ({
          item: item._id,
          type: "OUT",
          quantity,
          price: item.price,
          balanceAfter,
          reference: "WALK_IN",
          remarks: `Walk-in purchase by ${buyerName || "Customer"}`,
          createdBy: userId,
        }))
      ),
    ]);

    await logAudit({
      ...auditContext(req),
      action: "CREATE_WALKIN_TRANSACTION",
      description: `Created walk-in transaction for ${
        buyerName || "Customer"
      } with total ₱${totalAmount}`,
      collectionName: "WalkInTransaction",
      documentId: walkInTransaction._id,
      before: null,
      after: walkInTransaction.toObject(),
    });

    res.status(201).json({
      message: "Walk-in transaction recorded successfully",
      transaction: walkInTransaction,
    });
  } catch (error) {
    if (!error.status) console.error("❌ Walk-in Error:", error);
    res.status(error.status || 500).json({ message: error.message });
  }
};

export const getMonthlyWalkInStats = async (req, res) => {
  try {
    const { start: startDate, end: endDate } = getCurrentMonthRange();

    const [stats] = await WalkInTransaction.aggregate([
      { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalSales: { $sum: "$totalAmount" },
                transactionCount: { $sum: 1 },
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

    const totals = stats?.totals[0] || { totalSales: 0, transactionCount: 0 };
    const avgTransactionValue =
      totals.transactionCount > 0 ? totals.totalSales / totals.transactionCount : 0;

    res.json({
      range: { start: startDate, end: endDate },
      totalSales: totals.totalSales,
      transactionCount: totals.transactionCount,
      avgTransactionValue,
      topSellingItem: await getTopItemSummary(stats?.topItem[0], "Unknown Item"),
    });
  } catch (err) {
    console.error("❌ Error getting monthly walk-in stats:", err);
    res.status(500).json({ message: "Failed to fetch monthly walk-in stats" });
  }
};
