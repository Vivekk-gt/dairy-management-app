const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const Transaction = require("../models/Transaction");
const User = require("../models/user");
const { sendTemplateMessage } = require('../services/whatsappService');
const { startOfBusinessDay, endOfBusinessDay } = require("../utils/businessDate");

const addPayment = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { personId, amount, mode, date, note } = req.body;
    const numericAmount = Number(amount);
    if (!mongoose.Types.ObjectId.isValid(personId)) {
      return res.status(400).json({ error: "Valid personId is required" });
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than zero" });
    }
    if (!["cash", "upi"].includes(mode)) {
      return res.status(400).json({ error: "Payment mode must be cash or upi" });
    }
    const user = await User.findOne({ _id: personId, companyId: req.companyId }).select("_id role").lean();
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!["consumer", "seller"].includes(user.role)) {
      return res.status(400).json({ error: "Payments can only be recorded for consumers or sellers" });
    }

    const paymentData = { personId, amount: numericAmount, mode, note: String(note || "").trim(), companyId: req.companyId };
    if (date) {
      const paymentDate = new Date(date);
      if (Number.isNaN(paymentDate.getTime())) {
        return res.status(400).json({ error: "Invalid payment date" });
      }
      if (paymentDate > new Date()) {
        return res.status(400).json({ error: "Future payment dates are not allowed" });
      }
      paymentData.date = paymentDate;
    }
    const payment = new Payment(paymentData);
    await payment.save();
    res.json({ message: "Payment added", payment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getPaymentHistory = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const filter = { companyId: req.companyId };
    const { startDate, endDate, role } = req.query;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const start = startOfBusinessDay(startDate);
        if (Number.isNaN(start.getTime())) return res.status(400).json({ error: "Invalid startDate" });
        filter.date.$gte = start;
      }
      if (endDate) {
        const end = endOfBusinessDay(endDate);
        if (Number.isNaN(end.getTime())) return res.status(400).json({ error: "Invalid endDate" });
        filter.date.$lte = end;
      }
    }

    const payments = await Payment.find(filter)
      .sort({ date: -1 })
      .populate({ path: "personId", match: role ? { role, companyId: req.companyId } : { companyId: req.companyId }, select: "name role" })
      .lean();
    res.json({ payments: payments.filter(payment => payment.personId) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const clearDues = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const { userId } = req.params;
    const { mode } = req.body;
    const user = await User.findOne({ _id: userId, companyId: req.companyId }).select("role").lean();
    if (!user) return res.status(404).json({ error: "User not found" });

    // Calculate pending
    const transactionFilter = { personId: userId, companyId: req.companyId };
    if (user.role === "seller") transactionFilter.type = "collection";
    else if (user.role === "consumer") transactionFilter.type = "delivery";
    else return res.status(400).json({ error: "Payments can only be recorded for consumers or sellers" });
    const transactions = await Transaction.find(transactionFilter).lean();

    let totalTx = 0;
    transactions.forEach(t => {
      t.items.forEach(item => { totalTx += item.total; });
    });

    const payments = await Payment.find({ personId: userId, companyId: req.companyId }).lean();

    const totalPaid = payments.reduce((acc, p) => acc + p.amount, 0);
    const pending = totalTx - totalPaid;

    if (pending <= 0) return res.json({ message: "No pending dues", pending: 0 });

    const payment = new Payment({ personId: userId, amount: pending, mode: mode || 'cash', companyId: req.companyId });
    await payment.save();

    // Trigger WhatsApp Confirmation
    if (user.role === "consumer" && user.phone) {
        await sendTemplateMessage(user.phone, "payment_confirmation", [
            user.name,
            pending.toFixed(2),
            new Date().toLocaleDateString()
        ]);
    }

    res.json({ message: "Dues cleared", payment, clearedAmount: pending });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  addPayment,
  clearDues,
  getPaymentHistory
};
