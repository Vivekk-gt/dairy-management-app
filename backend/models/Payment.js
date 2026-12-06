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
  note: {
    type: String,
    trim: true,
    default: "",
  },
  date: {
    type: Date,
    default: Date.now,
  },
  companyId: {
    type: String,
    required: true,
    index: true
  }
}, {
  timestamps: true,
});

paymentSchema.index({ companyId: 1, date: -1 });

paymentSchema.index({ personId: 1, date: -1 });
paymentSchema.index({ createdAt: -1 });


module.exports = mongoose.model("Payment", paymentSchema);
