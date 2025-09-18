import fs from "fs";
import path from "path";
import DisasterThreshold from "./models/DisasterThreshold.js";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Seed disaster thresholds from JSON file
export async function seedDisasterThresholds() {
  try {
    const thresholdPath = path.join(
      __dirname,
      "data",
      "disaster_thresholds.json"
    );
    const data = fs.readFileSync(thresholdPath, "utf8");
    const thresholds = JSON.parse(data);

    // Clear existing thresholds
    await DisasterThreshold.deleteMany({});

    // Insert new thresholds
    const thresholdDocuments = Object.entries(thresholds.thresholds).map(
      ([name, config]) => ({
        name,
        type: getThresholdType(name),
        value: config.value,
        unit: config.unit,
        riskPoints: config.riskPoints,
        description: config.description,
        isActive: true,
      })
    );

    await DisasterThreshold.insertMany(thresholdDocuments);
    console.log("✅ Disaster thresholds seeded successfully");
  } catch (error) {
    console.error("❌ Error seeding disaster thresholds:", error);
  }
}

function getThresholdType(name) {
  if (name.includes("RAINFALL")) return "rainfall";
  if (name.includes("TEMPERATURE")) return "temperature";
  if (name.includes("WIND")) return "wind_speed";
  if (name.includes("PRESSURE")) return "pressure";
  if (name.includes("HUMIDITY")) return "humidity";
  return "other";
}

// Create sample users for testing
export async function createSampleUsers() {
  try {
    const User = (await import("./models/User.js")).default;
    const StudentProgress = (await import("./models/StudentProgress.js"))
      .default;

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: "admin@shakti.com" });
    if (existingAdmin) {
      console.log("✅ Sample users already exist");
      return;
    }

    // Create sample users
    const sampleUsers = [
      {
        name: "Admin User",
        email: "admin@shakti.com",
        password: "admin123",
        role: "admin",
      },
      {
        name: "Teacher User",
        email: "teacher@shakti.com",
        password: "teacher123",
        role: "teacher",
      },
      {
        name: "Student User",
        email: "student@shakti.com",
        password: "student123",
        role: "student",
      },
      {
        name: "Parent User",
        email: "parent@shakti.com",
        password: "parent123",
        role: "parent",
      },
    ];

    for (const userData of sampleUsers) {
      const user = new User(userData);
      await user.save();

      // Create progress for student
      if (userData.role === "student") {
        const progress = new StudentProgress({ student: user._id });
        await progress.save();
      }
    }

    console.log("✅ Sample users created successfully");
    console.log("📧 Login credentials:");
    console.log("   Admin: admin@shakti.com / admin123");
    console.log("   Teacher: teacher@shakti.com / teacher123");
    console.log("   Student: student@shakti.com / student123");
    console.log("   Parent: parent@shakti.com / parent123");
  } catch (error) {
    console.error("❌ Error creating sample users:", error);
  }
}

export default { seedDisasterThresholds, createSampleUsers };
