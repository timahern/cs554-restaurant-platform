import mongoose from "mongoose";
import User from "../models/User";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/restaurant-platform";

const seedUsers = [
  {
    email: "customer@example.com",
    password: "password123",
    firstName: "John",
    lastName: "Doe",
    role: "customer" as const,
    phone: "555-0101",
  },
  {
    email: "customer2@example.com",
    password: "password123",
    firstName: "Jane",
    lastName: "Smith",
    role: "customer" as const,
    phone: "555-0102",
  },
  {
    email: "owner@example.com",
    password: "password123",
    firstName: "Mario",
    lastName: "Rossi",
    role: "owner" as const,
    phone: "555-0201",
  },
  {
    email: "owner2@example.com",
    password: "password123",
    firstName: "Sofia",
    lastName: "Chen",
    role: "owner" as const,
    phone: "555-0202",
  },
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB");

    
    await User.deleteMany({});
    console.log("Cleared existing users");

    
    for (const userData of seedUsers) {
      const user = new User(userData);
      await user.save();
      console.log(`Created user: ${userData.email} (${userData.role})`);
    }

    console.log("\nSeed data created successfully!");
    console.log("\nTest accounts:");
    console.log("  Customer: customer@example.com / password123");
    console.log("  Customer: customer2@example.com / password123");
    console.log("  Owner:    owner@example.com / password123");
    console.log("  Owner:    owner2@example.com / password123");

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Seed error:", error);
    process.exit(1);
  }
}

seed();