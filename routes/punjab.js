import express from "express";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { authenticateToken } from "../middleware/auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// @route   GET /api/punjab/cities
// @desc    Get list of Punjab cities
// @access  Private
router.get("/cities", authenticateToken, async (req, res) => {
  try {
    const { search = "" } = req.query;

    // Load Punjab data from thresholds file
    const thresholdPath = path.join(
      __dirname,
      "..",
      "data",
      "disaster_thresholds.json"
    );
    const data = await fs.readFile(thresholdPath, "utf8");
    const punjabData = JSON.parse(data);

    let cities = punjabData.punjabCities || [];

    // Filter cities based on search
    if (search) {
      cities = cities.filter((city) =>
        city.toLowerCase().includes(search.toLowerCase())
      );
    }

    res.json({
      success: true,
      data: {
        cities: cities.map((city) => ({
          name: city,
          fullName: `${city}, Punjab, India`,
          type: "city",
        })),
        total: cities.length,
      },
    });
  } catch (error) {
    console.error("Get Punjab cities error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching Punjab cities",
    });
  }
});

// @route   GET /api/punjab/districts
// @desc    Get list of Punjab districts
// @access  Private
router.get("/districts", authenticateToken, async (req, res) => {
  try {
    const { search = "" } = req.query;

    // Load Punjab data from thresholds file
    const thresholdPath = path.join(
      __dirname,
      "..",
      "data",
      "disaster_thresholds.json"
    );
    const data = await fs.readFile(thresholdPath, "utf8");
    const punjabData = JSON.parse(data);

    let districts = punjabData.punjabDistricts || [];

    // Filter districts based on search
    if (search) {
      districts = districts.filter((district) =>
        district.toLowerCase().includes(search.toLowerCase())
      );
    }

    res.json({
      success: true,
      data: {
        districts: districts.map((district) => ({
          name: district,
          fullName: `${district}, Punjab, India`,
          type: "district",
        })),
        total: districts.length,
      },
    });
  } catch (error) {
    console.error("Get Punjab districts error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching Punjab districts",
    });
  }
});

// @route   GET /api/punjab/locations
// @desc    Get combined list of Punjab cities and districts
// @access  Private
router.get("/locations", authenticateToken, async (req, res) => {
  try {
    const { search = "", type = "all" } = req.query;

    // Load Punjab data from thresholds file
    const thresholdPath = path.join(
      __dirname,
      "..",
      "data",
      "disaster_thresholds.json"
    );
    const data = await fs.readFile(thresholdPath, "utf8");
    const punjabData = JSON.parse(data);

    let locations = [];

    // Add cities
    if (type === "all" || type === "cities") {
      const cities = (punjabData.punjabCities || []).map((city) => ({
        name: city,
        fullName: `${city}, Punjab, India`,
        type: "city",
      }));
      locations = locations.concat(cities);
    }

    // Add districts
    if (type === "all" || type === "districts") {
      const districts = (punjabData.punjabDistricts || []).map((district) => ({
        name: district,
        fullName: `${district}, Punjab, India`,
        type: "district",
      }));
      locations = locations.concat(districts);
    }

    // Filter locations based on search
    if (search) {
      locations = locations.filter((location) =>
        location.name.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Sort alphabetically
    locations.sort((a, b) => a.name.localeCompare(b.name));

    res.json({
      success: true,
      data: {
        locations,
        total: locations.length,
        summary: {
          cities: locations.filter((l) => l.type === "city").length,
          districts: locations.filter((l) => l.type === "district").length,
        },
      },
    });
  } catch (error) {
    console.error("Get Punjab locations error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching Punjab locations",
    });
  }
});

// @route   GET /api/punjab/risk-overview
// @desc    Get risk overview for major Punjab cities
// @access  Private
router.get("/risk-overview", authenticateToken, async (req, res) => {
  try {
    // Import risk calculation function
    const { calculateRiskScore } = await import("../risk-logic.js");

    // Major Punjab cities for overview
    const majorCities = [
      "Chandigarh",
      "Ludhiana",
      "Amritsar",
      "Jalandhar",
      "Patiala",
    ];

    // Calculate risk for each major city
    const riskOverview = await Promise.allSettled(
      majorCities.map(async (city) => {
        try {
          const risk = await calculateRiskScore(`${city}, Punjab, India`);
          return {
            city,
            success: true,
            riskScore: risk.riskScore,
            threatLevel: risk.threatLevel,
            threatColor: risk.threatColor,
            timestamp: risk.timestamp,
          };
        } catch (error) {
          return {
            city,
            success: false,
            error: error.message,
          };
        }
      })
    );

    // Format results
    const results = riskOverview.map((result, index) => {
      if (result.status === "fulfilled") {
        return result.value;
      } else {
        return {
          city: majorCities[index],
          success: false,
          error: "Risk calculation failed",
        };
      }
    });

    const successCount = results.filter((r) => r.success).length;

    res.json({
      success: true,
      message: `Risk overview completed for ${successCount}/${majorCities.length} cities`,
      data: {
        overview: results,
        summary: {
          total: majorCities.length,
          successful: successCount,
          failed: majorCities.length - successCount,
          lastUpdated: new Date().toISOString(),
        },
      },
    });
  } catch (error) {
    console.error("Punjab risk overview error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while generating Punjab risk overview",
    });
  }
});

export default router;
