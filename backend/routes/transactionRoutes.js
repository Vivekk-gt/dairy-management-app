const express = require("express");
const { addTransaction, getTransactionsByUserId, getTodayTransactions, getTransactionsByDate, getActiveDates } = require("../controllers/transactionController");

const router = express.Router();

router.post("/add", addTransaction);
router.get("/today", getTodayTransactions);
router.get("/active-dates", getActiveDates);
router.get("/date/:dateStr", getTransactionsByDate);
router.get("/:userId", getTransactionsByUserId);

module.exports = router;
