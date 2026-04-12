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
    const { companyId } = req;
    const users = await User.find({ companyId }).lean();
    const products = await Product.find({ companyId }).lean();
    const transactions = await Transaction.find({ companyId }).lean();
    const payments = await Payment.find({ companyId }).lean();

    const backupData = {
      timestamp: new Date().toISOString(),
      companyId,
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
    const { companyId } = req;
    
    // Build a product lookup map
    const products = await Product.find({ companyId }).lean();
    const productMap = {};
    products.forEach(p => { productMap[p._id.toString()] = p.name; });

    const transactions = await Transaction.find({ companyId }).populate('personId').sort({ date: -1 }).lean();
    const payments = await Payment.find({ companyId }).populate('personId').sort({ date: -1 }).lean();

    // Helper to sanitize CSV fields
    const clean = (val) => {
      if (val === null || val === undefined || val === "") return "-";
      // Escape quotes for CSV
      return String(val).replace(/"/g, '""');
    };

    let csv = "\uFEFF"; // UTF-8 BOM for Excel
    csv += "Date,Type,User Name,User Role,Product,Quantity,Price,Total Amount\n";

    transactions.forEach(t => {
      const date = t.date ? new Date(t.date).toLocaleDateString('en-IN') : "-";
      const userName = clean(t.personId?.name || "Deleted User");
      const userRole = clean(t.personId?.role || "N/A");
      
      const items = t.items || [];
      if (items.length === 0) {
        csv += `"${date}","${clean(t.type)}","${userName}","${userRole}","-","-","-","0"\n`;
      } else {
        items.forEach(item => {
          const prodName = clean(productMap[item.productId?.toString()] || "Unknown Product");
          const qty = clean(item.quantity);
          const price = clean(item.price);
          const total = clean(item.total);
          csv += `"${date}","${clean(t.type)}","${userName}","${userRole}","${prodName}","${qty}","${price}","${total}"\n`;
        });
      }
    });

    // Add payments as separate rows
    payments.forEach(p => {
      const date = p.date ? new Date(p.date).toLocaleDateString('en-IN') : "-";
      const userName = clean(p.personId?.name || "Deleted User");
      const userRole = clean(p.personId?.role || "N/A");
      const amount = clean(p.amount);
      // Fixed 8-column structure for payments
      csv += `"${date}","payment","${userName}","${userRole}","-","-","-","${amount}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=dairy_data_${Date.now()}.csv`);
    // Ensure correct UTF-8 encoding with BOM
    res.send(Buffer.from(csv, 'utf8'));
  } catch (err) {
    console.error("CSV export error:", err);
    res.status(500).send("Export failed. Please check server logs.");
  }
};


module.exports = {
  exportBackup,
  exportCsv
};
