require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

const SEED_USER = {
    name: "User",
    phone: "9999999999",
    email: "user@gmail.com",
    password: "password123",
};

const seed = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const existing = await User.findOne({ email: SEED_USER.email });

    if (existing) {
        console.log(`User already exists: ${SEED_USER.email}`);
        await mongoose.disconnect();
        return;
    }

    const passwordHash = await bcrypt.hash(SEED_USER.password, 12);

    await User.create({
        name: SEED_USER.name,
        phone: SEED_USER.phone,
        email: SEED_USER.email,
        passwordHash: passwordHash,
        role: "USER",
    });

    console.log(`User seeded successfully`);
    console.log(`Email   : ${SEED_USER.email}`);
    console.log(`Password: ${SEED_USER.password}`);

    await mongoose.disconnect();
};

seed().catch((err) => {
    console.error("Seed failed:", err.message);
    process.exit(1);
});
