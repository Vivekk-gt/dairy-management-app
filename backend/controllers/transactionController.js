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
    if (date) {
      const transactionDate = new Date(date);
      if (Number.isNaN(transactionDate.getTime())) {
        return res.status(400).json({ error: "Invalid transaction date" });
      }

      const now = new Date();
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      if (transactionDate > endOfToday) {
        return res.status(400).json({ error: "Future dates are not allowed" });
      }
      transactionData.date = transactionDate;
    }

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
    const filter = { companyId: req.companyId };
    const { startDate, endDate } = req.query;

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const start = new Date(startDate);
        if (!isNaN(start)) filter.date.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        if (!isNaN(end)) {
          end.setHours(23, 59, 59, 999);
          filter.date.$lte = end;
        }
      }
    }

    const transactions = await Transaction.find(filter).sort({ date: -1 }).lean();

    res.json({ transactions });
  } catch (error) {
    console.error("getTodayTransactions failed:", error);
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
    console.error("getTransactionsByDate failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const getActiveDates = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const transactions = await Transaction.find(
      { companyId: req.companyId },
      { date: 1 }
    ).lean();

    const dateSet = new Set();
    transactions.forEach((t) => {
      const d = new Date(t.date);
      if (!isNaN(d)) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        dateSet.add(`${yyyy}-${mm}-${dd}`);
      }
    });

    res.json({ dates: Array.from(dateSet).sort().reverse() });
  } catch (error) {
    console.error("getActiveDates failed:", error);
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
