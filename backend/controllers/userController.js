const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");

const addUser = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    console.log("Adding User:", req.body);
    const { name, phone, email, role, language, customPrices } = req.body;
    const user = new User({ name, phone, email, role, language, customPrices, companyId: req.companyId });
    await user.save();
    console.log("User successfully saved!");
    res.json({ message: "User created", user });
  } catch (error) {
    console.error("User save failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const editUser = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { id } = req.params;
    const { name, phone, email, role } = req.body;
    const user = await User.findOneAndUpdate({ _id: id, companyId: req.companyId }, { name, phone, email, role }, { new: true });
    res.json({ message: "User updated", user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteUser = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    await User.findOneAndDelete({ _id: req.params.id, companyId: req.companyId });
    res.json({ message: "User deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getAllUsers = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const users = await User.find({ companyId: req.companyId }).lean();
    const [transactions, payments] = await Promise.all([
      Transaction.find({ companyId: req.companyId }).lean(),
      Payment.find({ companyId: req.companyId }).lean()
    ]);

    const userMap = {};
    users.forEach((u) => {
      const id = u._id.toString();
      userMap[id] = {
        ...u,
        totalDelivered: 0,
        totalCollectionTrx: 0,
        totalPurchaseValue: 0,
        totalPaid: 0,
        pending: 0,
        lastPurchaseDate: null,
        lastPaymentDate: null
      };
    });

    transactions.forEach((t) => {
      const pid = t.personId?.toString();
      if (!pid || !userMap[pid]) return;
      const sum = (Array.isArray(t.items) ? t.items : []).reduce((acc, item) => acc + (item.total || 0), 0);
      if (t.type === 'delivery') {
        userMap[pid].totalDelivered += sum;
      } else if (t.type === 'collection') {
        userMap[pid].totalCollectionTrx += sum;
        if (userMap[pid].role === 'seller') {
          userMap[pid].totalPurchaseValue += sum;
          const date = t.date || t.createdAt;
          if (date && (!userMap[pid].lastPurchaseDate || new Date(date) > new Date(userMap[pid].lastPurchaseDate))) {
            userMap[pid].lastPurchaseDate = date;
          }
        }
      }
    });

    payments.forEach((p) => {
      const pid = p.personId?.toString();
      if (!pid || !userMap[pid]) return;
      userMap[pid].totalPaid += p.amount || 0;
      const date = p.date || p.createdAt;
      if (date && (!userMap[pid].lastPaymentDate || new Date(date) > new Date(userMap[pid].lastPaymentDate))) {
        userMap[pid].lastPaymentDate = date;
      }
    });

    const usersWithPending = Object.values(userMap).map((u) => ({
      ...u,
      pending: u.role === 'seller'
        ? u.totalPurchaseValue - u.totalPaid
        : u.role === 'consumer'
          ? Math.max(0, u.totalDelivered - u.totalPaid)
          : 0
    }));

    res.json({ users: usersWithPending });
  } catch (error) {
    console.error("getAllUsers failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const getLedger = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { userId } = req.params;
    const user = await User.findOne({ _id: userId, companyId: req.companyId }).select('name role').lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    const transactions = await Transaction.find({ personId: userId, companyId: req.companyId })
      .populate('items.productId', 'name unit')
      .sort({ date: -1 })
      .lean();

    const productMap = {};
    let totalTransactionsAmount = 0;

    const ledgerTransactions = user.role === 'seller'
      ? transactions.filter(t => t.type === 'collection')
      : user.role === 'consumer'
        ? transactions.filter(t => t.type === 'delivery')
        : [];

    ledgerTransactions.forEach((t) => {
      (Array.isArray(t.items) ? t.items : []).forEach((item) => {
        totalTransactionsAmount += item.total || 0;
        const prodId = item.productId?._id?.toString() || item.productId?.toString();
        const prodName = item.productId?.name || 'Unknown';
        const prodUnit = item.productId?.unit || '';

        if (!productMap[prodId]) {
          productMap[prodId] = {
            productId: prodId,
            productName: prodName,
            unit: prodUnit,
            totalQuantity: 0,
            totalAmount: 0
          };
        }
        productMap[prodId].totalQuantity += item.quantity || 0;
        productMap[prodId].totalAmount += item.total || 0;
      });
    });

    const productBreakdown = Object.values(productMap);
    const payments = await Payment.find({ personId: userId, companyId: req.companyId }).lean();
    const totalPaymentsAmount = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
    const pendingAmount = totalTransactionsAmount - totalPaymentsAmount;

    const history = [
      ...ledgerTransactions.map(t => ({
        _id: t._id,
        type: 'purchase',
        description: user.role === 'seller' ? 'Purchase from seller' : (t.type === 'delivery' ? 'Product delivery' : 'Collection adjustment'),
        amount: (t.items || []).reduce((sum, item) => sum + (item.total || 0), 0),
        date: t.date || t.createdAt,
        transaction: t
      })),
      ...payments.map(p => ({
        _id: p._id,
        type: 'payment',
        description: user.role === 'seller' ? 'Payment to seller' : 'Payment received',
        amount: p.amount || 0,
        mode: p.mode,
        note: p.note || '',
        date: p.date || p.createdAt
      }))
    ].sort((a, b) => new Date(a.date) - new Date(b.date));

    let runningBalance = 0;
    history.forEach(record => {
      if (record.type === 'payment') runningBalance -= record.amount;
      else if (user.role === 'seller' || record.transaction?.type === 'delivery') runningBalance += record.amount;
      else runningBalance -= record.amount;
      record.runningBalance = runningBalance;
    });

    res.json({ 
      user: { _id: user._id, name: user.name, role: user.role },
      totalTransactionsAmount, 
      totalPaymentsAmount, 
      pendingAmount,
      totalPurchaseValue: user.role === 'seller' ? totalTransactionsAmount : undefined,
      history: history.reverse(),
      productBreakdown,
      transactions: ledgerTransactions,
      payments
    });
  } catch (error) {
    console.error("getLedger failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const getDashboardStats = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const todayStart = new Date();
    todayStart.setHours(0,0,0,0);
    const todayEnd = new Date();
    todayEnd.setHours(23,59,59,999);

    const [users, allTx, allPay] = await Promise.all([
      User.find({ companyId: req.companyId }).select('name').lean(),
      Transaction.find({ companyId: req.companyId }).lean(),
      Payment.find({ companyId: req.companyId }).lean()
    ]);

    let totalRevenueToday = 0;
    let totalCollectedToday = 0;
    let totalPaymentsToday = 0;
    const userBalances = {};

    users.forEach((u) => {
      userBalances[u._id.toString()] = { name: u.name || 'User', balance: 0 };
    });

    allTx.forEach((t) => {
      const sum = (Array.isArray(t.items) ? t.items : []).reduce((acc, item) => acc + (item.total || 0), 0);
      const pid = t.personId?.toString();
      if (pid && userBalances[pid]) {
        if (t.type === 'delivery') userBalances[pid].balance += sum;
        else userBalances[pid].balance -= sum;
      }

      const date = t.date ? new Date(t.date) : t.createdAt ? new Date(t.createdAt) : null;
      if (date && date >= todayStart && date <= todayEnd) {
        if (t.type === 'delivery') totalRevenueToday += sum;
        else totalCollectedToday += sum;
      }
    });

    allPay.forEach((p) => {
      const pid = p.personId?.toString();
      if (pid && userBalances[pid]) {
        userBalances[pid].balance -= p.amount || 0;
      }
      const date = p.date ? new Date(p.date) : p.createdAt ? new Date(p.createdAt) : null;
      if (date && date >= todayStart && date <= todayEnd) {
        totalPaymentsToday += p.amount || 0;
      }
    });

    totalCollectedToday += totalPaymentsToday;

    const topPending = Object.entries(userBalances)
      .map(([id, data]) => ({ id, name: data.name, pending: Math.max(0, data.balance) }))
      .filter((u) => u.pending > 0)
      .sort((a, b) => b.pending - a.pending)
      .slice(0, 5);

    const totalPendingOverall = topPending.reduce((sum, u) => sum + u.pending, 0);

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

    const [recentTx, recentPay] = await Promise.all([
      Transaction.find({ companyId: req.companyId }).sort({ createdAt: -1 }).limit(5).populate('personId', 'name').populate('items.productId', 'name').lean(),
      Payment.find({ companyId: req.companyId }).sort({ createdAt: -1 }).limit(5).populate('personId', 'name').lean()
    ]);

    const activity = [
      ...recentTx.map((t) => ({ 
        type: 'transaction', 
        text: `${t.personId?.name || 'User'} - ${t.items[0]?.productId?.name || 'Milk'} (${t.items[0]?.quantity || 0}${t.items[0]?.productId?.unit || ''})`,
        date: t.createdAt
      })),
      ...recentPay.map((p) => ({ 
        type: 'payment', 
        text: `${p.personId?.name || 'User'} paid ₹${p.amount || 0}`,
        date: p.createdAt 
      }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

    res.json({
      summary: {
        totalRevenue: totalRevenueToday,
        totalCollected: totalCollectedToday,
        totalPending: totalPendingOverall,
        totalPaymentsToday
      },
      topPending,
      productSummary: Object.entries(productStats).map(([name, data]) => ({ name, qty: data.qty, unit: data.unit })),
      activity
    });

  } catch (error) {
    console.error("Dashboard API Crash Caught:", error);
    res.status(200).json({
      summary: { totalRevenue: 0, totalCollected: 0, totalPending: 0, totalPaymentsToday: 0 },
      topPending: [],
      activity: [],
      productSummary: []
    });
  }
};

module.exports = {
  addUser,
  editUser,
  deleteUser,
  getAllUsers,
  getLedger,
  getDashboardStats
};
