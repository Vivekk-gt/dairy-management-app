const Transaction = require('../models/Transaction');
const Payment = require('../models/Payment');
const PDFDocument = require('pdfkit');

const generateDailyReportManual = async (req, res) => {
    try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0,0,0,0);
        const today = new Date();
        today.setHours(23,59,59,999);

        const transactions = await Transaction.find({ 
            companyId: req.companyId,
            date: { $gte: yesterday, $lte: today } 
        }).populate('personId').populate('items.productId').lean();
        
        const doc = new PDFDocument();
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=Daily_Report.pdf');
        
        doc.pipe(res);
        doc.fontSize(20).text('Manual Daily Dairy Report', { align: 'center' });
        doc.fontSize(10).text(`Period: ${yesterday.toLocaleDateString()} to ${today.toLocaleDateString()}`, { align: 'center' });
        doc.moveDown();

        transactions.forEach((t, i) => {
            doc.fontSize(12).text(`${i+1}. ${t.personId?.name || 'Unknown'} - Rs. ${t.items.reduce((s,it) => s+it.total, 0)}`);
        });

        doc.end();
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const getWeeklyReport = async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const transactions = await Transaction.find({
      companyId: req.companyId,
      date: { $gte: sevenDaysAgo }
    }).sort({ date: 1 }).populate('personId', 'name').populate('items.productId', 'name unit').lean();

    res.json({ transactions });
  } catch (error) {
    console.error("getWeeklyReport failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const getMonthlyReport = async (req, res) => {
  try {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const txStats = await Transaction.aggregate([
      { $match: { companyId: req.companyId, type: 'delivery' } },
      { $unwind: { path: '$items', preserveNullAndEmptyArrays: true } },
      { $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' }
        },
        totalDelivered: { $sum: { $ifNull: ['$items.total', 0] } }
      }}
    ]);

    const payStats = await Payment.aggregate([
      { $match: { companyId: req.companyId } },
      { $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' }
        },
        totalPaid: { $sum: { $ifNull: ['$amount', 0] } }
      }}
    ]);

    const monthsMap = {};

    txStats.forEach((stat) => {
      const key = `${stat._id.year}-${stat._id.month}`;
      monthsMap[key] = monthsMap[key] || {
        month: `${monthNames[stat._id.month - 1]} ${stat._id.year}`,
        totalDelivered: 0,
        totalPaid: 0,
        sortKey: stat._id.year * 100 + stat._id.month
      };
      monthsMap[key].totalDelivered = stat.totalDelivered || 0;
    });

    payStats.forEach((stat) => {
      const key = `${stat._id.year}-${stat._id.month}`;
      monthsMap[key] = monthsMap[key] || {
        month: `${monthNames[stat._id.month - 1]} ${stat._id.year}`,
        totalDelivered: 0,
        totalPaid: 0,
        sortKey: stat._id.year * 100 + stat._id.month
      };
      monthsMap[key].totalPaid = stat.totalPaid || 0;
    });

    const report = Object.values(monthsMap)
      .map((m) => ({
        month: m.month,
        totalDelivered: m.totalDelivered,
        totalPaid: m.totalPaid,
        totalPending: m.totalDelivered - m.totalPaid,
        sortKey: m.sortKey
      }))
      .sort((a, b) => b.sortKey - a.sortKey)
      .map(({ sortKey, ...rest }) => rest);

    res.json(report);
  } catch (error) {
    console.error("getMonthlyReport failed:", error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = { 
    generateDailyReportManual,
    getWeeklyReport,
    getMonthlyReport
};
