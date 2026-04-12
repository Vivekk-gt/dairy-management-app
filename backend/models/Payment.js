const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  personId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  mode: {
    type: String,
    enum: ["cash", "upi"],
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Company",
    default: "6617deadbeef000000000001",
    index: true
  }
}, {
  timestamps: true,
});

paymentSchema.index({ companyId: 1, date: -1 });

paymentSchema.index({ personId: 1, date: -1 });
paymentSchema.index({ createdAt: -1 });


module.exports = mongoose.model("Payment", paymentSchema);
