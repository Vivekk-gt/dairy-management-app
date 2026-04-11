const express = require("express");
const { addProduct, editProduct, deleteProduct, getAllProducts } = require("../controllers/productController");

const router = express.Router();

router.post("/add", addProduct);
router.put("/edit/:id", editProduct);
router.delete("/delete/:id", deleteProduct);
router.get("/all", getAllProducts);

module.exports = router;
