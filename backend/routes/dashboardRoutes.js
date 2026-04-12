const express = require("express");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");
const User = require("../models/user");
const Product = require("../models/product");
const router = express.Router();

router.get("/summary", async (req, res) => {
  try {
    const { companyId } = req;
    
    // Time windows
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // 1. Fetch all data safely using .lean()
    const [
      allUsers,
      allProducts,
      allTransactions,
      allPayments
    ] = await Promise.all([
      User.find({ companyId }).select("name phone").lean(),
      Product.find({ companyId }).select("name unit").lean(),
      Transaction.find({ companyId }).lean(),
      Payment.find({ companyId }).lean()
    ]);

    // Prepare lookup maps
    const userMap = {};
    allUsers.forEach(u => { userMap[u._id.toString()] = { name: u.name || "Unknown", phone: u.phone || "-" }; });
    
    const productMap = {};
    allProducts.forEach(p => { productMap[p._id.toString()] = { name: p.name || "Milk", unit: p.unit || "" }; });

    // 2. Process Statistics
    let totalRevenueToday = 0;
    let totalCollectedToday = 0;
    let totalPaymentsToday = 0;
    const userBalances = {};

    // Initial balances
    allUsers.forEach(u => {
      userBalances[u._id.toString()] = { delivered: 0, paid: 0 };
    });

    // Process Transactions
    allTransactions.forEach(t => {
      if (!t.personId) return;
      const pid = t.personId.toString();
      if (!userBalances[pid]) userBalances[pid] = { delivered: 0, paid: 0 };

      const sum = (t.items || []).reduce((s, it) => s + (it.total || 0), 0);
      
      // All-time balance
      if (t.type === 'delivery') userBalances[pid].delivered += sum;
      else userBalances[pid].paid += sum; // Collection transactions act as payments

      // Today's summary (check t.date or t.createdAt)
      const date = t.date ? new Date(t.date) : (t.createdAt ? new Date(t.createdAt) : null);
      if (date && date >= todayStart && date <= todayEnd) {
        if (t.type === 'delivery') totalRevenueToday += sum;
        else totalCollectedToday += sum;
      }
    });

    // Process Payments
    allPayments.forEach(p => {
      if (!p.personId) return;
      const pid = p.personId.toString();
      if (!userBalances[pid]) userBalances[pid] = { delivered: 0, paid: 0 };

      const amt = p.amount || 0;
      userBalances[pid].paid += amt;

      const date = p.date ? new Date(p.date) : (p.createdAt ? new Date(p.createdAt) : null);
      if (date && date >= todayStart && date <= todayEnd) {
        totalPaymentsToday += amt;
      }
    });

    totalCollectedToday += totalPaymentsToday;

    // 3. Finalize Top Pending (Accurate All-Time)
    const result = Object.entries(userBalances).map(([id, data]) => {
      const user = userMap[id] || { name: "Deleted User", phone: "-" };
      return {
        id,
        name: user.name,
        phone: user.phone,
        pending: data.delivered - data.paid,
        totalDelivered: data.delivered,
        totalPaid: data.paid
      };
    }).filter(u => u.pending > 0);

    result.sort((a, b) => b.pending - a.pending);
    
    const topPending = result.slice(0, 5);
    const totalPendingOverall = result.reduce((s, u) => s + u.pending, 0);

    // 4. Today product summary
    const productStats = {};
    const todayPopulated = await Transaction.find({ companyId: req.companyId, date: { $gte: todayStart, $lte: todayEnd } })
      .populate('items.productId');

    todayPopulated.forEach((t) => {
      (Array.isArray(t.items) ? t.items : []).forEach((item) => {
        const name = item.productId?.name || 'Unknown';
        const unit = item.productId?.unit || '';
        if (!productStats[name]) productStats[name] = { qty: 0, unit };
        productStats[name].qty += item.quantity || 0;
      });
    });

    // 5. Activity List
    const activity = [
      ...allTransactions.slice(-20).map(t => {
        const user = userMap[t.personId?.toString()] || { name: "User" };
        const prod = productMap[t.items?.[0]?.productId?.toString()] || { name: "Milk", unit: "" };
        const qty = t.items?.[0]?.quantity || 0;
        return {
          type: 'transaction',
          text: `${user.name} - ${prod.name} (${qty}${prod.unit})`,
          date: t.date || t.createdAt
        };
      }),
      ...allPayments.slice(-20).map(p => {
        const user = userMap[p.personId?.toString()] || { name: "User" };
        return {
          type: 'payment',
          text: `${user.name} paid ₹${p.amount || 0}`,
          date: p.date || p.createdAt
        };
      })
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

    // 5. Success Response
    res.json({
      summary: {
        totalRevenue: totalRevenueToday,
        totalCollected: totalCollectedToday,
        totalPending: totalPendingOverall,
        totalPaymentsToday: totalPaymentsToday
      },
      topPending,
      activity,
      productSummary: Object.entries(productStats).map(([name, data]) => ({ name, qty: data.qty, unit: data.unit }))
    });

  } catch (error) {
    console.error("Dashboard API Crash Caught:", error);
    // Safe fallback to prevent frontend 500 error
    res.status(200).json({
      summary: { totalRevenue: 0, totalCollected: 0, totalPending: 0, totalPaymentsToday: 0 },
      topPending: [],
      activity: [],
      productSummary: []
    });
  }
});


module.exports = router;
