const Admin = require('../models/Admin');
const Transaction = require('../models/Transaction');
const PDFDocument = require('pdfkit');

const generateDailyReportManual = async (req, res) => {
    try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0,0,0,0);
        const today = new Date();
        today.setHours(23,59,59,999);

        const transactions = await Transaction.find({ date: { $gte: yesterday, $lte: today } }).populate('personId').populate('items.productId');
        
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

module.exports = { generateDailyReportManual };
