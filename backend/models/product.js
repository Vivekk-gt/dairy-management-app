const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  unit: {
    type: String, // litre / kg
    required: true
  },
  defaultPrice: {
    type: Number,
    required: true
  },
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Company",
    default: "6617deadbeef000000000001",
    index: true
  }
}, { timestamps: true });

productSchema.index({ companyId: 1 });

module.exports = mongoose.model("Product", productSchema);