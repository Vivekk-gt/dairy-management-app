const express = require("express");
const { addPayment, clearDues, getPaymentHistory } = require("../controllers/paymentController");

const router = express.Router();

router.post("/add", addPayment);
router.get("/history", getPaymentHistory);
router.post("/clear/:userId", clearDues);

module.exports = router;
