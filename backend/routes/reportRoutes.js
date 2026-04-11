const express = require("express");
const { generateDailyReportManual } = require("../controllers/reportController");
const router = express.Router();

router.get("/daily", generateDailyReportManual);

module.exports = router;
