const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: { type: String, required: true },
  ownerName: { type: String, required: true },
  phone: { type: String, required: true },
  upiId: { type: String, default: "" },
  email: { type: String, unique: true, sparse: true },
  password: { type: String }
}, { timestamps: true });

module.exports = mongoose.model("Company", companySchema);
