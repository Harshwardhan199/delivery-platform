const mongoose = require("mongoose");

const connectMongo = async () => {
  console.log("\nConnecting MongoDB...");

  await mongoose.connect(
    process.env.MONGO_URI,
    {
      serverSelectionTimeoutMS: 5000
    }
  );
  console.log("MongoDB connected");
};

module.exports = { connectMongo };