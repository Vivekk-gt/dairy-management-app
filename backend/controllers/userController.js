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
    const users = await User.aggregate([
      { $match: { companyId: req.companyId } },
      { $lookup: {
        from: "transactions",
        localField: "_id",
        foreignField: "personId",
        as: "transactions"
      }},
      { $lookup: {
        from: "payments",
        localField: "_id",
        foreignField: "personId",
        as: "payments"
      }},
      { $addFields: {
        totalDelivered: {
          $sum: {
            $map: {
              input: "$transactions",
              as: "t",
              in: {
                $cond: [
                  { $eq: ["$$t.type", "delivery"] },
                  { $sum: "$$t.items.total" },
                  0
                ]
              }
            }
          }
        },
        totalCollectionTrx: {
          $sum: {
            $map: {
              input: "$transactions",
              as: "t",
              in: {
                $cond: [
                  { $eq: ["$$t.type", "collection"] },
                  { $sum: "$$t.items.total" },
                  0
                ]
              }
            }
          }
        },
        totalPaid: { $sum: "$payments.amount" }
      }},
      { $addFields: {
        pending: { $subtract: [{ $subtract: ["$totalDelivered", "$totalCollectionTrx"] }, "$totalPaid"] }
      }},
      { $project: {
        transactions: 0,
        payments: 0
      }}
    ]);

    res.json({ users });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }

};

const getLedger = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { userId } = req.params;
    
    // Filter last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    // Fetch transactions with product details populated
    const transactions = await Transaction.find({ personId: userId, companyId: req.companyId, date: { $gte: sixMonthsAgo } })
      .populate('items.productId', 'name unit')
      .sort({ date: -1 })
      .lean();


    // Build product-wise breakdown
    const productMap = {};
    let totalTransactionsAmount = 0;

    transactions.forEach(t => {
      t.items.forEach(item => {
        totalTransactionsAmount += item.total;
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
        productMap[prodId].totalQuantity += item.quantity;
        productMap[prodId].totalAmount += item.total;
      });
    });

    const productBreakdown = Object.values(productMap);

    // Total payments sum
    const payments = await Payment.find({ personId: userId, companyId: req.companyId, date: { $gte: sixMonthsAgo }}).lean();

    let totalPaymentsAmount = payments.reduce((acc, p) => acc + p.amount, 0);

    const pendingAmount = totalTransactionsAmount - totalPaymentsAmount;

    res.json({ 
      totalTransactionsAmount, 
      totalPaymentsAmount, 
      pendingAmount,
      productBreakdown,
      transactions,
      payments
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getDashboardStats = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const today = new Date();
    today.setHours(0,0,0,0);
    const endOfToday = new Date();
    endOfToday.setHours(23,59,59,999);

    // 1. Today's Summary
    const todayTransactions = await Transaction.find({ companyId: req.companyId, date: { $gte: today, $lte: endOfToday } });
    const todayPayments = await Payment.find({ companyId: req.companyId, date: { $gte: today, $lte: endOfToday } });

    let totalRevenueToday = 0; // type: delivery
    let totalCollectedToday = 0; // type: collection
    todayTransactions.forEach(t => {
      const sum = t.items.reduce((s, it) => s + it.total, 0);
      if (t.type === 'delivery') totalRevenueToday += sum;
      else totalCollectedToday += sum;
    });
    const totalPaymentsToday = todayPayments.reduce((s, p) => s + p.amount, 0);

    // 2. Total Pending (Aggregate all users)
    const users = await User.find({ companyId: req.companyId }).select('name role lastLoginAt').lean();
    const allTx = await Transaction.find({ companyId: req.companyId }).lean();
    const allPay = await Payment.find({ companyId: req.companyId }).lean();


    const userBalances = {};
    users.forEach(u => userBalances[u._id] = { name: u.name, balance: 0 });

    allTx.forEach(t => {
      if (!userBalances[t.personId]) return;
      const sum = t.items.reduce((s, it) => s + it.total, 0);
      userBalances[t.personId].balance += sum;
    });

    allPay.forEach(p => {
      if (!userBalances[p.personId]) return;
      userBalances[p.personId].balance -= p.amount;
    });

    const topPending = Object.entries(userBalances)
      .map(([id, data]) => ({ id, name: data.name, pending: data.balance }))
      .filter(u => u.pending > 0)
      .sort((a, b) => b.pending - a.pending)
      .slice(0, 5);

    const totalPendingOverall = topPending.reduce((s, u) => s + u.pending, 0);

    // 3. Today's Product Summary
    const productStats = {};
    const todayPopulated = await Transaction.find({ companyId: req.companyId, date: { $gte: today, $lte: endOfToday } })
      .populate('items.productId');
    
    todayPopulated.forEach(t => {
      t.items.forEach(item => {
        const name = item.productId?.name || 'Unknown';
        const unit = item.productId?.unit || '';
        if (!productStats[name]) productStats[name] = { qty: 0, unit };
        productStats[name].qty += item.quantity;
      });
    });

    // 4. Recent Activity (Last 5)
    // Union transactions and payments then sort
    const recentTx = await Transaction.find({ companyId: req.companyId }).sort({ createdAt: -1 }).limit(5).populate('personId', 'name').populate('items.productId', 'name');
    const recentPay = await Payment.find({ companyId: req.companyId }).sort({ createdAt: -1 }).limit(5).populate('personId', 'name');

    const activity = [
      ...recentTx.map(t => ({ 
        type: 'transaction', 
        text: `${t.personId?.name || 'User'} - ${t.items[0]?.productId?.name || 'Milk'} (${t.items[0]?.quantity}${t.items[0]?.productId?.unit || ''})`,
        date: t.createdAt
      })),
      ...recentPay.map(p => ({ 
        type: 'payment', 
        text: `${p.personId?.name || 'User'} paid ₹${p.amount}`,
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
    res.status(500).json({ error: error.message });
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
