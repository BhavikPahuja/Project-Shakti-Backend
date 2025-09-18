import mongoose from "mongoose";
import dotenv from "dotenv";
import { seedDisasterThresholds, createSampleUsers } from "./seedData.js";

dotenv.config();

async function setupDatabase() {
  try {
    console.log("🚀 Setting up Project Shakti database...\n");

    // Connect to MongoDB
    console.log("📡 Connecting to MongoDB...");
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://localhost:27017/project-shakti"
    );
    console.log("✅ Connected to MongoDB\n");

    // Seed disaster thresholds
    console.log("🌊 Seeding disaster thresholds...");
    await seedDisasterThresholds();
    console.log("");

    // Create sample users
    console.log("👥 Creating sample users...");
    await createSampleUsers();
    console.log("");

    console.log("🎉 Database setup completed successfully!");
    console.log("📋 Next steps:");
    console.log(
      "   1. Make sure you have an OpenWeatherMap API key in your .env file"
    );
    console.log("   2. Start the server with: npm run dev");
    console.log(
      "   3. Test the API endpoints with the sample user credentials"
    );
    console.log(
      "   4. Visit http://localhost:5000 to verify the server is running\n"
    );
  } catch (error) {
    console.error("❌ Database setup failed:", error);
  } finally {
    await mongoose.disconnect();
    console.log("📡 Disconnected from MongoDB");
    process.exit(0);
  }
}

setupDatabase();
