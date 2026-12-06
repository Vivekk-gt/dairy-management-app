const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const User = require("../models/user");
const Product = require("../models/product");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");

const router = express.Router();

const requireAuth = (req, res, next) => {
  if (!req.companyId || !req.authUserId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
};

router.post("/register", async (req, res) => {
  try {
    const { name, phone, password } = req.body;
    const email = (req.body.email || '').toLowerCase().trim();
    if (!email || !password || !name || !phone) {
      return res.status(400).json({ error: "All fields are required" });
    }
    let admin = await Admin.findOne({ email });
    if (admin) return res.status(400).json({ error: "Email already taken" });
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    admin = new Admin({ name: name.trim(), phone: phone.trim(), email, password: hashedPassword });
    await admin.save();
    
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) return res.status(500).json({ error: "Server misconfigured" });
    const token = jwt.sign({ id: admin._id, email: admin.email }, jwtSecret, { expiresIn: "30d" });
    res.json({ token, admin: { _id: admin._id, name: admin.name, phone: admin.phone, email: admin.email, upiId: admin.upiId }, companyId: admin.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = (req.body.email || '').toLowerCase().trim();
    const { password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(400).json({ error: "Invalid credentials" });
    
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });
    
    // Update login tracking
    admin.lastLoginAt = new Date();
    await admin.save();

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) return res.status(500).json({ error: "Server misconfigured" });
    const token = jwt.sign({ id: admin._id, email: admin.email }, jwtSecret, { expiresIn: "30d" });
    res.json({ token, admin: { _id: admin._id, name: admin.name, phone: admin.phone, email: admin.email, upiId: admin.upiId, lastLoginAt: admin.lastLoginAt }, companyId: admin.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update profile
router.put("/profile/update", requireAuth, async (req, res) => {
  let session;
  try {
    const { id, name, phone, password, newPassword, upiId } = req.body;
    const email = req.body.email !== undefined ? String(req.body.email).toLowerCase().trim() : undefined;
    
    if (id !== req.authUserId) {
      return res.status(403).json({ error: "Unauthorized profile update" });
    }

    const admin = await Admin.findOne({ _id: req.authUserId, email: req.companyId });
    if (!admin) return res.status(404).json({ error: "Admin not found" });

    const isProfileUpdate = name !== undefined || phone !== undefined || email !== undefined;
    if (isProfileUpdate || upiId !== undefined || newPassword) {
      if (!password) return res.status(400).json({ error: "Current password is required to update your profile" });
      const isMatch = await bcrypt.compare(password, admin.password);
      if (!isMatch) return res.status(400).json({ error: "Incorrect current password" });
    }

    if (isProfileUpdate && (!String(name || "").trim() || !String(phone || "").trim() || !email)) {
      return res.status(400).json({ error: "Name, phone, and email are required" });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address" });
    }

    const nextEmail = email || admin.email;
    const emailChanged = nextEmail !== admin.email;
    if (emailChanged) {
      const duplicateEmail = await Admin.findOne({ email: nextEmail, _id: { $ne: admin._id } }).select("_id").lean();
      if (duplicateEmail) return res.status(409).json({ error: "Email is already in use" });
    }

    const updateData = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (phone !== undefined) updateData.phone = String(phone).trim();
    if (email !== undefined) updateData.email = nextEmail;
    if (upiId !== undefined) updateData.upiId = upiId;
    
    if (newPassword) {
      const salt = await bcrypt.genSalt(10);
      updateData.password = await bcrypt.hash(newPassword, salt);
    }
    
    let updated;
    if (emailChanged) {
      session = await Admin.startSession();
      await session.withTransaction(async () => {
        const oldCompanyId = req.companyId;
        const newCompanyId = nextEmail;
        await User.updateMany({ companyId: oldCompanyId }, { $set: { companyId: newCompanyId } }, { session });
        await Product.updateMany({ companyId: oldCompanyId }, { $set: { companyId: newCompanyId } }, { session });
        await Transaction.updateMany({ companyId: oldCompanyId }, { $set: { companyId: newCompanyId } }, { session });
        await Payment.updateMany({ companyId: oldCompanyId }, { $set: { companyId: newCompanyId } }, { session });
        updated = await Admin.findOneAndUpdate(
          { _id: req.authUserId, email: oldCompanyId },
          updateData,
          { new: true, runValidators: true, session }
        );
        if (!updated) throw new Error("Admin profile could not be updated");
      });
    } else {
      updated = await Admin.findOneAndUpdate(
        { _id: req.authUserId, email: req.companyId },
        updateData,
        { new: true, runValidators: true }
      );
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) return res.status(500).json({ error: "Server misconfigured" });
    const token = jwt.sign({ id: updated._id, email: updated.email }, jwtSecret, { expiresIn: "30d" });
    res.json({ message: "Profile updated", token, admin: { _id: updated._id, name: updated.name, phone: updated.phone, email: updated.email, upiId: updated.upiId }, companyId: updated.email });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Email or phone number is already in use" });
    res.status(500).json({ error: err.message });
  } finally {
    if (session) await session.endSession();
  }
});

// Get all admins (to see who is accessing)
router.get("/admins", requireAuth, async (req, res) => {
  try {
    const admins = await Admin.find({ email: req.companyId }).select("-password").lean();

    res.json({ admins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin-only Password Reset
router.post("/reset-password", requireAuth, async (req, res) => {
  try {
    const { userId, newPassword } = req.body;

    if (!userId || !newPassword) {
      return res.status(400).json({ error: "User ID and new password are required" });
    }

    if (userId !== req.authUserId) {
      return res.status(403).json({ error: "Unauthorized password reset" });
    }

    const admin = await Admin.findOne({ _id: userId, email: req.companyId });
    if (!admin) return res.status(404).json({ error: "Admin not found" });

    const salt = await bcrypt.genSalt(10);
    admin.password = await bcrypt.hash(newPassword, salt);
    await admin.save();

    res.json({ message: "Password reset successful" });
  } catch (err) {
    res.status(500).json({ error: "Internal server error during password reset" });
  }
});

module.exports = router;

