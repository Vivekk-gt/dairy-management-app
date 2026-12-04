const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");
const Admin = require("../models/Admin");
const { sendTemplateMessage } = require("../services/whatsappService");

// Build a detailed WhatsApp message with product-wise breakdown
const buildReminderMessage = async (user, companyId) => {
  const transactions = await Transaction.find({ personId: user._id, companyId })
    .populate('items.productId', 'name unit').lean();
  const payments = await Payment.find({ personId: user._id, companyId }).lean();
  const firstAdmin = await Admin.findOne({ email: companyId }).lean();
  const upi = (firstAdmin?.upiId || '').trim();

  let totalTx = 0;
  const productMap = {};

  transactions.forEach(t => {
    t.items.forEach(item => {
      totalTx += item.total;
      const prodName = item.productId?.name || 'Product';
      if (!productMap[prodName]) {
        productMap[prodName] = { qty: 0, amount: 0 };
      }
      productMap[prodName].qty += item.quantity;
      productMap[prodName].amount += item.total;
    });
  });

  const totalPaid = payments.reduce((acc, p) => acc + p.amount, 0);
  const pending = totalTx - totalPaid;

  if (pending <= 0) return null;

  let msg = `✨ *नमस्ते / Hello ${user.name}!* ✨\n\n`;
  msg += `Your dairy ledger has been updated for this month. 🐄🥛\n\n`;
  
  if (user.role === 'consumer') {
    msg += `📊 *Consumption Details:* \n`;
    Object.entries(productMap).forEach(([name, data]) => {
      msg += `▫️ ${name}: ${data.qty} → ₹${data.amount}\n`;
    });
    msg += `\n💵 *Total Bill: ₹${totalTx}*\n`;
    msg += `💳 *Amount Paid: ₹${totalPaid}*\n`;
    msg += `📍 *Balance Due: ₹${pending}*\n\n`;
    if (upi) {
      msg += `🙏 Please pay using the UPI ID below:\n`;
      msg += `👉 *${upi}*\n\n`;
    } else {
      msg += `Please configure your UPI ID in Manage before making a payment.\n\n`;
    }
    msg += `Thank you for choosing us! ✨ Have a great day! 😊`;
  } else {
    msg += `📊 *Supply Summary:* \n`;
    Object.entries(productMap).forEach(([name, data]) => {
      msg += `▫️ ${name}: ${data.qty} → ₹${data.amount}\n`;
    });
    msg += `\n💵 *Total Supply: ₹${totalTx}*\n`;
    msg += `💳 *Adv. / Paid: ₹${totalPaid}*\n`;
    msg += `📍 *Remaining: ₹${pending}*\n\n`;
    msg += `✨ We will process the payment shortly. Thank you for your partnership! 🤝`;
  }

  return { phone: user.phone, message: msg, pending, userName: user.name };
};

const sendReminders = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "No DB" });
  try {
    const users = await User.find({ companyId: req.companyId }).lean();
    const firstAdmin = await Admin.findOne({ email: req.companyId }).lean();
    const upi = (firstAdmin?.upiId || '').trim();
    const sent = [];

    for (const user of users) {
      const reminder = await buildReminderMessage(user, req.companyId);
      if (reminder && reminder.pending > 0) {
        // Send via Meta API
        const result = await sendTemplateMessage(user.phone, "monthly_reminder", [
            user.name,
            "Details in Ledger App",
            reminder.pending.toFixed(2),
            upi
        ]);
        sent.push({ name: user.name, success: result.success });
      }
    }

    res.json({ 
      message: `Processed reminders for ${sent.length} users`,
      details: sent 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { sendReminders };
