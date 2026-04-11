const express = require("express");
const { addPayment, clearDues } = require("../controllers/paymentController");

const router = express.Router();

router.post("/add", addPayment);
router.post("/clear/:userId", clearDues);

module.exports = router;
