import axios from "axios";

const BASE_URL = "http://localhost:5000/api";

async function testRiskAPI() {
  try {
    console.log("🚀 Testing Project Shakti Risk Assessment API\n");

    // Step 1: Register a test user
    console.log("1️⃣ Registering test user...");
    const registerData = {
      name: "Test Teacher",
      email: "teacher@test.com",
      password: "password123",
      role: "teacher",
      schoolId: "TEST001",
    };

    try {
      const registerResponse = await axios.post(
        `${BASE_URL}/auth/register`,
        registerData
      );
      console.log("✅ User registered successfully");
    } catch (error) {
      if (
        error.response?.status === 400 &&
        error.response?.data?.message?.includes("already exists")
      ) {
        console.log("ℹ️ User already exists, continuing...");
      } else {
        throw error;
      }
    }

    // Step 2: Login to get JWT token
    console.log("\n2️⃣ Logging in...");
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      email: "teacher@test.com",
      password: "password123",
    });

    const token = loginResponse.data.data.token;
    console.log("✅ Login successful, token received");

    // Step 3: Test risk assessment for different Punjab locations
    const locations = [
      "Ludhiana",
      "Amritsar",
      "Chandigarh",
      "Jalandhar",
      "Patiala",
    ];

    for (const location of locations) {
      console.log(`\n3️⃣ Testing risk assessment for ${location}...`);

      try {
        const riskResponse = await axios.get(`${BASE_URL}/risk/${location}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        const data = riskResponse.data.data; // Access nested data
        console.log(`✅ ${location} Risk Assessment:`);
        console.log(`   📍 Location: ${data.location}, ${data.country}`);
        console.log(`   🌡️  Temperature: ${data.weatherData.temperature}°C`);
        console.log(`   💨 Wind Speed: ${data.weatherData.windSpeed} km/h`);
        console.log(`   💧 Humidity: ${data.weatherData.humidity}%`);
        console.log(`   🌧️  Description: ${data.weatherData.description}`);
        console.log(`   ⚠️  Risk Score: ${data.riskScore}`);
        console.log(
          `   🚨 Threat Level: ${data.threatLevel} (${data.threatColor})`
        );

        if (data.riskFactors.length > 0) {
          console.log(`   🔍 Risk Factors:`);
          data.riskFactors.forEach((factor) => {
            console.log(
              `      - ${factor.factor}: ${factor.value} (${factor.points} points)`
            );
          });
        } else {
          console.log(`   ✅ No immediate risk factors detected`);
        }
      } catch (error) {
        console.log(
          `❌ Error for ${location}:`,
          error.response?.data?.message || error.message
        );
      }
    }

    console.log("\n🎉 Risk API testing completed!");
  } catch (error) {
    console.error("❌ Test failed:", error.response?.data || error.message);
  }
}

// Run the test
testRiskAPI();
