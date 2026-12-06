const express = require("express");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");
const User = require("../models/user");
const Product = require("../models/product");
const { getBusinessMonthKey, startOfBusinessDay, endOfBusinessDay, startOfBusinessMonth } = require("../utils/businessDate");
const router = express.Router();

router.get("/summary", async (req, res) => {
  try {
    const { companyId } = req;
    
    // Time windows
    const todayStart = startOfBusinessDay();
    const todayEnd = endOfBusinessDay();

    // 1. Fetch all data safely using .lean()
    const [
      allUsers,
      allProducts,
      allTransactions,
      allPayments
    ] = await Promise.all([
      User.find({ companyId }).select("name phone role").lean(),
      Product.find({ companyId }).select("name unit").lean(),
      Transaction.find({ companyId }).lean(),
      Payment.find({ companyId }).lean()
    ]);

    // Prepare lookup maps
    const userMap = {};
    allUsers.forEach(u => {
      userMap[u._id.toString()] = { name: u.name || "Unknown", phone: u.phone || "-", role: u.role };
    });
    
    const productMap = {};
    allProducts.forEach(p => { productMap[p._id.toString()] = { name: p.name || "Milk", unit: p.unit || "" }; });

    // 2. Process Statistics
    let totalRevenueToday = 0;
    let totalPaymentsCollected = 0;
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
      if (userMap[pid]?.role === 'consumer') {
        if (t.type === 'delivery') userBalances[pid].delivered += sum;
      }

      // Today's summary (check t.date or t.createdAt)
      const date = t.date ? new Date(t.date) : (t.createdAt ? new Date(t.createdAt) : null);
      if (date && date >= todayStart && date <= todayEnd) {
        if (userMap[pid]?.role === 'consumer' && t.type === 'delivery') totalRevenueToday += sum;
      }
    });

    // Process Payments
    allPayments.forEach(p => {
      if (!p.personId) return;
      const pid = p.personId.toString();
      if (!userBalances[pid]) userBalances[pid] = { delivered: 0, paid: 0 };

      const amt = p.amount || 0;
      if (userMap[pid]?.role === 'consumer') {
        userBalances[pid].paid += amt;
        totalPaymentsCollected += amt;
      }

      const date = p.date ? new Date(p.date) : (p.createdAt ? new Date(p.createdAt) : null);
      if (date && date >= todayStart && date <= todayEnd) {
        if (userMap[pid]?.role === 'consumer') totalPaymentsToday += amt;
      }
    });

    // 3. Finalize Top Pending (Accurate All-Time)
    const result = Object.entries(userBalances).map(([id, data]) => {
      const user = userMap[id] || { name: "Deleted User", phone: "-", role: "unknown" };
      return {
        id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        pending: data.delivered - data.paid,
        totalDelivered: data.delivered,
        totalPaid: data.paid
      };
    }).filter(u => u.role === 'consumer' && u.pending > 0);

    result.sort((a, b) => b.pending - a.pending);
    
    const topPending = result.slice(0, 5);
    const totalPendingOverall = result.reduce((s, u) => s + u.pending, 0);

    // 4. Today product summary
    const productStats = {};
    const todayPopulated = await Transaction.find({ companyId: req.companyId, type: 'delivery', date: { $gte: todayStart, $lte: todayEnd } })
      .populate('items.productId');

    todayPopulated.forEach((t) => {
      (Array.isArray(t.items) ? t.items : []).forEach((item) => {
        const name = item.productId?.name || 'Unknown';
        const unit = item.productId?.unit || '';
        const key = `${name}::${unit}`;
        if (!productStats[key]) productStats[key] = { name, qty: 0, unit, consumerIds: new Set() };
        productStats[key].qty += item.quantity || 0;
        if (t.personId) productStats[key].consumerIds.add(t.personId.toString());
      });
    });

    // 5. Activity List
    const activity = [
      ...allTransactions.map(t => {
        const user = userMap[t.personId?.toString()] || { name: "User" };
        return {
          type: 'entry',
          text: `${user.name} recorded ${t.type === 'collection' ? 'a collection' : 'a delivery'}`,
          personName: user.name,
          userId: t.personId?.toString(),
          date: t.date || t.createdAt,
          items: (t.items || []).map(item => {
            const product = productMap[item.productId?.toString()] || { name: "Product", unit: "" };
            return { name: product.name, unit: product.unit, quantity: item.quantity || 0 };
          }),
          amount: (t.items || []).reduce((sum, item) => sum + (item.total || 0), 0)
        };
      }),
      ...allPayments.map(p => {
        const user = userMap[p.personId?.toString()] || { name: "User" };
        return {
          type: 'payment',
          text: `${user.name} payment ₹${p.amount || 0}`,
          personName: user.name,
          userId: p.personId?.toString(),
          role: user.role,
          amount: p.amount || 0,
          mode: p.mode,
          date: p.date || p.createdAt
        };
      })
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

    // 5. Success Response
    res.json({
      summary: {
        totalRevenue: totalRevenueToday,
        totalCollected: totalPaymentsCollected,
        totalPending: totalPendingOverall,
        totalPaymentsToday: totalPaymentsToday
      },
      topPending,
      activity,
      productSummary: Object.values(productStats).map(data => ({ name: data.name, qty: data.qty, unit: data.unit, consumerCount: data.consumerIds.size }))
    });

  } catch (error) {
    console.error("Dashboard API Crash Caught:", error);
    // Safe fallback to prevent frontend 500 error
    res.status(500).json({ error: "Dashboard summary could not be loaded" });
  }
});

router.get("/monthly", async (req, res) => {
  try {
    const month = req.query.month;
    if (!/^\d{4}-\d{2}$/.test(month || "")) {
      return res.status(400).json({ error: "month must use YYYY-MM format" });
    }
    const [year, monthNumber] = month.split("-").map(Number);
    if (monthNumber < 1 || monthNumber > 12) return res.status(400).json({ error: "Invalid month" });
    const monthStart = startOfBusinessMonth(year, monthNumber);
    const nextMonthStart = startOfBusinessMonth(year, monthNumber + 1);

    const [consumers, transactions, payments] = await Promise.all([
      User.find({ companyId: req.companyId, role: "consumer" }).select("_id").lean(),
      Transaction.find({ companyId: req.companyId, type: "delivery" }).select("personId type date createdAt items").populate("items.productId", "name unit").lean(),
      Payment.find({ companyId: req.companyId }).select("personId amount date createdAt").lean()
    ]);
    const consumerIds = new Set(consumers.map(user => user._id.toString()));
    const eventsByConsumer = new Map();
    const addEvent = (personId, event) => {
      if (!consumerIds.has(personId)) return;
      if (!eventsByConsumer.has(personId)) eventsByConsumer.set(personId, []);
      eventsByConsumer.get(personId).push(event);
    };

    const quantityByProduct = new Map();
    const quantityByUnit = new Map();
    let totalDelivered = 0;
    let totalPayments = 0;
    transactions.forEach(transaction => {
      const personId = transaction.personId?.toString();
      const date = new Date(transaction.date || transaction.createdAt);
      const amount = (transaction.items || []).reduce((sum, item) => sum + (item.total || 0), 0);
      addEvent(personId, { kind: transaction.type, date, amount });
      if (date < monthStart || date >= nextMonthStart) return;
      totalDelivered += amount;
      (transaction.items || []).forEach(item => {
        const name = item.productId?.name || "Unknown product";
        const unit = item.productId?.unit || "";
        const key = `${name}::${unit}`;
        const existing = quantityByProduct.get(key) || { name, unit, quantity: 0 };
        existing.quantity += item.quantity || 0;
        quantityByProduct.set(key, existing);
        quantityByUnit.set(unit, (quantityByUnit.get(unit) || 0) + (item.quantity || 0));
      });
    });
    payments.forEach(payment => {
      const date = new Date(payment.date || payment.createdAt);
      addEvent(payment.personId?.toString(), { kind: "payment", date, amount: payment.amount || 0 });
      if (consumerIds.has(payment.personId?.toString()) && date >= monthStart && date < nextMonthStart) {
        totalPayments += payment.amount || 0;
      }
    });

    let pendingForMonth = 0;
    for (const events of eventsByConsumer.values()) {
      events.sort((a, b) => a.date - b.date);
      const outstanding = [];
      let carriedCredit = 0;
      const applyCredit = amount => {
        let remaining = amount;
        while (remaining > 0 && outstanding.length) {
          const bucket = outstanding[0];
          const applied = Math.min(bucket.balance, remaining);
          bucket.balance -= applied;
          remaining -= applied;
          if (bucket.balance <= 0) outstanding.shift();
        }
        return remaining;
      };

      events.forEach(event => {
        if (event.kind === "delivery") {
          const creditApplied = Math.min(carriedCredit, event.amount);
          carriedCredit -= creditApplied;
          const balance = event.amount - creditApplied;
          if (balance > 0) outstanding.push({ month: getBusinessMonthKey(event.date), balance });
        } else {
          carriedCredit += applyCredit(event.amount);
        }
      });
      pendingForMonth += outstanding
        .filter(bucket => bucket.month === month)
        .reduce((sum, bucket) => sum + bucket.balance, 0);
    }

    res.json({
      month,
      totalDelivered,
      totalPending: pendingForMonth,
      totalPayments,
      quantityByUnit: Array.from(quantityByUnit, ([unit, quantity]) => ({ unit, quantity })),
      products: Array.from(quantityByProduct.values())
    });
  } catch (error) {
    console.error("Monthly dashboard analytics failed:", error);
    res.status(500).json({ error: "Monthly analytics could not be loaded" });
  }
});


module.exports = router;
