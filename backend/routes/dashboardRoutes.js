const express = require("express");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");
const User = require("../models/user");
const router = express.Router();

router.get("/summary", async (req, res) => {
  try {
    const { companyId } = req;
    
    // We want today's stats and overall pending
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [
      todayTransactions,
      todayPayments,
      allUsers,
      recentTransactions
    ] = await Promise.all([
      Transaction.find({ companyId, date: { $gte: todayStart, $lte: todayEnd } }).lean(),
      Payment.find({ companyId, date: { $gte: todayStart, $lte: todayEnd } }).lean(),
      User.find({ companyId }).select("name").lean(),
      Transaction.find({ companyId })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("personId", "name")
        .populate("items.productId", "name unit")
        .lean()
    ]);


    // 1. Today's Delivery Amount
    const totalDeliveredToday = todayTransactions
      .filter(t => t.type === 'delivery')
      .reduce((sum, t) => sum + t.items.reduce((s, item) => s + item.total, 0), 0);

    // 2. Today's Collected Amount (Payments + Collection Transactions)
    const collectedFromTransactions = todayTransactions
      .filter(t => t.type === 'collection')
      .reduce((sum, t) => sum + t.items.reduce((s, item) => s + item.total, 0), 0);
    
    const totalCollectedToday = totalPayments.reduce((sum, p) => sum + p.amount, 0) + collectedFromTransactions;

    // 3. Optimized Top Pending (All-Time) Aggregation
    const topPending = await Transaction.aggregate([
      { $match: { companyId: req.companyId } },
      { $unwind: "$items" },
      { $group: {
        _id: "$personId",
        totalDelivered: { 
          $sum: { $cond: [{ $eq: ["$type", "delivery"] }, "$items.total", 0] }
        },
        totalCollected: {
          $sum: { $cond: [{ $eq: ["$type", "collection"] }, "$items.total", 0] }
        }
      }},
      { $lookup: {
        from: "payments",
        localField: "_id",
        foreignField: "personId",
        pipeline: [
          { $match: { companyId: req.companyId } },
          { $group: { _id: null, totalPaid: { $sum: "$amount" } } }
        ],
        as: "paymentData"
      }},
      { $addFields: {
        totalPaid: { $ifNull: [{ $arrayElemAt: ["$paymentData.totalPaid", 0] }, 0] }
      }},
      { $addFields: {
        pending: { $subtract: [{ $subtract: ["$totalDelivered", "$totalCollected"] }, "$totalPaid"] }
      }},
      { $match: { pending: { $gt: 0 } } },
      { $sort: { pending: -1 } },
      { $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "userInfo"
      }},
      { $project: {
        _id: 1,
        pending: 1,
        name: { $arrayElemAt: ["$userInfo.name", 0] },
        phone: { $arrayElemAt: ["$userInfo.phone", 0] }
      }}
    ]);

    const totalPendingOverall = topPending.reduce((s, u) => s + u.pending, 0);



    // Prepare activity format similar to what frontend expects
    const activity = recentTransactions.map(t => ({
      type: 'transaction',
      text: `${t.personId?.name || 'User'} - ${t.items[0]?.productId?.name || 'Item'} (${t.items[0]?.quantity}${t.items[0]?.productId?.unit || ''})`,
      date: t.createdAt
    }));

    res.json({
      summary: {
        totalRevenue: totalDeliveredToday,
        totalCollected: totalCollectedToday,
        totalPending: totalPendingOverall,
        totalPaymentsToday: totalPayments.reduce((s, p) => s + p.amount, 0)
      },
      topPending: topPending.slice(0, 5),
      activity,
      // For compatibility with current UI expectations if any
      productSummary: [] // Could be added if needed, but summary is the focus
    });

  } catch (error) {
    console.error("Dashboard optimization error:", error);
    res.status(500).json({ error: "Failed to fetch dashboard summary" });
  }
});

module.exports = router;
