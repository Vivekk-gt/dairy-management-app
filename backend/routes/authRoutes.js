const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, phone, email, password } = req.body;
    let admin = await Admin.findOne({ email });
    if (admin) return res.status(400).json({ error: "Email already taken" });
    
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    admin = new Admin({ name, phone, email, password: hashedPassword });
    await admin.save();
    
    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET || "dairy-secret", { expiresIn: "30d" });
    res.json({ token, admin: { _id: admin._id, name, phone, email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(400).json({ error: "Invalid credentials" });
    
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });
    
    // Update login tracking
    admin.lastLoginAt = new Date();
    await admin.save();

    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET || "dairy-secret", { expiresIn: "30d" });
    res.json({ token, admin: { _id: admin._id, name: admin.name, phone: admin.phone, email: admin.email, lastLoginAt: admin.lastLoginAt } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update profile
router.put("/profile/update", async (req, res) => {
  try {
    const { id, name, phone, email, password, newPassword, upiId } = req.body;
    
    const admin = await Admin.findById(id);
    if (!admin) return res.status(404).json({ error: "Admin not found" });

    // Verify current password if changing UPI or Password
    if (upiId !== undefined || newPassword) {
      if (!password) return res.status(400).json({ error: "Current password required to change security settings" });
      const isMatch = await bcrypt.compare(password, admin.password);
      if (!isMatch) return res.status(400).json({ error: "Incorrect current password" });
    }

    const updateData = { name, phone, email };
    if (upiId !== undefined) updateData.upiId = upiId;
    
    if (newPassword) {
      const salt = await bcrypt.genSalt(10);
      updateData.password = await bcrypt.hash(newPassword, salt);
    }
    
    const updated = await Admin.findByIdAndUpdate(id, updateData, { new: true });
    res.json({ message: "Profile updated", admin: { _id: updated._id, name: updated.name, phone: updated.phone, email: updated.email, upiId: updated.upiId } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all admins (to see who is accessing)
router.get("/admins", async (req, res) => {
  try {
    const admins = await Admin.find().select("-password").lean();

    res.json({ admins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin-only Password Reset
router.post("/reset-password", async (req, res) => {
  try {
    const { userId, newPassword, adminCode } = req.body;
    
    // Hardcoded admin code validation
    if (adminCode !== "DAIRY2026") {
      return res.status(403).json({ error: "Invalid admin authorization code" });
    }

    if (!userId || !newPassword) {
      return res.status(400).json({ error: "User ID and new password are required" });
    }

    const admin = await Admin.findById(userId);
    if (!admin) return res.status(404).json({ error: "User not found" });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    
    admin.password = hashedPassword;
    await admin.save();

    res.json({ message: "Password reset successful" });
  } catch (err) {
    res.status(500).json({ error: "Internal server error during password reset" });
  }
});

module.exports = router;

