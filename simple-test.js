import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

/**
 * Simple test to verify Punjab weather data retrieval
 */
async function simpleWeatherTest() {
  console.log("🌦️ Punjab Weather API Test\n");

  const apiKey = process.env.WEATHERAPI_KEY;
  console.log(`API Key: ${apiKey ? "Configured ✅" : "Missing ❌"}`);

  try {
    const location = "Ludhiana, Punjab, India";
    const url = `http://api.weatherapi.com/v1/current.json?key=${apiKey}&q=${encodeURIComponent(
      location
    )}&aqi=yes`;

    console.log(`\nFetching weather for: ${location}`);
    const response = await axios.get(url);
    const data = response.data;

    console.log("\n📊 Current Weather Data:");
    console.log(`Location: ${data.location.name}, ${data.location.region}`);
    console.log(`Temperature: ${data.current.temp_c}°C`);
    console.log(`Feels Like: ${data.current.feelslike_c}°C`);
    console.log(`Condition: ${data.current.condition.text}`);
    console.log(`Humidity: ${data.current.humidity}%`);
    console.log(`Wind: ${data.current.wind_kph} km/h`);
    console.log(`Pressure: ${data.current.pressure_mb} hPa`);
    console.log(`Visibility: ${data.current.vis_km} km`);
    console.log(`UV Index: ${data.current.uv}`);

    // Check for monsoon conditions typical in Punjab
    console.log("\n🌧️ Punjab Monsoon Analysis:");
    if (data.current.precip_mm > 0) {
      console.log(`- Active precipitation: ${data.current.precip_mm} mm/h`);
    }
    if (data.current.humidity > 80) {
      console.log(`- High humidity detected: ${data.current.humidity}%`);
    }
    if (data.current.vis_km < 5) {
      console.log(
        `- Reduced visibility: ${data.current.vis_km} km (possibly fog/dust)`
      );
    }
    if (data.current.pressure_mb < 1000) {
      console.log(`- Low pressure system: ${data.current.pressure_mb} hPa`);
    }

    console.log("\n✅ WeatherAPI integration successful for Punjab!");
  } catch (error) {
    console.error("❌ Test failed:", error.response?.data || error.message);
  }
}

simpleWeatherTest();
