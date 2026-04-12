const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

// Tenant Middleware
const tenantMiddleware = require("./middleware/tenant");
app.use(tenantMiddleware);

// Routes
const productRoutes = require("./routes/productRoutes");
const userRoutes = require("./routes/userRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const backupRoutes = require("./routes/backupRoutes");
const authRoutes = require("./routes/authRoutes");
const reminderRoutes = require("./routes/reminderRoutes");
const reportRoutes = require("./routes/reportRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");

require("./jobs/automation");

app.use("/product", productRoutes);
app.use("/user", userRoutes);
app.use("/transaction", transactionRoutes);
app.use("/payment", paymentRoutes);
app.use("/backup", backupRoutes);
app.use("/auth", authRoutes);
app.use("/reminder", reminderRoutes);
app.use("/report", reportRoutes);
app.use("/dashboard", dashboardRoutes);


const defaultMongoUri = "mongodb://127.0.0.1:27017/dairy-app";
const mongoUri = process.env.MONGO_URI || defaultMongoUri;
const connectOptions = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  connectTimeoutMS: 10000,
  family: 4,
};

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await mongoose.connect(mongoUri, connectOptions);
    console.log(`MongoDB Connected to ${mongoUri}`);

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error("MongoDB connection error:", err);
    console.log("If using Atlas, check cluster network access and IP allowlist.");
    console.log("If using local MongoDB, make sure the database is running on localhost:27017.");

    if (process.env.MONGO_URI && process.env.MONGO_URI.startsWith("mongodb+srv")) {
      console.log("Attempting local MongoDB fallback...");
      try {
        await mongoose.connect(defaultMongoUri, connectOptions);
        console.log(`Connected to local MongoDB fallback at ${defaultMongoUri}`);

        app.listen(PORT, () => {
          console.log(`Server running on port ${PORT}`);
        });
        return;
      } catch (fallbackErr) {
        console.error("Local MongoDB fallback failed:", fallbackErr);
      }
    }

    process.exit(1);
  }
};

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err);
});

// Test route
app.get("/", (req, res) => {
  res.send("Dairy API running...");
});

startServer();