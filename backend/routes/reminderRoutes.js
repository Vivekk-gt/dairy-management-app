const express = require("express");
const { sendReminders } = require("../controllers/reminderController");

const router = express.Router();

router.post("/send", sendReminders);

module.exports = router;
