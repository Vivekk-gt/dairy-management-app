const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const Transaction = require("../models/Transaction");
const User = require("../models/user");
const { sendTemplateMessage } = require('../services/whatsappService');

const addPayment = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const { personId, amount, mode } = req.body;
    const payment = new Payment({ personId, amount, mode, companyId: req.companyId });
    await payment.save();
    res.json({ message: "Payment added", payment });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const clearDues = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const { userId } = req.params;
    const { mode } = req.body;

    // Calculate pending
    const transactions = await Transaction.find({ personId: userId, companyId: req.companyId }).lean();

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
    const user = await User.findOne({ _id: userId, companyId: req.companyId }).lean();

    if (user && user.phone) {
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
  clearDues
};
