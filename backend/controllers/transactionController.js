const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");

const addTransaction = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { personId, type, items, date } = req.body;

    const calculatedItems = (Array.isArray(items) ? items : []).map(item => {
      const quantity = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;
      return {
        productId: item.productId,
        quantity,
        price,
        total: quantity * price,
      };
    });

    const transactionData = { personId, type, items: calculatedItems, companyId: req.companyId };
    if (date) { transactionData.date = new Date(date); }

    const transaction = new Transaction(transactionData);
    await transaction.save();
    res.json({ message: "Transaction added", transaction });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getTransactionsByUserId = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { userId } = req.params;
    const transactions = await Transaction.find({ personId: userId, companyId: req.companyId }).sort({ date: -1 }).lean();

    res.json({ transactions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getTodayTransactions = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const transactions = await Transaction.find({
      companyId: req.companyId,
      date: { $gte: startOfToday, $lte: endOfToday }
    }).lean();

    res.json({ transactions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getTransactionsByDate = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const { dateStr } = req.params;
    const startOfTarget = new Date(dateStr);
    startOfTarget.setHours(0, 0, 0, 0);
    const endOfTarget = new Date(dateStr);
    endOfTarget.setHours(23, 59, 59, 999);

    const transactions = await Transaction.find({
      companyId: req.companyId,
      date: { $gte: startOfTarget, $lte: endOfTarget }
    })
      .populate('personId', 'name role')
      .populate('items.productId', 'name unit')
      .lean();


    res.json({ transactions });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getActiveDates = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    // Get all unique dates that have transactions (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const transactions = await Transaction.find(
      { companyId: req.companyId, date: { $gte: sixMonthsAgo } },
      { date: 1 }
    ).lean();


    // Build a set of unique YYYY-MM-DD strings
    const dateSet = new Set();
    transactions.forEach(t => {
      const d = new Date(t.date);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      dateSet.add(`${yyyy}-${mm}-${dd}`);
    });

    res.json({ dates: Array.from(dateSet).sort().reverse() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  addTransaction,
  getTransactionsByUserId,
  getTodayTransactions,
  getTransactionsByDate,
  getActiveDates
};
