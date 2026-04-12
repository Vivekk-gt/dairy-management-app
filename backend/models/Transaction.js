const mongoose = require("mongoose");
const { Schema } = mongoose;

const transactionItemSchema = new Schema({
  productId: {
    type: Schema.Types.ObjectId,
    ref: "Product",
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  total: {
    type: Number,
    required: true,
  },
});

const transactionSchema = new Schema({
  personId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  type: {
    type: String,
    enum: ["collection", "delivery"],
    required: true,
  },
  items: {
    type: [transactionItemSchema],
    default: [],
  },
  date: {
    type: Date,
    default: Date.now,
  },
  companyId: {
    type: Schema.Types.ObjectId,
    ref: "Company",
    default: "6617deadbeef000000000001",
    index: true
  }
}, {
  timestamps: true,
});

// Compound indexes for fast queries by userId and date
transactionSchema.index({ companyId: 1, date: -1 });

transactionSchema.index({ personId: 1, date: -1 });
transactionSchema.index({ date: -1 });
transactionSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Transaction", transactionSchema);
