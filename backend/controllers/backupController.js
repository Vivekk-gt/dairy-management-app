const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/product");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");

const exportBackup = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const users = await User.find();
    const products = await Product.find();
    const transactions = await Transaction.find();
    const payments = await Payment.find();

    const backupData = {
      timestamp: new Date().toISOString(),
      data: { users, products, transactions, payments }
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=dairy_backup_${Date.now()}.json`);
    res.send(JSON.stringify(backupData, null, 2));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const exportCsv = async (req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).send("MongoDB not connected");
  try {
    // Build a product lookup map
    const products = await Product.find();
    const productMap = {};
    products.forEach(p => { productMap[p._id.toString()] = p.name; });

    const transactions = await Transaction.find().populate('personId').sort({ date: -1 });
    const payments = await Payment.find().populate('personId').sort({ date: -1 });

    let csv = "Date,Type,User Name,User Role,Product,Quantity,Price,Total Amount\n";

    transactions.forEach(t => {
      const date = new Date(t.date).toLocaleDateString('en-IN');
      const userName = t.personId?.name || "Deleted User";
      const userRole = t.personId?.role || "N/A";
      t.items.forEach(item => {
        const prodName = productMap[item.productId?.toString()] || "Unknown Product";
        csv += `"${date}","${t.type}","${userName}","${userRole}","${prodName}","${item.quantity}","${item.price}","${item.total}"\n`;
      });
    });

    // Add payments as separate rows
    payments.forEach(p => {
      const date = new Date(p.date).toLocaleDateString('en-IN');
      const userName = p.personId?.name || "Deleted User";
      const userRole = p.personId?.role || "N/A";
      csv += `"${date}","payment","${userName}","${userRole}","—","—","—","${p.amount}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=dairy_data_${Date.now()}.csv`);
    res.send(csv);
  } catch (err) {
    console.error("CSV export error:", err);
    res.status(500).send(err.message);
  }
};

module.exports = {
  exportBackup,
  exportCsv
};
