import axios from "axios";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load disaster thresholds from JSON file      weatherData: {
        temperature: metrics.temperature,
        feelsLike: metrics.feelsLike,
        humidity: metrics.humidity,
        pressure: metrics.pressure,
        windSpeed: metrics.windSpeed.toFixed(1),
        windDirection: metrics.windDirection,
        windGust: metrics.windGust.toFixed(1),
        rainfall: metrics.rainfall,
        visibility: metrics.visibility,
        cloudCover: metrics.cloudCover,
        uvIndex: metrics.uvIndex,
        dewPoint: metrics.dewPoint.toFixed(1),
        heatIndex: metrics.heatIndex,
        windChill: metrics.windChill,
        precipitationType: metrics.precipitationType,
        precipitationProbability: metrics.precipitationProbability,
        weatherCondition: metrics.weatherCondition,
        description: weatherData.weather[0].description,
        icon: weatherData.weather[0].icon,
        sunrise: metrics.sunrise,
        sunset: metrics.sunset
      },asterThresholds = null;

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

    // Get weather data from OpenWeatherMap API
    const weatherData = await getWeatherData(location);

    if (!weatherData) {
      throw new Error(
        "Unable to fetch weather data for the specified location"
      );
    }

    // Initialize risk score
    let riskScore = 0;
    const riskFactors = [];

    // Extract comprehensive weather metrics
    const metrics = extractWeatherMetrics(weatherData);

    // Check temperature thresholds (Punjab-specific)
    if (metrics.temperature >= thresholds.thresholds.PUNJAB_EXTREME_HEAT.value) {
      riskScore += thresholds.thresholds.PUNJAB_EXTREME_HEAT.riskPoints;
      riskFactors.push({
        factor: "Extreme Heat (Punjab)",
        value: `${metrics.temperature}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_EXTREME_HEAT.value}°C`,
        points: thresholds.thresholds.PUNJAB_EXTREME_HEAT.riskPoints,
      });
    } else if (metrics.temperature >= thresholds.thresholds.PUNJAB_HEAT_WAVE.value) {
      riskScore += thresholds.thresholds.PUNJAB_HEAT_WAVE.riskPoints;
      riskFactors.push({
        factor: "Heat Wave (Punjab)",
        value: `${metrics.temperature}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_HEAT_WAVE.value}°C`,
        points: thresholds.thresholds.PUNJAB_HEAT_WAVE.riskPoints,
      });
    }

    // Check heat index for dangerous conditions
    if (metrics.heatIndex >= thresholds.thresholds.PUNJAB_EXTREME_HEAT_INDEX.value) {
      riskScore += thresholds.thresholds.PUNJAB_EXTREME_HEAT_INDEX.riskPoints;
      riskFactors.push({
        factor: "Extreme Heat Index",
        value: `${metrics.heatIndex}°C feels like`,
        threshold: `${thresholds.thresholds.PUNJAB_EXTREME_HEAT_INDEX.value}°C`,
        points: thresholds.thresholds.PUNJAB_EXTREME_HEAT_INDEX.riskPoints,
      });
    } else if (metrics.heatIndex >= thresholds.thresholds.PUNJAB_HEAT_INDEX.value) {
      riskScore += thresholds.thresholds.PUNJAB_HEAT_INDEX.riskPoints;
      riskFactors.push({
        factor: "High Heat Index",
        value: `${metrics.heatIndex}°C feels like`,
        threshold: `${thresholds.thresholds.PUNJAB_HEAT_INDEX.value}°C`,
        points: thresholds.thresholds.PUNJAB_HEAT_INDEX.riskPoints,
      });
    }

    // Check cold conditions
    if (metrics.temperature <= thresholds.thresholds.PUNJAB_SEVERE_COLD.value) {
      riskScore += thresholds.thresholds.PUNJAB_SEVERE_COLD.riskPoints;
      riskFactors.push({
        factor: "Severe Cold Wave (Punjab)",
        value: `${metrics.temperature}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_SEVERE_COLD.value}°C`,
        points: thresholds.thresholds.PUNJAB_SEVERE_COLD.riskPoints,
      });
    } else if (metrics.temperature <= thresholds.thresholds.PUNJAB_WINTER_COLD.value) {
      riskScore += thresholds.thresholds.PUNJAB_WINTER_COLD.riskPoints;
      riskFactors.push({
        factor: "Cold Wave (Punjab)",
        value: `${metrics.temperature}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_WINTER_COLD.value}°C`,
        points: thresholds.thresholds.PUNJAB_WINTER_COLD.riskPoints,
      });
    }

    // Check wind chill for winter conditions
    if (metrics.windChill <= thresholds.thresholds.PUNJAB_WIND_CHILL.value) {
      riskScore += thresholds.thresholds.PUNJAB_WIND_CHILL.riskPoints;
      riskFactors.push({
        factor: "Dangerous Wind Chill",
        value: `${metrics.windChill}°C wind chill`,
        threshold: `${thresholds.thresholds.PUNJAB_WIND_CHILL.value}°C`,
        points: thresholds.thresholds.PUNJAB_WIND_CHILL.riskPoints,
      });
    }

    // Check frost risk for agriculture
    if (metrics.temperature <= thresholds.thresholds.PUNJAB_FROST_RISK.value && 
        metrics.dewPoint < 0) {
      riskScore += thresholds.thresholds.PUNJAB_FROST_RISK.riskPoints;
      riskFactors.push({
        factor: "Frost Risk (Crops)",
        value: `${metrics.temperature}°C, dew point ${metrics.dewPoint}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_FROST_RISK.value}°C`,
        points: thresholds.thresholds.PUNJAB_FROST_RISK.riskPoints,
      });
    }

    // Check rainfall threshold (Punjab-specific)
    if (metrics.rainfall >= thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.value) {
      riskScore += thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.riskPoints;
      riskFactors.push({
        factor: "Heavy Rainfall (Punjab Plains)",
        value: `${metrics.rainfall} mm/h`,
        threshold: `${thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.value} mm/h`,
        points: thresholds.thresholds.PUNJAB_HEAVY_RAINFALL.riskPoints,
      });
    }

    // Check wind speed thresholds (Punjab agriculture focus)
    if (metrics.windSpeed >= thresholds.thresholds.PUNJAB_STORM_WIND.value) {
      riskScore += thresholds.thresholds.PUNJAB_STORM_WIND.riskPoints;
      riskFactors.push({
        factor: "Storm Winds (Punjab)",
        value: `${metrics.windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_STORM_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_STORM_WIND.riskPoints,
      });
    } else if (metrics.windSpeed >= thresholds.thresholds.PUNJAB_HIGH_WIND.value) {
      riskScore += thresholds.thresholds.PUNJAB_HIGH_WIND.riskPoints;
      riskFactors.push({
        factor: "High Winds (Agriculture Risk)",
        value: `${metrics.windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_HIGH_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_HIGH_WIND.riskPoints,
      });
    } else if (metrics.windSpeed >= thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.value) {
      riskScore += thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.riskPoints;
      riskFactors.push({
        factor: "Crop Damage Winds",
        value: `${metrics.windSpeed.toFixed(1)} km/h`,
        threshold: `${thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.value} km/h`,
        points: thresholds.thresholds.PUNJAB_CROP_DAMAGE_WIND.riskPoints,
      });
    }

    // Check visibility for dust storms and fog
    if (metrics.visibility <= thresholds.thresholds.PUNJAB_SEVERE_DUST_STORM.value) {
      riskScore += thresholds.thresholds.PUNJAB_SEVERE_DUST_STORM.riskPoints;
      riskFactors.push({
        factor: "Severe Dust Storm/Fog",
        value: `${metrics.visibility} km visibility`,
        threshold: `${thresholds.thresholds.PUNJAB_SEVERE_DUST_STORM.value} km`,
        points: thresholds.thresholds.PUNJAB_SEVERE_DUST_STORM.riskPoints,
      });
    } else if (metrics.visibility <= thresholds.thresholds.PUNJAB_LOW_VISIBILITY.value) {
      riskScore += thresholds.thresholds.PUNJAB_LOW_VISIBILITY.riskPoints;
      riskFactors.push({
        factor: "Poor Visibility",
        value: `${metrics.visibility} km visibility`,
        threshold: `${thresholds.thresholds.PUNJAB_LOW_VISIBILITY.value} km`,
        points: thresholds.thresholds.PUNJAB_LOW_VISIBILITY.riskPoints,
      });
    }

    // Check atmospheric pressure (Punjab-specific)
    if (metrics.pressure <= thresholds.thresholds.PUNJAB_LOW_PRESSURE.value) {
      riskScore += thresholds.thresholds.PUNJAB_LOW_PRESSURE.riskPoints;
      riskFactors.push({
        factor: "Low Pressure System (Punjab)",
        value: `${metrics.pressure} hPa`,
        threshold: `${thresholds.thresholds.PUNJAB_LOW_PRESSURE.value} hPa`,
        points: thresholds.thresholds.PUNJAB_LOW_PRESSURE.riskPoints,
      });
    }

    // Check for thunderstorm conditions
    if (metrics.weatherCondition === 'Thunderstorm' || 
        metrics.precipitationProbability >= thresholds.thresholds.PUNJAB_THUNDERSTORM_RISK.value) {
      riskScore += thresholds.thresholds.PUNJAB_THUNDERSTORM_RISK.riskPoints;
      riskFactors.push({
        factor: "Thunderstorm Risk",
        value: `${metrics.precipitationProbability}% probability`,
        threshold: `${thresholds.thresholds.PUNJAB_THUNDERSTORM_RISK.value}%`,
        points: thresholds.thresholds.PUNJAB_THUNDERSTORM_RISK.riskPoints,
      });
    }

    // Check hail threat conditions (comprehensive)
    if (metrics.temperature >= thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.value &&
        metrics.cloudCover >= thresholds.thresholds.PUNJAB_HAIL_RISK_CLOUD.value &&
        metrics.humidity > 70 && metrics.windSpeed > 20) {
      riskScore += thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.riskPoints;
      riskFactors.push({
        factor: "Hailstorm Risk Conditions",
        value: `${metrics.temperature}°C, ${metrics.cloudCover}% clouds, ${metrics.humidity}% humidity`,
        threshold: `${thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.value}°C + heavy clouds + high humidity`,
        points: thresholds.thresholds.PUNJAB_HAIL_THREAT_TEMP.riskPoints,
      });
    }

    // Check UV index for extreme conditions
    if (metrics.uvIndex >= thresholds.thresholds.PUNJAB_UV_EXTREME.value) {
      riskScore += thresholds.thresholds.PUNJAB_UV_EXTREME.riskPoints;
      riskFactors.push({
        factor: "Extreme UV Radiation",
        value: `UV Index ${metrics.uvIndex}`,
        threshold: `UV Index ${thresholds.thresholds.PUNJAB_UV_EXTREME.value}`,
        points: thresholds.thresholds.PUNJAB_UV_EXTREME.riskPoints,
      });
    }

    // Check dew point for oppressive conditions
    if (metrics.dewPoint >= thresholds.thresholds.PUNJAB_DEWPOINT_HIGH.value) {
      riskScore += thresholds.thresholds.PUNJAB_DEWPOINT_HIGH.riskPoints;
      riskFactors.push({
        factor: "Oppressive Humidity",
        value: `Dew point ${metrics.dewPoint}°C`,
        threshold: `${thresholds.thresholds.PUNJAB_DEWPOINT_HIGH.value}°C`,
        points: thresholds.thresholds.PUNJAB_DEWPOINT_HIGH.riskPoints,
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
        temperature: metrics.temperature,
        feelsLike: metrics.feelsLike,
        humidity: metrics.humidity,
        pressure: metrics.pressure,
        windSpeed: metrics.windSpeed.toFixed(1),
        windDirection: metrics.windDirection,
        windGust: metrics.windGust.toFixed(1),
        rainfall: metrics.rainfall,
        visibility: metrics.visibility,
        cloudCover: metrics.cloudCover,
        uvIndex: metrics.uvIndex,
        dewPoint: metrics.dewPoint.toFixed(1),
        heatIndex: metrics.heatIndex,
        windChill: metrics.windChill,
        precipitationType: metrics.precipitationType,
        precipitationProbability: metrics.precipitationProbability,
        weatherCondition: metrics.weatherCondition,
        description: weatherData.weather[0].description,
        icon: weatherData.weather[0].icon,
        sunrise: metrics.sunrise,
        sunset: metrics.sunset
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

/**
 * Extract comprehensive weather metrics for Punjab disaster assessment
 * @param {Object} weatherData - Raw weather data from API
 * @returns {Object} Processed weather metrics
 */
function extractWeatherMetrics(weatherData) {
  const metrics = {
    // Current metrics you're using
    temperature: weatherData.main.temp,
    humidity: weatherData.main.humidity,
    pressure: weatherData.main.pressure,
    windSpeed: weatherData.wind?.speed ? weatherData.wind.speed * 3.6 : 0, // km/h
    rainfall: weatherData.rain ? (weatherData.rain['1h'] || 0) : 0,
    
    // Additional important metrics for Punjab
    feelsLike: weatherData.main.feels_like, // Heat index (important for heat waves)
    dewPoint: calculateDewPoint(weatherData.main.temp, weatherData.main.humidity), // Fog/visibility
    windDirection: weatherData.wind?.deg || 0, // Wind direction (dust storms)
    windGust: weatherData.wind?.gust ? weatherData.wind.gust * 3.6 : 0, // Peak winds
    visibility: weatherData.visibility ? weatherData.visibility / 1000 : 10, // km (dust storms)
    cloudCover: weatherData.clouds?.all || 0, // % (hail risk assessment)
    uvIndex: weatherData.uvi || 0, // UV radiation (heat stress)
    
    // Weather condition codes for specific hazards
    weatherCondition: weatherData.weather[0].main, // "Thunderstorm", "Dust", "Fog"
    weatherDescription: weatherData.weather[0].description,
    weatherId: weatherData.weather[0].id, // Numeric code for specific conditions
    
    // Time-based data
    sunrise: weatherData.sys?.sunrise ? new Date(weatherData.sys.sunrise * 1000) : null,
    sunset: weatherData.sys?.sunset ? new Date(weatherData.sys.sunset * 1000) : null,
    
    // Air quality (if available from WeatherAPI)
    airQuality: weatherData.current?.air_quality || null,
    
    // Precipitation probability and intensity
    precipitationProbability: weatherData.pop || 0, // Probability of precipitation
    precipitationType: determinePrecipitationType(weatherData),
    
    // Heat index calculation for Punjab summer
    heatIndex: calculateHeatIndex(weatherData.main.temp, weatherData.main.humidity),
    
    // Wind chill for Punjab winter
    windChill: calculateWindChill(weatherData.main.temp, weatherData.wind?.speed * 3.6 || 0)
  };
  
  return metrics;
}

/**
 * Calculate dew point temperature
 */
function calculateDewPoint(temp, humidity) {
  const a = 17.27;
  const b = 237.7;
  const alpha = ((a * temp) / (b + temp)) + Math.log(humidity / 100);
  return (b * alpha) / (a - alpha);
}

/**
 * Calculate heat index (feels like temperature)
 */
function calculateHeatIndex(temp, humidity) {
  if (temp < 27) return temp; // Heat index not applicable below 27°C
  
  const c1 = -8.78469475556;
  const c2 = 1.61139411;
  const c3 = 2.33854883889;
  const c4 = -0.14611605;
  const c5 = -0.012308094;
  const c6 = -0.0164248277778;
  const c7 = 0.002211732;
  const c8 = 0.00072546;
  const c9 = -0.000003582;
  
  const hi = c1 + (c2 * temp) + (c3 * humidity) + (c4 * temp * humidity) +
             (c5 * temp * temp) + (c6 * humidity * humidity) +
             (c7 * temp * temp * humidity) + (c8 * temp * humidity * humidity) +
             (c9 * temp * temp * humidity * humidity);
  
  return Math.round(hi * 10) / 10;
}

/**
 * Calculate wind chill temperature
 */
function calculateWindChill(temp, windSpeed) {
  if (temp > 10 || windSpeed < 4.8) return temp; // Wind chill not applicable
  
  return Math.round((13.12 + 0.6215 * temp - 11.37 * Math.pow(windSpeed, 0.16) + 
                    0.3965 * temp * Math.pow(windSpeed, 0.16)) * 10) / 10;
}

/**
 * Determine precipitation type based on weather conditions
 */
function determinePrecipitationType(weatherData) {
  const temp = weatherData.main.temp;
  const weatherId = weatherData.weather[0].id;
  
  // Weather API ID ranges:
  // 200-299: Thunderstorm
  // 300-399: Drizzle  
  // 500-599: Rain
  // 600-699: Snow
  // 700-799: Atmosphere (fog, dust, etc.)
  // 800-899: Clear/Clouds
  
  if (weatherId >= 200 && weatherId < 300) return 'thunderstorm';
  if (weatherId >= 600 && weatherId < 700) return 'snow';
  if (temp <= 0 && weatherData.rain) return 'freezing_rain';
  if (weatherData.rain) return 'rain';
  if (weatherId >= 700 && weatherId < 800) {
    if (weatherId === 731 || weatherId === 751 || weatherId === 761) return 'dust_storm';
    if (weatherId === 741) return 'fog';
  }
  
  return 'none';
}

export default { calculateRiskScore };
