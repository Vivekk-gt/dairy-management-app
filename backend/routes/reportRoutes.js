const express = require("express");
const { generateDailyReportManual, getWeeklyReport, getMonthlyReport } = require("../controllers/reportController");
const router = express.Router();

router.get("/daily", generateDailyReportManual);
router.get("/weekly", getWeeklyReport);
router.get("/monthly", getMonthlyReport);

module.exports = router;
