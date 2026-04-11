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

const COMPANY_ID = "6617deadbeef000000000001";

// 1. DAILY PDF REPORT & EMAIL (Run at 8:00 AM daily)
cron.schedule('0 8 * * *', async () => {
    console.log("Generating Daily Register Report...");
    try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0,0,0,0);
        const today = new Date();
        today.setHours(23,59,59,999);

        const transactions = await Transaction.find({ companyId: COMPANY_ID, date: { $gte: yesterday, $lte: today } }).populate('personId').populate('items.productId');
        const admins = await Admin.find({});

        if (admins.length === 0 || transactions.length === 0) return;

        const doc = new PDFDocument({ margin: 50 });
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));

        // Header
        doc.fontSize(24).text('Daily Dairy Register Report', { align: 'center', color: '#2c3e50' });
        doc.fontSize(10).text(`Generated on: ${new Date().toLocaleString()}`, { align: 'center' });
        doc.moveDown(2);

        // Totals Summary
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

        doc.fontSize(14).text('Product-wise Breakdown:');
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

        doc.on('end', async () => {
            let pdfData = Buffer.concat(buffers);
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
            });

            for (const admin of admins) {
                if (!admin.email) continue;
                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: admin.email,
                    subject: `Dairy Daily Report - ${new Date().toLocaleDateString()}`,
                    text: 'Automated Daily Report of all milk and product transactions.',
                    attachments: [{ filename: `Report_${Date.now()}.pdf`, content: pdfData }]
                });
            }
            console.log("Daily Report PDF sent successfully.");
        });

    } catch (err) {
        console.error("Daily Job Failed:", err);
    }
});

// 2. DAILY JSON BACKUP (Run at 1:00 AM daily)
cron.schedule('0 1 * * *', async () => {
    console.log("Initiating Daily Data Backup... Safety first!");
    try {
        const datasets = {
            users: await User.find({ companyId: COMPANY_ID }),
            products: await Product.find({ companyId: COMPANY_ID }),
            transactions: await Transaction.find({ companyId: COMPANY_ID }),
            payments: await Payment.find({ companyId: COMPANY_ID })
        };

        const backupPath = path.join(__dirname, '..', 'backups', `backup_${new Date().toISOString().split('T')[0]}.json`);
        fs.writeFileSync(backupPath, JSON.stringify(datasets, null, 2));
        console.log(`Backup saved securely at: ${backupPath}`);
    } catch (err) {
        console.error("Backup Job Failed:", err);
    }
});

// 3. MONTHLY WHATSAPP REMINDERS (Run at 9:00 AM on 1st of every month)
cron.schedule('0 9 1 * *', async () => {
    console.log("Processing Monthly WhatsApp Reminders...");
    try {
        const users = await User.find({ role: 'consumer', companyId: COMPANY_ID });
        for (const user of users) {
             // Calculate pending
             const txs = await Transaction.find({ personId: user._id, companyId: COMPANY_ID });
             const pays = await Payment.find({ personId: user._id, companyId: COMPANY_ID });
             
             let totalBill = 0;
             let pMap = {};
             
             txs.forEach(t => {
                t.items.forEach(i => {
                    totalBill += i.total;
                    const prodName = i.productId?.name || 'Dairy';
                    pMap[prodName] = (pMap[prodName] || 0) + i.quantity;
                });
             });
             
             let summaryStr = Object.entries(pMap).map(([n, q]) => `▫️ ${n}: ${q}`).join('\n');
             
             const paid = pays.reduce((s, p) => s + p.amount, 0);
             const pending = totalBill - paid;

             if (pending > 0) {
                 const firstAdmin = await Admin.findOne();
                 const upi = firstAdmin?.upiId || process.env.UPI_ID || 'mivivek05@oksbi';

                 // Send WhatsApp via Meta API
                 await sendTemplateMessage(user.phone, "monthly_reminder", [
                    user.name,
                    summaryStr || "Full details in App",
                    pending.toFixed(2),
                    upi
                 ]);
             }
        }
        console.log("Monthly Reminders sent where applicable.");
    } catch (err) {
        console.error("Monthly Reminder Job Failed:", err);
    }
});
