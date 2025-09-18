import express from "express";
import { calculateRiskScore } from "../risk-logic.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

// @route   GET /api/risk/:location
// @desc    Calculate risk score for a location
// @access  Private
router.get("/:location", authenticateToken, async (req, res) => {
  try {
    const { location } = req.params;

    if (!location || location.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Location parameter is required",
      });
    }

    // Calculate risk score using the risk logic
    const riskAssessment = await calculateRiskScore(location.trim());

    res.json({
      success: true,
      message: "Risk assessment completed successfully",
      data: riskAssessment,
    });
  } catch (error) {
    console.error("Risk assessment error:", error);

    // Handle specific error types
    if (error.message.includes("Weather API Error")) {
      return res.status(400).json({
        success: false,
        message: error.message,
        code: "WEATHER_API_ERROR",
      });
    }

    if (error.message.includes("Unable to connect")) {
      return res.status(503).json({
        success: false,
        message: "Weather service temporarily unavailable",
        code: "SERVICE_UNAVAILABLE",
      });
    }

    if (error.message.includes("thresholds")) {
      return res.status(500).json({
        success: false,
        message: "Risk calculation configuration error",
        code: "CONFIG_ERROR",
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error during risk assessment",
      code: "SERVER_ERROR",
    });
  }
});

// @route   POST /api/risk/bulk
// @desc    Calculate risk scores for multiple locations
// @access  Private
router.post("/bulk", authenticateToken, async (req, res) => {
  try {
    const { locations } = req.body;

    if (!locations || !Array.isArray(locations) || locations.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Locations array is required and must not be empty",
      });
    }

    if (locations.length > 10) {
      return res.status(400).json({
        success: false,
        message: "Maximum 10 locations allowed per request",
      });
    }

    // Process all locations
    const riskAssessments = await Promise.allSettled(
      locations.map(async (location) => {
        if (!location || typeof location !== "string") {
          throw new Error(`Invalid location: ${location}`);
        }
        return await calculateRiskScore(location.trim());
      })
    );

    // Format results
    const results = riskAssessments.map((assessment, index) => {
      if (assessment.status === "fulfilled") {
        return {
          location: locations[index],
          success: true,
          data: assessment.value,
        };
      } else {
        return {
          location: locations[index],
          success: false,
          error: assessment.reason.message || "Risk calculation failed",
        };
      }
    });

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.length - successCount;

    res.json({
      success: true,
      message: `Risk assessment completed for ${successCount}/${results.length} locations`,
      data: {
        results,
        summary: {
          total: results.length,
          successful: successCount,
          failed: failureCount,
        },
      },
    });
  } catch (error) {
    console.error("Bulk risk assessment error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during bulk risk assessment",
    });
  }
});

// @route   GET /api/risk/coordinates/:lat/:lon
// @desc    Calculate risk score using coordinates
// @access  Private
router.get("/coordinates/:lat/:lon", authenticateToken, async (req, res) => {
  try {
    const { lat, lon } = req.params;

    // Validate coordinates
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lon);

    if (isNaN(latitude) || isNaN(longitude)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid coordinates. Latitude and longitude must be valid numbers.",
      });
    }

    if (latitude < -90 || latitude > 90) {
      return res.status(400).json({
        success: false,
        message: "Invalid latitude. Must be between -90 and 90.",
      });
    }

    if (longitude < -180 || longitude > 180) {
      return res.status(400).json({
        success: false,
        message: "Invalid longitude. Must be between -180 and 180.",
      });
    }

    // Format coordinates for the risk calculation
    const location = `${latitude},${longitude}`;

    // Calculate risk score
    const riskAssessment = await calculateRiskScore(location);

    res.json({
      success: true,
      message: "Risk assessment completed successfully",
      data: riskAssessment,
    });
  } catch (error) {
    console.error("Coordinate-based risk assessment error:", error);

    if (error.message.includes("Weather API Error")) {
      return res.status(400).json({
        success: false,
        message: error.message,
        code: "WEATHER_API_ERROR",
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error during risk assessment",
      code: "SERVER_ERROR",
    });
  }
});

// @route   GET /api/risk/history/:location
// @desc    Get historical risk data for a location (placeholder for future implementation)
// @access  Private
router.get("/history/:location", authenticateToken, async (req, res) => {
  try {
    const { location } = req.params;
    const { days = 7 } = req.query;

    // This is a placeholder implementation
    // In a real application, you would store historical risk data
    // and retrieve it from your database

    res.json({
      success: true,
      message: "Historical risk data feature is coming soon",
      data: {
        location,
        requestedDays: parseInt(days),
        note: "This endpoint will provide historical risk assessment data in future updates",
      },
    });
  } catch (error) {
    console.error("Historical risk data error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching historical data",
    });
  }
});

export default router;
