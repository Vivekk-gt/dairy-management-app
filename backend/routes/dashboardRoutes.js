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
      allTransactions,
      allPayments,
      recentTransactions
    ] = await Promise.all([
      Transaction.find({ companyId, date: { $gte: todayStart, $lte: todayEnd } }).lean(),
      Payment.find({ companyId, date: { $gte: todayStart, $lte: todayEnd } }).lean(),
      User.find({ companyId }).select("name").lean(),
      Transaction.find({ companyId }).lean(),
      Payment.find({ companyId }).lean(),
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

    // 3. Total Pending (Aggregate)
    const userBalances = {};
    allUsers.forEach(u => userBalances[u._id] = { name: u.name, balance: 0 });

    allTransactions.forEach(t => {
      if (userBalances[t.personId]) {
        const sum = t.items.reduce((s, it) => s + it.total, 0);
        // Delivery increases balance (user owes more), Collection decreases it? 
        // Actually, usually: Delivery = user owes, Collection = user paid (but sometimes collection is recorded as a transaction type)
        if (t.type === 'delivery') userBalances[t.personId].balance += sum;
        else userBalances[t.personId].balance -= sum;
      }
    });

    allPayments.forEach(p => {
      if (userBalances[p.personId]) {
        userBalances[p.personId].balance -= p.amount;
      }
    });

    const topPending = Object.entries(userBalances)
      .map(([id, data]) => ({ id, name: data.name, pending: data.balance }))
      .filter(u => u.pending > 0)
      .sort((a, b) => b.pending - a.pending);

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
