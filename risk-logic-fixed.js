import axios from "axios";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load disaster thresholds from JSON file
let disasterThresholds = null;

async function loadThresholds() {
  if (!disasterThresholds) {
    try {
      const thresholdPath = path.join(
        __dirname,
        "data",
        "disaster_thresholds.json"
      );
      const data = await fs.readFile(thresholdPath, "utf8");
      disasterThresholds = JSON.parse(data);
    } catch (error) {
      console.error("Error loading disaster thresholds:", error);
      throw new Error("Failed to load disaster thresholds");
    }
  }
  return disasterThresholds;
}

/**
 * Calculate risk score based on weather data and location
 * @param {string} location - Location name or coordinates (lat,lon)
 * @returns {Object} Risk assessment with score and threat level
 */
export async function calculateRiskScore(location) {
  try {
    // Load thresholds if not already loaded
    const thresholds = await loadThresholds();

    // Get weather data from WeatherAPI/OpenWeatherMap
    const weatherData = await getWeatherData(location);

    if (!weatherData) {
      throw new Error(
        "Unable to fetch weather data for the specified location"
      );
    }

    // Initialize risk score
    let riskScore = 0;
    const riskFactors = [];

    // Extract weather parameters
    const currentTemp = weatherData.main.temp;
    const humidity = weatherData.main.humidity;
    const pressure = weatherData.main.pressure;
    const windSpeed = weatherData.wind?.speed
      ? weatherData.wind.speed * 3.6
      : 0; // Convert m/s to km/h

    // Get rainfall data (if available)
    const rainfall = weatherData.rain ? weatherData.rain["1h"] || 0 : 0;

    // Check temperature thresholds (Punjab-specific)
    if (currentTemp >= thresholds.thresholds.PUNJAB_EXTREME_HEAT.value) {
      riskScore += thresholds.thresholds.PUNJAB_EXTREME_HEAT.riskPoints;
      riskFactors.push({
        factor: "Extreme Heat (Punjab)",
        value: `${currentTemp}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_EXTREME_HEAT.value}°C`,
        points: thresholds.thresholds.PUNJAB_EXTREME_HEAT.riskPoints,
      });
    } else if (currentTemp >= thresholds.thresholds.PUNJAB_HEAT_WAVE.value) {
      riskScore += thresholds.thresholds.PUNJAB_HEAT_WAVE.riskPoints;
      riskFactors.push({
        factor: "Heat Wave (Punjab)",
        value: `${currentTemp}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_HEAT_WAVE.value}°C`,
        points: thresholds.thresholds.PUNJAB_HEAT_WAVE.riskPoints,
      });
    } else if (currentTemp <= thresholds.thresholds.PUNJAB_SEVERE_COLD.value) {
      riskScore += thresholds.thresholds.PUNJAB_SEVERE_COLD.riskPoints;
      riskFactors.push({
        factor: "Severe Cold Wave (Punjab)",
        value: `${currentTemp}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_SEVERE_COLD.value}°C`,
        points: thresholds.thresholds.PUNJAB_SEVERE_COLD.riskPoints,
      });
    } else if (currentTemp <= thresholds.thresholds.PUNJAB_WINTER_COLD.value) {
      riskScore += thresholds.thresholds.PUNJAB_WINTER_COLD.riskPoints;
      riskFactors.push({
        factor: "Cold Wave (Punjab)",
        value: `${currentTemp}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_WINTER_COLD.value}°C`,
        points: thresholds.thresholds.PUNJAB_WINTER_COLD.riskPoints,
      });
    }

    // Check rainfall threshold (Punjab-specific)
    if (rainfall >= thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.value) {
      riskScore += thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.riskPoints;
      riskFactors.push({
        factor: "Heavy Rainfall (Punjab Plains)",
        value: `${rainfall} mm/h`,
        threshold: `${thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.value} mm/h`,
        points: thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.riskPoints,
      });
    }

    // Check wind speed thresholds (Punjab agriculture focus)
    if (windSpeed >= thresholds.thresholds.PUNJAB_STORM_WIND.value) {
      riskScore += thresholds.thresholds.PUNJAB_STORM_WIND.riskPoints;
      riskFactors.push({
        factor: "Storm Winds (Punjab)",
        value: `${windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_STORM_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_STORM_WIND.riskPoints,
      });
    } else if (windSpeed >= thresholds.thresholds.PUNJAB_HIGH_WIND.value) {
      riskScore += thresholds.thresholds.PUNJAB_HIGH_WIND.riskPoints;
      riskFactors.push({
        factor: "High Winds (Agriculture Risk)",
        value: `${windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_HIGH_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_HIGH_WIND.riskPoints,
      });
    } else if (
      windSpeed >= thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.value
    ) {
      riskScore += thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.riskPoints;
      riskFactors.push({
        factor: "Crop Damage Winds",
        value: `${windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.riskPoints,
      });
    }

    // Check atmospheric pressure (Punjab-specific)
    if (pressure <= thresholds.thresholds.PUNJAB_LOW_PRESSURE.value) {
      riskScore += thresholds.thresholds.PUNJAB_LOW_PRESSURE.riskPoints;
      riskFactors.push({
        factor: "Low Pressure System (Punjab)",
        value: `${pressure} hPa`,
        threshold: `${thresholds.thresholds.PUNJAB_LOW_PRESSURE.value} hPa`,
        points: thresholds.thresholds.PUNJAB_LOW_PRESSURE.riskPoints,
      });
    }

    // Check humidity for dust storm conditions
    if (
      humidity >= thresholds.thresholds.PUNJAB_DUST_STORM_CONDITION.value &&
      pressure <= thresholds.thresholds.PUNJAB_LOW_PRESSURE.value
    ) {
      riskScore += thresholds.thresholds.PUNJAB_DUST_STORM_CONDITION.riskPoints;
      riskFactors.push({
        factor: "Dust Storm Conditions",
        value: `${humidity}% humidity, ${pressure} hPa pressure`,
        threshold: `${thresholds.thresholds.PUNJAB_DUST_STORM_CONDITION.value}% humidity + low pressure`,
        points: thresholds.thresholds.PUNJAB_DUST_STORM_CONDITION.riskPoints,
      });
    }

    // Check hail threat conditions
    if (
      currentTemp >= thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.value &&
      humidity > 70 &&
      windSpeed > 20
    ) {
      riskScore += thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.riskPoints;
      riskFactors.push({
        factor: "Hailstorm Risk Conditions",
        value: `${currentTemp}°C, ${humidity}% humidity, ${windSpeed.toFixed(
          1
        )} km/h winds`,
        threshold: `${thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.value}°C + high humidity + winds`,
        points: thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.riskPoints,
      });
    }

    // Determine threat level based on score
    const threatLevel = getThreatLevel(riskScore, thresholds.riskLevels);

    return {
      success: true,
      location: weatherData.name,
      country: weatherData.sys.country,
      coordinates: {
        lat: weatherData.coord.lat,
        lon: weatherData.coord.lon,
      },
      riskScore,
      threatLevel: threatLevel.label,
      threatColor: threatLevel.color,
      description: threatLevel.description,
      riskFactors,
      weatherData: {
        temperature: currentTemp,
        humidity,
        pressure,
        windSpeed: windSpeed.toFixed(1),
        rainfall,
        description: weatherData.weather[0].description,
        icon: weatherData.weather[0].icon,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Error calculating risk score:", error);
    throw error;
  }
}

/**
 * Get weather data from multiple API sources with Punjab-specific optimizations
 * @param {string} location - Location name or coordinates
 * @returns {Object} Weather data
 */
async function getWeatherData(location) {
  try {
    // Try multiple weather APIs for better Punjab coverage
    const weatherSources = [
      { name: "WeatherAPI", handler: getWeatherAPIData },
      { name: "OpenWeatherMap", handler: getOpenWeatherMapData },
    ];

    let lastError;

    for (const source of weatherSources) {
      try {
        console.log(`Trying ${source.name} for location: ${location}`);
        const data = await source.handler(location);
        if (data) {
          console.log(`✅ Successfully got data from ${source.name}`);
          return data;
        }
      } catch (error) {
        console.log(`❌ ${source.name} failed:`, error.message);
        lastError = error;
        continue;
      }
    }

    throw lastError || new Error("All weather APIs failed");
  } catch (error) {
    console.error("Weather data error:", error);
    throw error;
  }
}

/**
 * Get data from WeatherAPI.com (Better for Punjab)
 */
async function getWeatherAPIData(location) {
  const apiKey = process.env.WEATHERAPI_KEY;
  if (!apiKey) {
    throw new Error("WeatherAPI key not configured");
  }

  const baseUrl = "http://api.weatherapi.com/v1/current.json";
  const url = `${baseUrl}?key=${apiKey}&q=${encodeURIComponent(
    location
  )}&aqi=yes`;

  const response = await axios.get(url, { timeout: 10000 });

  // Convert WeatherAPI format to OpenWeatherMap format for consistency
  const data = response.data;
  return {
    name: data.location.name,
    sys: { country: data.location.country },
    coord: { lat: data.location.lat, lon: data.location.lon },
    main: {
      temp: data.current.temp_c,
      humidity: data.current.humidity,
      pressure: data.current.pressure_mb,
    },
    wind: {
      speed: data.current.wind_kph / 3.6, // Convert km/h to m/s
    },
    rain: data.current.precip_mm ? { "1h": data.current.precip_mm } : undefined,
    weather: [
      {
        description: data.current.condition.text,
        icon: data.current.condition.icon,
      },
    ],
  };
}

/**
 * Get data from OpenWeatherMap (fallback)
 */
async function getOpenWeatherMapData(location) {
  const apiKey = process.env.WEATHER_API_KEY;
  const baseUrl =
    process.env.WEATHER_API_URL ||
    "https://api.openweathermap.org/data/2.5/weather";

  if (!apiKey) {
    throw new Error("OpenWeatherMap API key not configured");
  }

  // Determine if location is coordinates or city name
  let queryParam;
  if (location.includes(",")) {
    const [lat, lon] = location.split(",").map((coord) => coord.trim());
    queryParam = `lat=${lat}&lon=${lon}`;
  } else {
    // Add country code for better Punjab results
    const punjabLocation = location.includes("Punjab")
      ? location
      : `${location}, Punjab, IN`;
    queryParam = `q=${encodeURIComponent(punjabLocation)}`;
  }

  const url = `${baseUrl}?${queryParam}&appid=${apiKey}&units=metric`;

  const response = await axios.get(url, {
    timeout: 10000, // 10 second timeout
  });

  return response.data;
}

/**
 * Determine threat level based on risk score
 * @param {number} score - Calculated risk score
 * @param {Object} riskLevels - Risk level definitions
 * @returns {Object} Threat level information
 */
function getThreatLevel(score, riskLevels) {
  for (const [level, config] of Object.entries(riskLevels)) {
    if (score >= config.min && score <= config.max) {
      return {
        level,
        label: config.label,
        color: config.color,
        description: config.description,
        range: `${config.min}-${config.max}`,
      };
    }
  }

  // Default to extreme if score is very high
  return {
    level: "EXTREME",
    label: riskLevels.EXTREME.label,
    color: riskLevels.EXTREME.color,
    description: riskLevels.EXTREME.description,
    range: `${riskLevels.EXTREME.min}+`,
  };
}

export default { calculateRiskScore };
