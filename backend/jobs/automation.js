const cron = require('node-cron');
const nodemailer = require('nodemailer');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const Admin = require('../models/Admin');
const Transaction = require('../models/Transaction');
const User = require('../models/user');
const Product = require('../models/product');
const Payment = require('../models/Payment');
const { sendTemplateMessage } = require('../services/whatsappService');

if (global.__cron_initialized) {
  console.log("Cron jobs already initialized in this instance.");
  return;
}
global.__cron_initialized = true;

// DAILY PDF REPORT & EMAIL (Run at 8:00 AM daily)
cron.schedule('0 8 * * *', async () => {
    console.log("Generating Multi-tenant Daily Register Reports...");
    try {
        const admins = await Admin.find({}).lean();
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0,0,0,0);
        const today = new Date();
        today.setHours(23,59,59,999);

        for (const admin of admins) {
            const companyId = (admin.email || '').toLowerCase().trim();
            if (!companyId) continue;
            const transactions = await Transaction.find({ 
                companyId, 
                date: { $gte: yesterday, $lte: today } 
            }).populate('personId').populate('items.productId').lean();

            if (transactions.length === 0) continue;

            const doc = new PDFDocument({ margin: 50 });
            let buffers = [];
            doc.on('data', buffers.push.bind(buffers));

            doc.fontSize(24).text('Daily Dairy Register Report', { align: 'center', color: '#2c3e50' });
            doc.fontSize(10).text(`Generated for: ${admin.name} (${admin.email})`, { align: 'center' });
            doc.text(`Period: ${yesterday.toLocaleDateString()} - ${today.toLocaleDateString()}`, { align: 'center' });
            doc.moveDown(2);

            let totalQty = 0;
            let totalVal = 0;
            let productSummary = {};

            transactions.forEach(t => {
                t.items.forEach(item => {
                    totalQty += item.quantity;
                    totalVal += item.total;
                    const pName = item.productId?.name || 'Unknown';
                    if (!productSummary[pName]) productSummary[pName] = { qty: 0, val: 0 };
                    productSummary[pName].qty += item.quantity;
                    productSummary[pName].val += item.total;
                });
            });

            doc.fontSize(16).text('Market Summary', { underline: true });
            doc.fontSize(12).text(`Total Quantity: ${totalQty.toFixed(2)} units`);
            doc.text(`Total Transaction Value: Rs. ${totalVal.toFixed(2)}`);
            doc.moveDown();

            Object.entries(productSummary).forEach(([name, data]) => {
                doc.fontSize(11).text(`${name}: ${data.qty.toFixed(2)} units (Value: Rs. ${data.val.toFixed(2)})`);
            });

            doc.moveDown(2);
            doc.fontSize(16).text('User-wise Transactions', { underline: true });
            doc.moveDown();

            transactions.forEach((t, i) => {
                doc.fontSize(10).text(`${i+1}. ${t.personId?.name || 'Unknown'} | Type: ${t.type.toUpperCase()}`);
                t.items.forEach(item => {
                    doc.fontSize(9).text(`   - ${item.productId?.name || '??'}: ${item.quantity} units @ Rs. ${item.price} (Total: Rs. ${item.total})`, { color: '#7f8c8d' });
                });
                doc.moveDown(0.3);
            });

            doc.end();

            await new Promise((resolve) => {
                doc.on('end', async () => {
                    let pdfData = Buffer.concat(buffers);
                    const transporter = nodemailer.createTransport({
                        service: 'gmail',
                        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
                    });

                    await transporter.sendMail({
                        from: process.env.EMAIL_USER,
                        to: admin.email,
                        subject: `Dairy Daily Report - ${new Date().toLocaleDateString()}`,
                        text: `Attached is your daily dairy report for ${admin.name}.`,
                        attachments: [{ filename: `Report_${admin.email}_${Date.now()}.pdf`, content: pdfData }]
                    });
                    resolve();
                });
            });
        }
        console.log("All Daily Reports processed.");
    } catch (err) {
        console.error("Daily Job Failed:", err);
    }
});

// DAILY JSON BACKUP (Run at 1:00 AM daily)
cron.schedule('0 1 * * *', async () => {
    console.log("Initiating Multi-tenant Data Backup...");
    try {
        const admins = await Admin.find({}).lean();
        const backupDir = path.join(__dirname, '..', 'backups', `backup_${new Date().toISOString().split('T')[0]}`);
        
        if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

        for (const admin of admins) {
            const companyId = (admin.email || '').toLowerCase().trim();
            if (!companyId) continue;
            const datasets = {
                users: await User.find({ companyId }).lean(),
                products: await Product.find({ companyId }).lean(),
                transactions: await Transaction.find({ companyId }).lean(),
                payments: await Payment.find({ companyId }).lean()
            };

            const fileName = `backup_${companyId.replace(/[@.]/g, '_')}.json`;
            fs.writeFileSync(path.join(backupDir, fileName), JSON.stringify(datasets, null, 2));
        }
        console.log(`JSON backups saved for all tenants.`);
    } catch (err) {
        console.error("Backup Job Failed:", err);
    }
});

// MONTHLY WHATSAPP REMINDERS (Run at 9:00 AM on 1st of every month)
cron.schedule('0 9 1 * *', async () => {
    console.log("Processing Multi-tenant Monthly WhatsApp Reminders...");
    try {
        const admins = await Admin.find({}).lean();
        for (const admin of admins) {
            const companyId = (admin.email || '').toLowerCase().trim();
            if (!companyId) continue;
            const users = await User.find({ role: 'consumer', companyId }).lean();
            const upi = admin.upiId || process.env.UPI_ID || 'mivivek05@oksbi';

            for (const user of users) {
                 const txs = await Transaction.find({ personId: user._id, companyId }).lean();
                 const pays = await Payment.find({ personId: user._id, companyId }).lean();
                 
                 let totalBill = 0;
                 let pMap = {};
                 
                 txs.forEach(t => {
                    t.items.forEach(i => {
                        totalBill += (i.total || 0);
                        const prodName = i.productId?.name || 'Dairy';
                        pMap[prodName] = (pMap[prodName] || 0) + (i.quantity || 0);
                    });
                 });
                 
                 const paid = pays.reduce((s, p) => s + (p.amount || 0), 0);
                 const pending = totalBill - paid;

                 if (pending > 0) {
                     let summaryStr = Object.entries(pMap).map(([n, q]) => `▫️ ${n}: ${q}`).join('\n');
                     await sendTemplateMessage(user.phone, "monthly_reminder", [
                        user.name,
                        summaryStr || "Full details in App",
                        pending.toFixed(2),
                        upi
                     ]);
                 }
            }
        }
        console.log("All Monthly Reminders processed.");
    } catch (err) {
        console.error("Monthly Reminder Job Failed:", err);
    }
});
