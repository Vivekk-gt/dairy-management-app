const express = require("express");
const { addUser, editUser, deleteUser, getAllUsers, getLedger, getDashboardStats } = require("../controllers/userController");

const router = express.Router();

router.post("/add", addUser);
router.put("/edit/:id", editUser);
router.delete("/delete/:id", deleteUser);
router.get("/all", getAllUsers);
router.get("/dashboard", getDashboardStats);
router.get("/ledger/:userId", getLedger);

module.exports = router;
