const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: false,
  },
  role: {
    type: String,
    enum: ["seller", "consumer", "admin", "staff"],
    required: true,
  },
  password: {
    type: String,
  },
  lastLoginAt: {
    type: Date,
  },
  lastLoginIP: {
    type: String,
  },
  language: {
    type: String,
    enum: ["hi", "en"],
    default: "en",
  },
  customPrices: {
    type: Object,
    default: undefined,
  },
  companyId: {
    type: String,
    required: true,
    index: true
  }
}, {
  timestamps: true,
});

userSchema.index({ createdAt: -1 });



module.exports = mongoose.model("User", userSchema);
