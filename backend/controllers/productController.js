const mongoose = require("mongoose");
const Product = require("../models/product");

const addProduct = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    console.log("Adding Product:", req.body);
    const { name, unit, defaultPrice } = req.body;
    const product = new Product({ name, unit, defaultPrice, companyId: req.companyId });
    await product.save();
    res.json({ message: "Product added", product });
  } catch (error) {
    console.error("Product save failed:", error.message);
    res.status(500).json({ error: error.message });
  }
};

const editProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, unit, defaultPrice } = req.body;
    const product = await Product.findOneAndUpdate({ _id: id, companyId: req.companyId }, { name, unit, defaultPrice }, { new: true });
    res.json({ message: "Product updated", product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const deleteProduct = async (req, res) => {
  try {
    await Product.findOneAndDelete({ _id: req.params.id, companyId: req.companyId });
    res.json({ message: "Product deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getAllProducts = async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB not connected" });
  }
  try {
    const products = await Product.find({ companyId: req.companyId }).lean();

    res.json({ products });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  addProduct,
  editProduct,
  deleteProduct,
  getAllProducts
};
