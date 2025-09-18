import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

/**
 * Test WeatherAPI.com integration for Punjab locations
 */
async function testWeatherAPI() {
  console.log("🧪 Testing WeatherAPI.com integration for Punjab...\n");

  const apiKey = process.env.WEATHERAPI_KEY;
  if (!apiKey) {
    console.error("❌ WEATHERAPI_KEY not found in .env file");
    return;
  }

  console.log(
    `🔑 API Key: ${apiKey.substring(0, 8)}...${apiKey.substring(
      apiKey.length - 4
    )}`
  );

  // Test Punjab cities
  const testLocations = [
    "Ludhiana, Punjab, India",
    "Amritsar, Punjab, India",
    "Chandigarh, India",
    "Patiala, Punjab, India",
    "Jalandhar, Punjab, India",
  ];

  for (const location of testLocations) {
    try {
      console.log(`\n📍 Testing: ${location}`);

      const url = `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${encodeURIComponent(
        location
      )}&aqi=yes`;

      const response = await axios.get(url, { timeout: 10000 });
      const data = response.data;

      console.log("✅ Success!");
      console.log(
        `   Location: ${data.location.name}, ${data.location.region}, ${data.location.country}`
      );
      console.log(
        `   Temperature: ${data.current.temp_c}°C (feels like ${data.current.feelslike_c}°C)`
      );
      console.log(`   Condition: ${data.current.condition.text}`);
      console.log(`   Humidity: ${data.current.humidity}%`);
      console.log(
        `   Wind: ${data.current.wind_kph} km/h ${data.current.wind_dir}`
      );
      console.log(`   Pressure: ${data.current.pressure_mb} hPa`);
      console.log(`   Visibility: ${data.current.vis_km} km`);
      console.log(`   UV Index: ${data.current.uv}`);

      if (data.current.precip_mm > 0) {
        console.log(`   Precipitation: ${data.current.precip_mm} mm`);
      }

      if (data.current.air_quality) {
        console.log(
          `   Air Quality: ${data.current.air_quality["us-epa-index"]} (US EPA Index)`
        );
      }
    } catch (error) {
      console.error(`❌ Failed for ${location}:`);
      if (error.response) {
        console.error(`   Status: ${error.response.status}`);
        console.error(
          `   Error: ${error.response.data.error?.message || "Unknown error"}`
        );
      } else {
        console.error(`   Error: ${error.message}`);
      }
    }
  }

  console.log("\n🎉 WeatherAPI test completed!");
}

// Test risk calculation with a Punjab location
async function testRiskCalculation() {
  console.log("\n🌊 Testing risk calculation for Punjab...\n");

  try {
    // Import the risk calculation function
    const { calculateRiskScore } = await import("./risk-logic.js");

    const testLocation = "Ludhiana, Punjab, India";
    console.log(`📊 Calculating risk for: ${testLocation}`);

    const riskAssessment = await calculateRiskScore(testLocation);

    console.log("✅ Risk calculation successful!");
    console.log(`   Location: ${riskAssessment.location}`);
    console.log(`   Risk Score: ${riskAssessment.riskScore}`);
    console.log(`   Threat Level: ${riskAssessment.threatLevel}`);
    console.log(`   Description: ${riskAssessment.description}`);

    if (riskAssessment.riskFactors.length > 0) {
      console.log("   Risk Factors:");
      riskAssessment.riskFactors.forEach((factor) => {
        console.log(
          `     - ${factor.factor}: ${factor.value} (${factor.points} points)`
        );
      });
    } else {
      console.log("   No significant risk factors detected");
    }

    console.log(
      `   Weather: ${riskAssessment.weatherData.temperature}°C, ${riskAssessment.weatherData.description}`
    );
  } catch (error) {
    console.error("❌ Risk calculation failed:", error.message);
  }
}

// Run tests
async function runTests() {
  await testWeatherAPI();
  await testRiskCalculation();
}

runTests().catch(console.error);
