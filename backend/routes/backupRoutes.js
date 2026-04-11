const express = require("express");
const { exportBackup, exportCsv } = require("../controllers/backupController");

const router = express.Router();

router.get("/export", exportBackup);
router.get("/csv", exportCsv);

module.exports = router;
