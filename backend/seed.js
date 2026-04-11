const mongoose = require("mongoose");
require("dotenv").config();
const Product = require("./models/product");

const seedDatabase = async () => {
  const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/dairy-app";
  
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2000 });
    console.log("Connected to MongoDB");

    const existingCount = await Product.countDocuments();
    const DEFAULT_COMPANY = "6617deadbeef000000000001";

    if (existingCount === 0) {
      await Product.insertMany([
        { name: "Cow Milk", unit: "litre", defaultPrice: 60, companyId: DEFAULT_COMPANY },
        { name: "Buffalo Milk", unit: "litre", defaultPrice: 70, companyId: DEFAULT_COMPANY },
        { name: "Dahi", unit: "kg", defaultPrice: 80, companyId: DEFAULT_COMPANY },
        { name: "Paneer", unit: "kg", defaultPrice: 350, companyId: DEFAULT_COMPANY },
      ]);
      console.log("Successfully seeded products for Default Company!");
    } else {
      console.log("Products already exist in the database. No need to seed.");
    }
    process.exit(0);
  } catch (error) {
    console.error("Database error. Please make sure MongoDB is running natively on your machine or you have provided a MONGO_URI in the .env file.");
    process.exit(1);
  }
};

seedDatabase();
